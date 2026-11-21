import { adminFetch, parseApiErrorMessage } from "@/lib/api/admin-client";
import type {
  CustomerKycRequest,
  CustomerNote,
  CustomerPagination,
  CustomerRecord,
  CustomerRestriction,
  CustomerRole,
  CustomerSegment,
  CustomerStats,
  CustomerStatus,
  CustomerTier,
  RestrictionType,
  WholesaleProductDiscount,
  SegmentFeatureType,
} from "@/lib/types/customers";

export const segmentTypeLabels: Record<SegmentFeatureType, string> = {
  standard: "شريحة تسويقية قياسية",
  api: "شريحة ربط برمجي (API Token)",
  wholesale: "شريحة تجار جملة (خصم منتجات %)",
  wholesale_api: "شريحة تجار جملة + ربط API",
};

export const orderStatusLabels: Record<string, string> = {
  pending_review: "بانتظار المراجعة",
  processing: "قيد التنفيذ",
  completed: "مكتمل",
  rejected: "مرفوض",
  failed: "فاشل",
  cancelled: "ملغي",
  refunded: "مسترد",
};

export const customerStatusLabels: Record<CustomerStatus, string> = {
  active: "نشط",
  restricted: "مقيّد جزئياً",
  suspended: "موقوف مؤقتاً",
  banned: "محظور نهائياً",
};

export const customerRoleLabels: Record<CustomerRole, string> = {
  CUSTOMER: "عميل متجر",
  WHOLESALE: "تاجر جملة / موزع",
  VIP: "عضو روقان VIP",
};

export const restrictionLabels: Record<RestrictionType, string> = {
  orders: "تقييد إنشاء الطلبات الشرائية",
  wallet: "تجميد استخدام رصيد المحفظة",
  deposits: "تقييد طلبات شحن وإيداع الرصيد",
  promotions: "الحرمان من الكوبونات والعروض",
  login: "تقييد تسجيل الدخول",
};

export class AdminCustomersApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AdminCustomersApiError";
    this.statusCode = statusCode;
  }
}

async function adminCustomersRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await adminFetch(path, init);
  if (!response.ok) {
    const message = await parseApiErrorMessage(response);
    throw new AdminCustomersApiError(message, response.status);
  }
  return (await response.json()) as T;
}

export async function fetchAdminCustomersApi(params?: {
  search?: string;
  status?: string;
  role?: string;
  tier?: string;
  sortBy?: string;
  sortDir?: "asc" | "desc";
  page?: number;
  limit?: number;
}): Promise<{
  customers: CustomerRecord[];
  pagination: CustomerPagination;
  stats: CustomerStats;
}> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set("search", params.search);
  if (params?.status && params.status !== "all") qs.set("status", params.status);
  if (params?.role && params.role !== "all") qs.set("role", params.role);
  if (params?.tier && params.tier !== "all") qs.set("tier", params.tier);
  if (params?.sortBy) qs.set("sortBy", params.sortBy);
  if (params?.sortDir) qs.set("sortDir", params.sortDir);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";

  return adminCustomersRequest(`/admin/customers${suffix}`, { method: "GET" });
}

export async function fetchAdminCustomerDetailApi(id: string): Promise<{
  customer: CustomerRecord;
  wallet: Record<string, unknown>;
  orders: Array<Record<string, unknown>>;
  deposits: Array<Record<string, unknown>>;
  transactions: Array<Record<string, unknown>>;
}> {
  return adminCustomersRequest(`/admin/customers/${encodeURIComponent(id)}`, {
    method: "GET",
  });
}

export async function createAdminCustomerApi(payload: {
  customerCode?: string;
  displayName: string;
  email: string;
  phone?: string;
  role?: CustomerRole;
  tier?: CustomerTier;
  currency?: string;
  initialBalance?: number;
}): Promise<{ customer: CustomerRecord }> {
  return adminCustomersRequest("/admin/customers", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateAdminCustomerApi(
  id: string,
  payload: {
    displayName?: string;
    email?: string;
    phone?: string;
    currency?: string;
    kycVerified?: boolean;
  }
): Promise<{ customer: CustomerRecord }> {
  return adminCustomersRequest(`/admin/customers/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function updateAdminCustomerStatusApi(
  id: string,
  status: CustomerStatus,
  reason?: string
): Promise<{ customer: CustomerRecord }> {
  return adminCustomersRequest(
    `/admin/customers/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status, reason }),
    }
  );
}

