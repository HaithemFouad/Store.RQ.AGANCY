const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

export type CustomerKycDocType =
  | "national_id"
  | "passport"
  | "driver_license";

export type CustomerKycStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "needs_resubmit";

export interface CustomerKycRequestItem {
  id: string;
  docType: CustomerKycDocType;
  idNumber: string;
  country: string;
  status: CustomerKycStatus;
  rejectionReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface CustomerKycOverview {
  kycVerified: boolean;
  latestRequest: CustomerKycRequestItem | null;
}

export async function fetchMyKycStatusApi(): Promise<CustomerKycOverview> {
  const response = await fetch(`${API_BASE_URL}/kyc/my`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("تعذر تحميل حالة توثيق الهوية.");
  }

  return (await response.json()) as CustomerKycOverview;
}

export async function submitCustomerKycApi(payload: {
  docType: CustomerKycDocType;
  idNumber: string;
  country: string;
  frontImageUrl?: string;
  selfieImageUrl?: string;
}): Promise<CustomerKycRequestItem> {
  const response = await fetch(`${API_BASE_URL}/kyc`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    cache: "no-store",
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let msg = "تعذر إرسال طلب توثيق الهوية.";
    try {
      const err = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(err.message) && err.message[0]) {
        msg = err.message[0];
      } else if (typeof err.message === "string" && err.message.trim()) {
        msg = err.message;
      }
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  const data = (await response.json()) as { request: CustomerKycRequestItem };
  return data.request;
}
