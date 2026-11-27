export type DepositStatus =
  | "pending"
  | "under_review"
  | "confirmed"
  | "rejected"
  | "expired"
  | "cancelled";

export interface PaymentMethodItem {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  minAmount: number;
  maxAmount: number;
  receiverTitle: string;
  receiverAccount: string;
  instructions: string[];
  requiresEgyptianMobile: boolean;
}

export interface DepositRequest {
  id: string;
  depositNumber: string;
  amount: number;
  paymentMethod: string;
  senderNumber: string;
  status: DepositStatus;
  createdAt: string;
  expiresAt: string | null;
  receiptUrl: string | null;
  receiptUploadedAt: string | null;
  rejectionReason?: string | null;
  receiverTitle?: string;
  receiverAccount?: string;
}
