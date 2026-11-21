export type CustomerStatus = "active" | "restricted" | "suspended" | "banned";
export type CustomerRole = "CUSTOMER" | "WHOLESALE" | "VIP";
export type CustomerTier = "BRONZE" | "SILVER" | "GOLD" | "VIP";
export type SegmentFeatureType =
  | "standard"
  | "api"
  | "wholesale"
  | "wholesale_api";
export type RestrictionType =
  | "orders"
  | "wallet"
  | "deposits"
  | "promotions"
  | "login";

export interface CustomerNote {
  id: string;
  content: string;
  author: string;
  createdAt: string;
}

export interface CustomerRestriction {
  id: string;
  type: RestrictionType;
  reason: string;
  active: boolean;
  createdAt: string;
  createdBy: string;
}

export interface WholesaleProductDiscount {
  productId: string;
  productName: string;
  discountPercent: number;
}

export interface CustomerApiSettings {
  apiEnabled: boolean;
  maskedApiToken: string | null;
  allowedIps: string;
  webhookUrl: string;
  allowAllIps: boolean;
  lastUpdatedAt?: string | null;
}

export interface CustomerRecord {
  id: string;
  customerCode: string;
  displayName: string;
  email: string;
  phone: string;
  status: CustomerStatus;
  role: CustomerRole;
  tier: CustomerTier;
  currency: string;
  kycVerified: boolean;
  wholesaleDiscountPercent: number;
  tags: string[];
  segmentIds: string[];
  customProductDiscounts: WholesaleProductDiscount[];
  notes: CustomerNote[];
  restrictions: CustomerRestriction[];
  apiSettings: CustomerApiSettings;
  walletBalance: number;
  walletStatus: "active" | "frozen";
  totalDeposits: number;
  totalWithdrawals: number;
  totalSpending: number;
  totalOrders: number;
  completedOrders: number;
  pendingOrders: number;
  rejectedOrders: number;
  registeredAt: string;
  lastLoginAt: string | null;
}

export interface CustomerStats {
  total: number;
  active: number;
  restricted: number;
  vipCount: number;
  newCustomersCount: number;
  spending: number;
  totalBalances: number;
}

export interface CustomerPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CustomerSegment {
  id: string;
  name: string;
  description: string;
  status: "active" | "disabled";
  segmentType: SegmentFeatureType;
  enableApiAccess: boolean;
  defaultDiscountPercent: number;
  productDiscounts: WholesaleProductDiscount[];
  minSpending: number;
  statusFilter: string;
  roleFilter: string;
  criteria: string;
  count: number;
  createdAt: string;
}

export interface CustomerKycRequest {
  id: string;
  customerId: string;
  customerCode: string;
  customerName: string;
  email: string;
  phone: string;
  docType: "national_id" | "passport" | "driver_license";
  idNumber: string;
  country: string;
  status: "pending" | "approved" | "rejected" | "needs_resubmit";
  reviewedBy: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  frontImageUrl: string | null;
  selfieImageUrl: string | null;
  submittedAt: string;
}
