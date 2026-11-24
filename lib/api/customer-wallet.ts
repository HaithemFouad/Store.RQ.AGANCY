import { customerFetch } from "@/lib/api/customer-client";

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
  const response = await customerFetch("/wallet/ledger", {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error("تعذر تحميل سجل الحركات المالية.");
  }

  return (await response.json()) as CustomerWalletLedgerResponse;
}
