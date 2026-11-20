import type { Wallet, WalletTransaction } from "@/lib/data/wallet-finance";

export interface AdminWalletStats {
  totalBalance: number;
  deposits: number;
  spending: number;
  pendingDeposits: number;
  activeWallets: number;
  transactions: number;
}

export const EMPTY_ADMIN_WALLET_STATS: AdminWalletStats = {
  totalBalance: 0,
  deposits: 0,
  spending: 0,
  pendingDeposits: 0,
  activeWallets: 0,
  transactions: 0,
};

export interface AdminWalletsListResponse {
  wallets: Wallet[];
  stats: AdminWalletStats;
  transactionCountsByCustomer?: Record<string, number>;
}

export class AdminWalletsApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AdminWalletsApiError";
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

async function adminWalletsRequest<T>(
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
    throw new AdminWalletsApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export async function fetchAdminWalletsApi(): Promise<AdminWalletsListResponse> {
  try {
    return await adminWalletsRequest<AdminWalletsListResponse>(
      "/admin/wallets",
      { method: "GET" }
    );
  } catch (err) {
    // Wallets endpoint is not yet implemented in Phase 1; return clean empty state.
    if (err instanceof AdminWalletsApiError && err.statusCode === 404) {
      return {
        wallets: [],
        stats: { ...EMPTY_ADMIN_WALLET_STATS },
      };
    }
    throw err;
  }
}

export async function fetchAdminWalletDetailApi(customerId: string): Promise<{
  wallet: Wallet | null;
  transactions: WalletTransaction[];
}> {
  try {
    const [walletRes, txRes] = await Promise.all([
      adminWalletsRequest<{ wallet: Wallet }>(
        `/admin/wallets/${encodeURIComponent(customerId)}`,
        { method: "GET" }
      ),
      adminWalletsRequest<{ transactions: WalletTransaction[] }>(
        `/admin/wallets/${encodeURIComponent(customerId)}/transactions`,
        { method: "GET" }
      ),
    ]);
    return {
      wallet: walletRes.wallet,
      transactions: txRes.transactions ?? [],
    };
  } catch (err) {
    if (err instanceof AdminWalletsApiError && err.statusCode === 404) {
      return { wallet: null, transactions: [] };
    }
    throw err;
  }
}

export async function creditAdminWalletApi(
  customerId: string,
  payload: { amount: number; reason: string; idempotencyKey: string }
): Promise<{ wallet: Wallet; transaction: WalletTransaction }> {
  return adminWalletsRequest<{
    wallet: Wallet;
    transaction: WalletTransaction;
  }>(`/admin/wallets/${encodeURIComponent(customerId)}/credit`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function debitAdminWalletApi(
  customerId: string,
  payload: { amount: number; reason: string; idempotencyKey: string }
): Promise<{ wallet: Wallet; transaction: WalletTransaction }> {
  return adminWalletsRequest<{
    wallet: Wallet;
    transaction: WalletTransaction;
  }>(`/admin/wallets/${encodeURIComponent(customerId)}/debit`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function toggleAdminWalletFreezeApi(
  customerId: string
): Promise<{ wallet: Wallet }> {
  return adminWalletsRequest<{ wallet: Wallet }>(
    `/admin/wallets/${encodeURIComponent(customerId)}/toggle-freeze`,
    {
      method: "POST",
    }
  );
}
