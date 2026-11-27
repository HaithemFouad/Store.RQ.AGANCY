export type WalletTransactionDirection = "credit" | "debit";

export type WalletTransactionType =
  | "deposit"
  | "withdrawal"
  | "purchase"
  | "refund"
  | "adjustment";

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
  direction: WalletTransactionDirection;
  type: WalletTransactionType;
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
