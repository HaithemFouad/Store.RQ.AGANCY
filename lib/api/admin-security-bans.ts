import { adminFetch, parseApiErrorMessage } from "@/lib/api/admin-client";

export interface SecurityBannedCustomer {
  id: string;
  customerCode: string;
  displayName: string;
  email: string;
  phone: string;
  status: string;
  securityBanPermanent: boolean;
  securityBanUntil: string | null;
  remainingSeconds: number;
  securityBanReason: string;
  securityBanEndpoint: string;
  securityBanAt: string | null;
  securityBanCount: number;
}

export interface SecurityEventItem {
  id: string;
  type: string;
  severity: "low" | "medium" | "high";
  userId: string | null;
  ip: string;
  route: string;
  method: string;
  field: string;
  reasonCode: string;
  truncatedValue: string;
  createdAt: string;
}

export interface SecurityIpBlockItem {
  id: string;
  ip: string;
  strikes: number;
  blockLevel: number;
  blockedUntil: string | null;
  lastReasonCode: string;
  lastEventAt: string;
}

export async function fetchSecurityBansApi(): Promise<
  SecurityBannedCustomer[]
> {
  const res = await adminFetch("/admin/security-bans", { method: "GET" });
  if (!res.ok) {
    throw new Error(await parseApiErrorMessage(res));
  }
  const data = (await res.json()) as { bans?: SecurityBannedCustomer[] };
  return data.bans ?? [];
}

export async function fetchSecurityEventsApi(filters?: {
  severity?: string;
  userId?: string;
  ip?: string;
}): Promise<SecurityEventItem[]> {
  const params = new URLSearchParams();
  if (filters?.severity && filters.severity !== "all") {
    params.set("severity", filters.severity);
  }
  if (filters?.userId?.trim()) params.set("userId", filters.userId.trim());
  if (filters?.ip?.trim()) params.set("ip", filters.ip.trim());
  const qs = params.toString();
  const res = await adminFetch(`/admin/security-bans/events${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
  if (!res.ok) throw new Error(await parseApiErrorMessage(res));
  const data = (await res.json()) as { events?: SecurityEventItem[] };
  return data.events ?? [];
}

export async function fetchIpBlocksApi(): Promise<SecurityIpBlockItem[]> {
  const res = await adminFetch("/admin/security-bans/ip-blocks", {
    method: "GET",
  });
  if (!res.ok) throw new Error(await parseApiErrorMessage(res));
  const data = (await res.json()) as { blocks?: SecurityIpBlockItem[] };
  return data.blocks ?? [];
}

export async function unblockIpApi(ip: string): Promise<void> {
  const res = await adminFetch(
    `/admin/security-bans/ip-blocks/${encodeURIComponent(ip)}/unblock`,
    { method: "POST" }
  );
  if (!res.ok) throw new Error(await parseApiErrorMessage(res));
}

export async function unlockSecurityCustomerApi(
  customerId: string,
  reason = ""
): Promise<void> {
  const res = await adminFetch(
    `/admin/security-bans/${encodeURIComponent(customerId)}/unlock`,
    {
      method: "POST",
      body: JSON.stringify({ reason }),
    }
  );
  if (!res.ok) throw new Error(await parseApiErrorMessage(res));
}

export async function suspendSecurityCustomerApi(
  customerId: string,
  reason: string
): Promise<void> {
  const res = await adminFetch(
    `/admin/security-bans/${encodeURIComponent(customerId)}/suspend`,
    {
      method: "POST",
      body: JSON.stringify({ reason }),
    }
  );
  if (!res.ok) throw new Error(await parseApiErrorMessage(res));
}

export async function terminateCustomerSessionsApi(
  customerId: string
): Promise<void> {
  const res = await adminFetch(
    `/admin/security-bans/${encodeURIComponent(customerId)}/terminate-sessions`,
    { method: "POST" }
  );
  if (!res.ok) throw new Error(await parseApiErrorMessage(res));
}

export async function permanentSecurityBanApi(
  customerId: string
): Promise<void> {
  const res = await adminFetch(
    `/admin/security-bans/${encodeURIComponent(customerId)}/permanent`,
    { method: "POST" }
  );
  if (!res.ok) {
    throw new Error(await parseApiErrorMessage(res));
  }
}

export async function unbanSecurityCustomerApi(
  customerId: string
): Promise<void> {
  const res = await adminFetch(
    `/admin/security-bans/${encodeURIComponent(customerId)}/unban`,
    { method: "POST" }
  );
  if (!res.ok) {
    throw new Error(await parseApiErrorMessage(res));
  }
}
