/**
 * Central Admin HTTP Client & Session Expiration Coordinator.
 *
 * - Attaches HttpOnly cookie credentials (`credentials: "include"`),
 *   `cache: "no-store"`, and `X-CSRF-Token` for mutating requests.
 * - Handles `401 Unauthorized` centrally with single-flight token refresh
 *   (`POST /admin/auth/refresh`).
 * - When refresh fails (or session is revoked), triggers an idempotent
 *   session-expired event across the current tab and all other open tabs
 *   (`BroadcastChannel` + `localStorage` fallback).
 * - Never logs out on `403 Forbidden` (insufficient permissions).
 */

export type AdminSessionEventType = "expired" | "logout" | "login";

export interface AdminSessionEvent {
  type: AdminSessionEventType;
  ts: number;
}

export interface AdminFetchOptions {
  /** Skip attempting `/admin/auth/refresh` on 401 (e.g. login/refresh/logout calls). */
  skipAuthRefresh?: boolean;
  /** Do not emit global session-expired auto-logout on 401 (e.g. login page probe). */
  skipAutoLogout?: boolean;
}

export const ADMIN_API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

const AUTH_CHANNEL_NAME = "rq_admin_auth_channel";
const AUTH_STORAGE_KEY = "rq_admin_auth_event";

type SessionListener = (event: AdminSessionEvent) => void;

const listeners = new Set<SessionListener>();
let refreshInFlight: Promise<boolean> | null = null;
let sessionInvalidated = false;
let broadcastChannel: BroadcastChannel | null = null;
let crossTabInitialized = false;

export function readAdminCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const parts = document.cookie.split(";").map((part) => part.trim());
  for (const part of parts) {
    if (part.startsWith(`${name}=`)) {
      return decodeURIComponent(part.slice(name.length + 1));
    }
  }
  return null;
}

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!broadcastChannel) {
    broadcastChannel = new BroadcastChannel(AUTH_CHANNEL_NAME);
  }
  return broadcastChannel;
}

function emitLocal(event: AdminSessionEvent): void {
  for (const listener of listeners) {
    try {
      listener(event);
    } catch {
      // ignore listener errors
    }
  }
}

function broadcastEvent(event: AdminSessionEvent): void {
  const channel = getBroadcastChannel();
  if (channel) {
    try {
      channel.postMessage(event);
    } catch {
      // ignore channel errors
    }
  }

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(event));
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // ignore storage errors (e.g., private mode)
    }
  }
}

function ensureCrossTabListeners(): void {
  if (crossTabInitialized || typeof window === "undefined") return;
  crossTabInitialized = true;

  const handleIncomingEvent = (event: AdminSessionEvent) => {
    if (event.type === "login") {
      sessionInvalidated = false;
    } else if (event.type === "expired" || event.type === "logout") {
      if (sessionInvalidated) return;
      sessionInvalidated = true;
    }
    emitLocal(event);
  };

  const channel = getBroadcastChannel();
  if (channel) {
    channel.addEventListener("message", (msg: MessageEvent<AdminSessionEvent>) => {
      if (msg.data && typeof msg.data.type === "string") {
        handleIncomingEvent(msg.data);
      }
    });
  }

  window.addEventListener("storage", (e: StorageEvent) => {
    if (e.key !== AUTH_STORAGE_KEY || !e.newValue) return;
    try {
      const parsed = JSON.parse(e.newValue) as AdminSessionEvent;
      if (parsed && typeof parsed.type === "string") {
        handleIncomingEvent(parsed);
      }
    } catch {
      // ignore malformed storage payload
    }
  });
}

