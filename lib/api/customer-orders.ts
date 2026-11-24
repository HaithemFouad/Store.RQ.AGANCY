import { CUSTOMER_API_BASE_URL, customerFetch } from "@/lib/api/customer-client";

export type CustomerOrderStatus =
  | "pending_review"
  | "processing"
  | "provider_unknown"
  | "needs_admin_review"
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
  statusLabelAr?: string;
  fulfillmentMethod: "manual" | "automatic";
  replayApi?: string | null;
  notes: string[];
  createdAt: string;
  updatedAt?: string;
}

export function getCustomerOrderStatusAr(status: CustomerOrderStatus): string {
  switch (status) {
    case "completed":
      return "مكتمل";
    case "failed":
    case "rejected":
    case "refunded":
      return "فشل واسترجاع الرصيد";
    case "pending_review":
    case "needs_admin_review":
      return "قيد المراجعة";
    case "cancelled":
      return "ملغي";
    case "processing":
    case "provider_unknown":
    default:
      return "قيد التنفيذ";
  }
}

export function getOrderStreamUrl(orderId: string): string {
  return `${CUSTOMER_API_BASE_URL}/orders/${encodeURIComponent(orderId)}/stream`;
}

export async function fetchMyOrdersApi(): Promise<CustomerOrderItem[]> {
  const response = await customerFetch(`/orders/my`, { method: "GET" });
  if (!response.ok) {
    throw new Error("تعذر تحميل سجل المشتريات والطلبات.");
  }
  const data = (await response.json()) as { orders?: CustomerOrderItem[] };
  return Array.isArray(data.orders) ? data.orders : [];
}

export async function fetchOrderByIdApi(
  orderId: string
): Promise<CustomerOrderItem> {
  const response = await customerFetch(
    `/orders/${encodeURIComponent(orderId)}`,
    { method: "GET" }
  );
  if (!response.ok) {
    throw new Error("تعذر تحميل تفاصيل الطلب.");
  }
  const data = (await response.json()) as { order: CustomerOrderItem };
  return data.order;
}

export async function createCustomerOrderApi(payload: {
  storeProductId: string;
  quantity?: number;
  params?: Record<string, string | number | boolean>;
}): Promise<{
  message: string;
  order: {
    id: string;
    orderNumber: string;
    status: CustomerOrderStatus;
    statusLabelAr?: string;
    replayApi?: string | null;
  };
}> {
  const response = await customerFetch(`/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const err = (await response.json().catch(() => ({}))) as {
      message?: string;
    };
    throw new Error(err.message || "تعذر إنشاء الطلب.");
  }
  return (await response.json()) as {
    message: string;
    order: {
      id: string;
      orderNumber: string;
      status: CustomerOrderStatus;
      statusLabelAr?: string;
      replayApi?: string | null;
    };
  };
}
