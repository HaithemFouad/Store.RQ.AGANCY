import type {
  AdminOrder,
  AdminOrderStatus,
  FulfillmentMethod,
} from "@/lib/types/admin-orders";

export const ORDER_STATUS_LABELS: Record<AdminOrderStatus, string> = {
  pending_review: "بانتظار المراجعة",
  processing: "قيد التنفيذ",
  completed: "مكتمل",
  rejected: "مرفوض",
  failed: "فاشل",
  cancelled: "ملغي",
  refunded: "مسترد",
};

export const FULFILLMENT_METHOD_LABELS: Record<FulfillmentMethod, string> = {
  manual: "تنفيذ يدوي",
  automatic: "تنفيذ تلقائي (API)",
};

export const EMPTY_ADMIN_ORDER_COUNTS: Record<AdminOrderStatus, number> = {
  pending_review: 0,
  processing: 0,
  completed: 0,
  rejected: 0,
  failed: 0,
  cancelled: 0,
  refunded: 0,
};

export interface AdminOrdersListResponse {
  orders: AdminOrder[];
  counts: Record<AdminOrderStatus, number>;
}

export class AdminOrdersApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AdminOrdersApiError";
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

async function adminOrdersRequest<T>(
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
    throw new AdminOrdersApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export function canTransitionOrder(
  order: AdminOrder,
  next: AdminOrderStatus
): boolean {
  const map: Record<AdminOrderStatus, AdminOrderStatus[]> = {
    pending_review: ["processing", "completed", "rejected", "cancelled"],
    processing: ["completed", "failed", "cancelled", "refunded"],
    completed: ["refunded"],
    rejected: ["refunded"],
    failed: ["processing", "completed", "refunded", "cancelled"],
    cancelled: ["refunded"],
    refunded: [],
  };
  return map[order.status]?.includes(next) ?? false;
}

export async function fetchAdminOrdersApi(params?: {
  status?: AdminOrderStatus;
  statuses?: AdminOrderStatus[];
  method?: FulfillmentMethod;
  q?: string;
}): Promise<AdminOrdersListResponse> {
  const search = new URLSearchParams();
  if (params?.status) search.set("status", params.status);
  if (params?.statuses?.length) search.set("statuses", params.statuses.join(","));
  if (params?.method) search.set("method", params.method);
  if (params?.q?.trim()) search.set("q", params.q.trim());
  const qs = search.toString();

  try {
    return await adminOrdersRequest<AdminOrdersListResponse>(
      `/admin/orders${qs ? `?${qs}` : ""}`,
      { method: "GET" }
    );
  } catch (err) {
    // Orders endpoint is not yet implemented in Phase 1; return clean empty state.
    if (err instanceof AdminOrdersApiError && err.statusCode === 404) {
      return {
        orders: [],
        counts: { ...EMPTY_ADMIN_ORDER_COUNTS },
      };
    }
    throw err;
  }
}

export async function fetchAdminOrderByIdApi(
  id: string
): Promise<AdminOrder | null> {
  try {
    const res = await adminOrdersRequest<{ order: AdminOrder }>(
      `/admin/orders/${encodeURIComponent(id)}`,
      { method: "GET" }
    );
    return res.order;
  } catch (err) {
    if (err instanceof AdminOrdersApiError && err.statusCode === 404) {
      return null;
    }
    throw err;
  }
}

export async function transitionAdminOrderApi(
  id: string,
  nextStatus: AdminOrderStatus
): Promise<AdminOrder> {
  const res = await adminOrdersRequest<{ order: AdminOrder }>(
    `/admin/orders/${encodeURIComponent(id)}/transition`,
    {
      method: "POST",
      body: JSON.stringify({ status: nextStatus }),
    }
  );
  return res.order;
}

export async function addAdminOrderNoteApi(
  id: string,
  note: string
): Promise<AdminOrder> {
  const res = await adminOrdersRequest<{ order: AdminOrder }>(
    `/admin/orders/${encodeURIComponent(id)}/notes`,
    {
      method: "POST",
      body: JSON.stringify({ note }),
    }
  );
  return res.order;
}

export async function dispatchAdminOrderViaProviderApi(
  id: string,
  overrideQty?: number
): Promise<{ message: string; order: AdminOrder }> {
  return adminOrdersRequest<{ message: string; order: AdminOrder }>(
    `/admin/orders/${encodeURIComponent(id)}/dispatch`,
    {
      method: "POST",
      body: JSON.stringify(
        overrideQty && overrideQty > 0 ? { providerQuantity: overrideQty } : {}
      ),
    }
  );
}

export async function syncAdminOrderStatusViaProviderApi(
  id: string
): Promise<{ message: string; order: AdminOrder }> {
  return adminOrdersRequest<{ message: string; order: AdminOrder }>(
    `/admin/orders/${encodeURIComponent(id)}/sync-status`,
    {
      method: "POST",
    }
  );
}
