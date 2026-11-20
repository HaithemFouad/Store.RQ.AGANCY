export type AdminOrderStatus =
  | "pending_review"
  | "processing"
  | "completed"
  | "rejected"
  | "failed"
  | "cancelled"
  | "refunded";

export type FulfillmentMethod = "manual" | "automatic";
export type PaymentStatus = "paid" | "pending" | "failed" | "refunded";

export interface OrderTimelineEvent {
  id: string;
  label: string;
  detail?: string;
  createdAt: string;
  tone?: "gold" | "mint" | "error" | "purple";
}

export interface CustomerInputValue {
  key: string;
  label: string;
  value: string;
}

export interface AdminOrder {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerTier?: "VIP" | "GOLD" | "SILVER";
  productId: string;
  productName: string;
  productType: string;
  category: string;
  packageId?: string;
  packageName?: string;
  quantity: number;
  originalPrice: number;
  discount: number;
  finalPrice: number;
  currency: string;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  transactionId: string;
  customerInputs: CustomerInputValue[];
  fulfillmentMethod: FulfillmentMethod;
  fulfillmentStatus: AdminOrderStatus;
  status: AdminOrderStatus;
  providerId?: string;
  providerName?: string;
  providerOrderId?: string;
  providerQuantity?: number;
  deliveredCode?: string;
  adminNotes: string[];
  failureReason?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  completedAt?: string;
  timeline: OrderTimelineEvent[];
}

export interface FulfillmentRule {
  id: string;
  name: string;
  method: FulfillmentMethod;
  retry: boolean;
  cancellation: boolean;
  refund: boolean;
  timeout: number;
  active: boolean;
}