export function subscribeAdminSessionEvents(
  listener: SessionListener
): () => void {
  ensureCrossTabListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isAdminSessionInvalidated(): boolean {
  return sessionInvalidated;
}

export function notifyAdminSessionExpired(): void {
  if (sessionInvalidated) return;
  sessionInvalidated = true;
  const event: AdminSessionEvent = { type: "expired", ts: Date.now() };
  emitLocal(event);
  broadcastEvent(event);
}

export function notifyAdminLoggedOut(): void {
  const alreadyInvalidated = sessionInvalidated;
  sessionInvalidated = true;
  const event: AdminSessionEvent = { type: "logout", ts: Date.now() };
  if (!alreadyInvalidated) {
    emitLocal(event);
  }
  broadcastEvent(event);
}

export function notifyAdminLoggedIn(): void {
  sessionInvalidated = false;
  const event: AdminSessionEvent = { type: "login", ts: Date.now() };
  emitLocal(event);
  broadcastEvent(event);
}

export async function parseApiErrorMessage(
  response: Response,
  fallback = "تعذر إتمام الطلب. يرجى المحاولة مرة أخرى."
): Promise<string> {
  let rawMessage: string | null = null;
  try {
    const body = (await response.json()) as {
      message?: string | string[];
    };
    if (Array.isArray(body.message) && body.message.length > 0) {
      rawMessage = body.message[0];
    } else if (typeof body.message === "string" && body.message.trim()) {
      rawMessage = body.message.trim();
    }
  } catch {
    // ignore JSON parse errors
  }

  if (response.status === 401) {
    if (!rawMessage || /^unauthorized$/i.test(rawMessage)) {
      return "انتهت جلسة تسجيل الدخول، يرجى تسجيل الدخول مرة أخرى.";
    }
    return rawMessage;
  }

  if (response.status === 403) {
    if (!rawMessage || /^forbidden(\s+resource)?$/i.test(rawMessage)) {
      return "ليس لديك الصلاحية الكافية لتنفيذ هذا الإجراء.";
    }
    return rawMessage;
  }

  return rawMessage || fallback;
}

function buildRequestHeaders(init: RequestInit): {
  method: string;
  headers: Headers;
} {
  const method = (init.method || "GET").toUpperCase();
  const headers = new Headers(init.headers);

  const isFormData =
    typeof FormData !== "undefined" && init.body instanceof FormData;
  if (!isFormData && !headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }

  if (method !== "GET" && method !== "HEAD") {
    const csrfToken = readAdminCookie("rq_admin_csrf");
    if (csrfToken) {
      headers.set("X-CSRF-Token", csrfToken);
    }
  }

  return { method, headers };
}

async function performRefreshSingleFlight(): Promise<boolean> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      const { headers } = buildRequestHeaders({ method: "POST" });
      const res = await fetch(`${ADMIN_API_BASE_URL}/admin/auth/refresh`, {
        method: "POST",
        headers,
        credentials: "include",
        cache: "no-store",
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export async function adminFetch(
  path: string,
  init: RequestInit = {},
  options: AdminFetchOptions = {}
): Promise<Response> {
  if (sessionInvalidated && !options.skipAutoLogout) {
    return new Response(
      JSON.stringify({
        statusCode: 401,
        message: "انتهت جلسة تسجيل الدخول، يرجى تسجيل الدخول مرة أخرى.",
      }),
      {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  const url = path.startsWith("http") ? path : `${ADMIN_API_BASE_URL}${path}`;
  const firstReq = buildRequestHeaders(init);

  const response = await fetch(url, {
    ...init,
    method: firstReq.method,
    headers: firstReq.headers,
    credentials: "include",
    cache: "no-store",
  });

  if (response.status !== 401) {
    return response;
  }

  if (!options.skipAuthRefresh) {
    const refreshed = await performRefreshSingleFlight();
    if (refreshed) {
      const retryReq = buildRequestHeaders(init);
      const retryResponse = await fetch(url, {
        ...init,
        method: retryReq.method,
        headers: retryReq.headers,
        credentials: "include",
        cache: "no-store",
      });
      if (retryResponse.status !== 401) {
        return retryResponse;
      }
    }
  }

  if (!options.skipAutoLogout) {
    notifyAdminSessionExpired();
  }

  return response;
}