export async function updateAdminCustomerRoleTierApi(
  id: string,
  role: CustomerRole,
  tier: CustomerTier
): Promise<{ customer: CustomerRecord }> {
  return adminCustomersRequest(
    `/admin/customers/${encodeURIComponent(id)}/role-tier`,
    {
      method: "PATCH",
      body: JSON.stringify({ role, tier }),
    }
  );
}

export async function updateAdminCustomerWholesaleApi(
  id: string,
  payload: {
    wholesaleDiscountPercent?: number;
    segmentIds?: string[];
    customProductDiscounts?: WholesaleProductDiscount[];
  }
): Promise<{ customer: CustomerRecord }> {
  return adminCustomersRequest(
    `/admin/customers/${encodeURIComponent(id)}/wholesale`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

export async function updateAdminCustomerApiSettingsApi(
  id: string,
  payload: {
    apiEnabled: boolean;
    allowedIps?: string;
    webhookUrl?: string;
    allowAllIps?: boolean;
  }
): Promise<{ customer: CustomerRecord }> {
  return adminCustomersRequest(
    `/admin/customers/${encodeURIComponent(id)}/api-settings`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

export async function regenerateAdminCustomerApiTokenApi(
  id: string
): Promise<{ token: string; maskedApiToken: string }> {
  return adminCustomersRequest(
    `/admin/customers/${encodeURIComponent(id)}/api-token/regenerate`,
    { method: "POST" }
  );
}

export async function addAdminCustomerNoteApi(
  id: string,
  content: string
): Promise<{ notes: CustomerNote[] }> {
  return adminCustomersRequest(
    `/admin/customers/${encodeURIComponent(id)}/notes`,
    {
      method: "POST",
      body: JSON.stringify({ content }),
    }
  );
}

export async function deleteAdminCustomerNoteApi(
  id: string,
  noteId: string
): Promise<{ notes: CustomerNote[] }> {
  return adminCustomersRequest(
    `/admin/customers/${encodeURIComponent(id)}/notes/${encodeURIComponent(noteId)}`,
    { method: "DELETE" }
  );
}

export async function addAdminCustomerRestrictionApi(
  id: string,
  type: RestrictionType,
  reason: string
): Promise<{ restrictions: CustomerRestriction[]; status: CustomerStatus }> {
  return adminCustomersRequest(
    `/admin/customers/${encodeURIComponent(id)}/restrictions`,
    {
      method: "POST",
      body: JSON.stringify({ type, reason }),
    }
  );
}

export async function toggleAdminCustomerRestrictionApi(
  id: string,
  restrictionId: string
): Promise<{ restrictions: CustomerRestriction[] }> {
  return adminCustomersRequest(
    `/admin/customers/${encodeURIComponent(id)}/restrictions/${encodeURIComponent(restrictionId)}`,
    { method: "PATCH" }
  );
}

export async function fetchAdminCustomerSegmentsApi(): Promise<
  CustomerSegment[]
> {
  const res = await adminCustomersRequest<{ segments: CustomerSegment[] }>(
    "/admin/customers/segments",
    { method: "GET" }
  );
  return res.segments ?? [];
}

export async function saveAdminCustomerSegmentApi(
  segment: Partial<CustomerSegment> & { name: string }
): Promise<{ segment: { id: string; name: string } }> {
  return adminCustomersRequest("/admin/customers/segments", {
    method: "POST",
    body: JSON.stringify(segment),
  });
}

export async function deleteAdminCustomerSegmentApi(
  segmentId: string
): Promise<{ deleted: boolean }> {
  return adminCustomersRequest(
    `/admin/customers/segments/${encodeURIComponent(segmentId)}`,
    { method: "DELETE" }
  );
}

export async function fetchAdminKycRequestsApi(): Promise<
  CustomerKycRequest[]
> {
  const res = await adminCustomersRequest<{ requests: CustomerKycRequest[] }>(
    "/admin/customers/kyc",
    { method: "GET" }
  );
  return res.requests ?? [];
}

export async function reviewAdminKycRequestApi(
  kycId: string,
  status: "approved" | "rejected" | "needs_resubmit",
  rejectionReason?: string
) {
  return adminCustomersRequest(
    `/admin/customers/kyc/${encodeURIComponent(kycId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ status, rejectionReason }),
    }
  );
}
