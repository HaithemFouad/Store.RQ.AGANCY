"use client";

export const CUSTOMER_API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

export const AUTH_NOTICE_STORAGE_KEY = "rq_customer_auth_notice";
export const AUTH_INVALIDATED_EVENT = "rq:customer-auth-invalidated";

const SECURITY_LOCK_CODES = new Set([
  "SECURITY_BAN_TEMP",
  "SECURITY_BAN_PERMANENT",
  "SECURITY_SUSPENDED",
  "SECURITY_ACCOUNT_LOCKED",
]);

let activeRefreshPromise: Promise<boolean> | null = null;
let lastRefreshAtMs = 0;

export function handleCustomerAuthInvalidated(message?: string): void {
  if (typeof window === "undefined") return;
  if (message) {
    try {
      sessionStorage.setItem(AUTH_NOTICE_STORAGE_KEY, message);
    } catch {
      // ignore storage errors
    }
  }
  window.dispatchEvent(
    new CustomEvent(AUTH_INVALIDATED_EVENT, { detail: { message } })
  );

  const p = window.location.pathname;
  if (
    !p.startsWith("/login") &&
    !p.startsWith("/register") &&
    !p.startsWith("/admin")
  ) {
    window.location.replace("/login");
  }
}

export async function refreshCustomerSessionOnce(): Promise<boolean> {
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  activeRefreshPromise = (async () => {
    try {
      const res = await fetch(`${CUSTOMER_API_BASE_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        cache: "no-store",
      });
      if (res.ok) {
        lastRefreshAtMs = Date.now();
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

/**
 * Proactively refreshes the 15-minute access token if > 11 minutes have elapsed since last refresh.
 */
export async function maybeProactiveRefresh(): Promise<void> {
  if (typeof window === "undefined") return;
  if (
    lastRefreshAtMs > 0 &&
    Date.now() - lastRefreshAtMs > 11 * 60 * 1000
  ) {
    await refreshCustomerSessionOnce();
  }
}

export async function customerFetch(
  pathOrUrl: string,
  init: RequestInit = {},
  options?: { skipAuthRedirect?: boolean }
): Promise<Response> {
  const url = pathOrUrl.startsWith("http")
    ? pathOrUrl
    : `${CUSTOMER_API_BASE_URL}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;

  const doRequest = () =>
    fetch(url, {
      ...init,
      credentials: "include",
      cache: init.cache ?? "no-store",
    });

  let response = await doRequest();

  const isAuthEndpoint =
    url.includes("/auth/login") ||
    url.includes("/auth/refresh") ||
    url.includes("/auth/register");

  if (response.status === 401 && !isAuthEndpoint) {
    const refreshed = await refreshCustomerSessionOnce();
    if (refreshed) {
      response = await doRequest();
    } else if (!options?.skipAuthRedirect) {
      handleCustomerAuthInvalidated(
        "انتهت صلاحية جلستك، يرجى تسجيل الدخول من جديد."
      );
    }
  }

  if (response.status === 403 && !isAuthEndpoint) {
    try {
      const clone = response.clone();
      const body = (await clone.json()) as {
        code?: string;
        message?: string;
      };
      if (body.code && SECURITY_LOCK_CODES.has(body.code)) {
        handleCustomerAuthInvalidated(
          body.message || "تم إيقاف حسابك مؤقتا لأسباب أمنية، تواصل مع الدعم"
        );
      }
    } catch {
      // ignore non-JSON 403
    }
  }

  return response;
}
