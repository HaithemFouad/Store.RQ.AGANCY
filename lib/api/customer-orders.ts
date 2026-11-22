const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

export type CustomerOrderStatus =
  | "pending_review"
  | "processing"
  | "completed"
  | "rejected"
  | "failed"
  | "cancelled"
  | "refunded";

export interface CustomerOrderItem {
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
  status: CustomerOrderStatus;
  fulfillmentMethod: "manual" | "automatic";
  notes: string[];
  createdAt: string;
}

export async function fetchMyOrdersApi(): Promise<CustomerOrderItem[]> {
  const response = await fetch(`${API_BASE_URL}/orders/my`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("تعذر تحميل سجل المشتريات والطلبات.");
  }

  const data = (await response.json()) as { orders?: CustomerOrderItem[] };
  return Array.isArray(data.orders) ? data.orders : [];
}
