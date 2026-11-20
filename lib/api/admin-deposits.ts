import type { DepositRequest } from "@/lib/data/wallet-finance";

export class AdminDepositsApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AdminDepositsApiError";
    this.statusCode = statusCode;
  }
}

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const parts = document.cookie.split(";").map((part) => part.trim());
  for (const part of parts) {
    if (part.startsWith(`${name}=`)) {
      return decodeURIComponent(part.slice(name.length + 1));
    }
  }
  return null;
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      message?: string | string[];
    };
    if (Array.isArray(body.message) && body.message.length > 0) {
      return body.message[0];
    }
    if (typeof body.message === "string" && body.message.trim()) {
      return body.message;
    }
  } catch {
    // ignore JSON parse errors
  }
  return "تعذر إتمام الطلب. يرجى المحاولة مرة أخرى.";
}

async function adminDepositsRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const method = (init.method || "GET").toUpperCase();
  const headers = new Headers(init.headers);

  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }

  if (method !== "GET" && method !== "HEAD") {
    const csrfToken = readCookie("rq_admin_csrf");
    if (csrfToken) {
      headers.set("X-CSRF-Token", csrfToken);
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    method,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    const message = await parseErrorMessage(response);
    throw new AdminDepositsApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export async function fetchAdminDepositsApi(): Promise<DepositRequest[]> {
  try {
    const res = await adminDepositsRequest<{ deposits: DepositRequest[] }>(
      "/admin/deposits",
      { method: "GET" }
    );
    return res.deposits ?? [];
  } catch (err) {
    // Deposits endpoint is not yet implemented in Phase 1; return clean empty state.
    if (err instanceof AdminDepositsApiError && err.statusCode === 404) {
      return [];
    }
    throw err;
  }
}

export async function fetchAdminDepositByIdApi(
  id: string
): Promise<DepositRequest | null> {
  try {
    const res = await adminDepositsRequest<{ deposit: DepositRequest }>(
      `/admin/deposits/${encodeURIComponent(id)}`,
      { method: "GET" }
    );
    return res.deposit;
  } catch (err) {
    if (err instanceof AdminDepositsApiError && err.statusCode === 404) {
      return null;
    }
    throw err;
  }
}

export function getAdminDepositReceiptUrl(id: string): string {
  return `${API_BASE_URL}/admin/deposits/${encodeURIComponent(id)}/receipt`;
}

export async function approveAdminDepositApi(
  id: string,
  payload: { internalNotes?: string }
): Promise<{ deposit: DepositRequest; alreadyApproved?: boolean }> {
  return adminDepositsRequest<{
    deposit: DepositRequest;
    alreadyApproved?: boolean;
  }>(`/admin/deposits/${encodeURIComponent(id)}/approve`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function rejectAdminDepositApi(
  id: string,
  payload: { reason: string; internalNotes?: string }
): Promise<{ deposit: DepositRequest }> {
  return adminDepositsRequest<{ deposit: DepositRequest }>(
    `/admin/deposits/${encodeURIComponent(id)}/reject`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function requestNewReceiptDepositApi(
  id: string,
  payload: { reason: string; internalNotes?: string }
): Promise<{ deposit: DepositRequest }> {
  return adminDepositsRequest<{ deposit: DepositRequest }>(
    `/admin/deposits/${encodeURIComponent(id)}/request-new-receipt`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function escalateAdminDepositApi(
  id: string,
  payload: { reason?: string; internalNotes?: string }
): Promise<{ deposit: DepositRequest }> {
  return adminDepositsRequest<{ deposit: DepositRequest }>(
    `/admin/deposits/${encodeURIComponent(id)}/escalate`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}
