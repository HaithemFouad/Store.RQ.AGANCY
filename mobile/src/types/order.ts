import type { OrderStatus } from "@/constants/orderStatus";

export interface CustomerOrderInputEntry {
  label: string;
  value: string;
}

export interface CustomerOrder {
  id: string;
  orderNumber: string;
  productId: string;
  productName: string;
  category: string;
  packageName: string;
  quantity: number;
  originalPrice: number;
  discount: number;
  finalPrice: number;
  currency: string;
  paymentMethod: string;
  paymentStatus: "paid" | "unpaid" | "refunded";
  status: OrderStatus;
  statusLabelAr?: string;
  fulfillmentMethod: "manual" | "automatic";
  replayApi?: string | null;
  notes: string[];
  customerInputs?: CustomerOrderInputEntry[];
  failureReason?: string | null;
  createdAt: string;
  updatedAt?: string;
}
