const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

export type CustomerRewardType =
  | "cashback"
  | "deposit_bonus"
  | "points_multiplier";

export interface CustomerLoyaltyTier {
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
}

export interface CustomerRewardCampaign {
  id: string;
  title: string;
  description: string;
  targetTier: string | null;
  rewardType: CustomerRewardType;
  rewardValue: number;
  isActive: boolean;
}

export interface CustomerQualifyingOrder {
  id: string;
  orderNumber: string;
  productName: string;
  category: string;
  amount: number;
  currency: string;
  cashbackAmount: number;
  createdAt: string;
}

export interface CustomerLoyaltyOverview {
  totalSpendingUsd: number;
  currency: string;
  currentTier: CustomerLoyaltyTier | null;
  nextTier: CustomerLoyaltyTier | null;
  tiers: CustomerLoyaltyTier[];
  campaigns: CustomerRewardCampaign[];
  qualifyingOrders: CustomerQualifyingOrder[];
}

export async function fetchCustomerLoyaltyOverviewApi(): Promise<CustomerLoyaltyOverview> {
  const response = await fetch(`${API_BASE_URL}/loyalty/overview`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("تعذر تحميل بيانات مستويات الولاء والمكافآت.");
  }

  return (await response.json()) as CustomerLoyaltyOverview;
}
