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

function resolveReceiptAssetUrl(raw?: string | null): string | undefined {
  const clean = raw?.trim();
  if (!clean) return undefined;
  if (
    clean.startsWith("http://") ||
    clean.startsWith("https://") ||
    clean.startsWith("data:") ||
    clean.startsWith("blob:")
  ) {
    return clean;
  }
  const apiOrigin = ADMIN_API_BASE_URL.replace(/\/api\/v1\/?$/, "");
  return `${apiOrigin}${clean.startsWith("/") ? clean : `/${clean}`}`;
}

function normalizeDepositRecord(deposit: DepositRequest): DepositRequest {
  const resolvedReceipt = resolveReceiptAssetUrl(
    deposit.proof || deposit.receiptUrl
  );
  return {
    ...deposit,
    proof: resolvedReceipt,
    receiptUrl: resolvedReceipt ?? deposit.receiptUrl ?? null,
  };
}

export async function fetchAdminDepositsApi(): Promise<DepositRequest[]> {
  try {
    const res = await adminDepositsRequest<{ deposits: DepositRequest[] }>(
      "/admin/deposits",
      { method: "GET" }
    );
    return (res.deposits ?? []).map(normalizeDepositRecord);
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
    return res.deposit ? normalizeDepositRecord(res.deposit) : null;
  } catch (err) {
    if (err instanceof AdminDepositsApiError && err.statusCode === 404) {
      return null;
    }
    throw err;
  }
}

export async function recheckAdminDepositOcrApi(
  id: string
): Promise<DepositRequest> {
  const res = await adminDepositsRequest<{ deposit: DepositRequest }>(
    `/admin/deposits/${encodeURIComponent(id)}/recheck-ocr`,
    { method: "POST" }
  );
  return normalizeDepositRecord(res.deposit);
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
