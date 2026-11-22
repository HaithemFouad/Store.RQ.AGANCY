import { adminFetch, parseApiErrorMessage } from "@/lib/api/admin-client";

export type LoyaltyRewardType =
  | "cashback"
  | "deposit_bonus"
  | "points_multiplier";

export interface ApiLoyaltyTier {
  id: string;
  nameAr: string;
  nameEn: string;
  minSpendingUsd: number;
  extraDiscountPct: number;
  walletCashbackPct: number;
  executionSpeed: string;
  supportTier: string;
  icon: string;
  isActive: boolean;
  membersCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiRewardCampaign {
  id: string;
  title: string;
  description: string;
  targetTier: string | null;
  rewardType: LoyaltyRewardType;
  rewardValue: number;
  isActive: boolean;
  claimsCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface UpsertLoyaltyTierPayload {
  nameAr: string;
  nameEn: string;
  minSpendingUsd: number;
  extraDiscountPct: number;
  walletCashbackPct: number;
  executionSpeed: string;
  supportTier: string;
  icon: string;
  isActive: boolean;
}

export interface UpsertRewardCampaignPayload {
  title: string;
  description: string;
  targetTier: string | null;
  rewardType: LoyaltyRewardType;
  rewardValue: number;
  isActive: boolean;
}

export class AdminLoyaltyApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AdminLoyaltyApiError";
    this.statusCode = statusCode;
  }
}

export async function fetchAdminLoyaltyTiersApi(): Promise<ApiLoyaltyTier[]> {
  const response = await adminFetch("/admin/loyalty/tiers");
  if (!response.ok) {
    throw new AdminLoyaltyApiError(
      await parseApiErrorMessage(response),
      response.status
    );
  }
  const data = (await response.json()) as { tiers: ApiLoyaltyTier[] };
  return data.tiers;
}

export async function createAdminLoyaltyTierApi(
  payload: UpsertLoyaltyTierPayload
): Promise<ApiLoyaltyTier> {
  const response = await adminFetch("/admin/loyalty/tiers", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new AdminLoyaltyApiError(
      await parseApiErrorMessage(response),
      response.status
    );
  }
  const data = (await response.json()) as { tier: ApiLoyaltyTier };
  return data.tier;
}

export async function updateAdminLoyaltyTierApi(
  id: string,
  payload: Partial<UpsertLoyaltyTierPayload>
): Promise<ApiLoyaltyTier> {
  const response = await adminFetch(`/admin/loyalty/tiers/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new AdminLoyaltyApiError(
      await parseApiErrorMessage(response),
      response.status
    );
  }
  const data = (await response.json()) as { tier: ApiLoyaltyTier };
  return data.tier;
}

export async function deleteAdminLoyaltyTierApi(id: string): Promise<void> {
  const response = await adminFetch(`/admin/loyalty/tiers/${id}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new AdminLoyaltyApiError(
      await parseApiErrorMessage(response),
      response.status
    );
  }
}

export async function fetchAdminRewardCampaignsApi(): Promise<
  ApiRewardCampaign[]
> {
  const response = await adminFetch("/admin/loyalty/campaigns");
  if (!response.ok) {
    throw new AdminLoyaltyApiError(
      await parseApiErrorMessage(response),
      response.status
    );
  }
  const data = (await response.json()) as { campaigns: ApiRewardCampaign[] };
  return data.campaigns;
}

export async function createAdminRewardCampaignApi(
  payload: UpsertRewardCampaignPayload
): Promise<ApiRewardCampaign> {
  const response = await adminFetch("/admin/loyalty/campaigns", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new AdminLoyaltyApiError(
      await parseApiErrorMessage(response),
      response.status
    );
  }
  const data = (await response.json()) as { campaign: ApiRewardCampaign };
  return data.campaign;
}

export async function updateAdminRewardCampaignApi(
  id: string,
  payload: Partial<UpsertRewardCampaignPayload>
): Promise<ApiRewardCampaign> {
  const response = await adminFetch(`/admin/loyalty/campaigns/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new AdminLoyaltyApiError(
      await parseApiErrorMessage(response),
      response.status
    );
  }
  const data = (await response.json()) as { campaign: ApiRewardCampaign };
  return data.campaign;
}

export async function deleteAdminRewardCampaignApi(id: string): Promise<void> {
  const response = await adminFetch(`/admin/loyalty/campaigns/${id}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new AdminLoyaltyApiError(
      await parseApiErrorMessage(response),
      response.status
    );
  }
}
