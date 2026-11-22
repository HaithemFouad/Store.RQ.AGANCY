const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

export interface CustomerWalletSummary {
  balance: number;
  totalDeposits: number;
  totalWithdrawals: number;
  totalSpending: number;
  status: "active" | "frozen";
  currency: string;
  lastTransactionAt: string | null;
}

export interface CustomerWalletTransaction {
  id: string;
  direction: "credit" | "debit";
  type: "deposit" | "withdrawal" | "purchase" | "refund" | "adjustment";
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  referenceId: string;
  description: string;
  createdAt: string;
}

export interface CustomerWalletLedgerResponse {
  wallet: CustomerWalletSummary;
  transactions: CustomerWalletTransaction[];
}

export async function fetchMyWalletLedgerApi(): Promise<CustomerWalletLedgerResponse> {
  const response = await fetch(`${API_BASE_URL}/wallet/ledger`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("تعذر تحميل سجل الحركات المالية.");
  }

  return (await response.json()) as CustomerWalletLedgerResponse;
}
