import { adminFetch, parseApiErrorMessage } from "@/lib/api/admin-client";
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

async function adminWalletsRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await adminFetch(path, init);

  if (!response.ok) {
    const message = await parseApiErrorMessage(response);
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
