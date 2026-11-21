import {
  ADMIN_API_BASE_URL,
  adminFetch,
  parseApiErrorMessage,
} from "@/lib/api/admin-client";
import type { DepositRequest } from "@/lib/data/wallet-finance";

export class AdminDepositsApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AdminDepositsApiError";
    this.statusCode = statusCode;
  }
}

async function adminDepositsRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await adminFetch(path, init);

  if (!response.ok) {
    const message = await parseApiErrorMessage(response);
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
  return `${ADMIN_API_BASE_URL}/admin/deposits/${encodeURIComponent(id)}/receipt`;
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
