/**
 * TypeScript Data Model for Admin Store Management (`/admin/store`).
 * Note: Profit and Margin are ALWAYS derived in the UI (`sellPrice - costPrice`, `profit / sellPrice`),
 * never stored on Package or Product records.
 */

export interface StoreSection {
  id: string;
  name: string;
  nameEn?: string;
  description: string;
  /** Material icon name or image URL/object-URL */
  icon: string;
  order: number;
  isActive: boolean;
  isVisible?: boolean;
  productsCount: number;
  activeProductsCount: number;
  isArchived: boolean;
  badgeText?: string;
  popularityPct?: number;
}

export interface StoreSectionInput {
  name: string;
  nameEn?: string;
  description: string;
  icon: string;
  isActive: boolean;
  isVisible?: boolean;
  badgeText?: string;
}

export type ProductOpeningType =
  | "packages_page"
  | "direct_modal"
  | "server_first"
  | "custom";

export type ProductPricingType = "single" | "packages";

export type ProductFulfillmentType = "auto" | "manual" | "api";

export type ProductFieldKind =
  | "player_id"
  | "user_id"
  | "egypt_phone"
  | "email"
  | "quantity"
  | "amount"
  | "notes"
  | "text"
  | "number"
  | "select";

export interface ProductField {
  id: string;
  label: string;
  kind: ProductFieldKind;
  placeholder: string;
  required: boolean;
  min?: number;
  max?: number;
  validationPattern?: string;
  options?: string[];
  order: number;
}

export interface ProductPackage {
  id: string;
  name: string;
  amount: string;
  bonus?: string;
  providerCostUsd?: number;
  profitPct?: number;
  totalUsd?: number;
  sellPrice: number;
  costPrice: number;
  fulfillment: "auto" | "manual";
  providerId?: string;
  externalProductId?: string;
  providerName?: string;
  isActive: boolean;
  order: number;
}

export interface ProductServer {
  id: string;
  name: string;
  deliveryType: "auto" | "manual";
  providerId?: string;
  externalProductId?: string;
  packages: ProductPackage[];
}

export interface StoreProduct {
  id: string;
  sectionId: string;
  sku?: string;
  name: string;
  nameEn?: string;
  description: string;
  logo: string;
  banner?: string;
  isActive: boolean;
  isVisible?: boolean;
  isArchived?: boolean;
  order: number;
  openingType: ProductOpeningType;
  pricingType: ProductPricingType;
  /** Note: "api" is a UI label only in this phase; no provider integration is active. */
  fulfillment: ProductFulfillmentType;
  providerId?: string;
  providerLabel?: string;
  externalProviderId?: string;
  monthlySalesCount?: number;
  hasOrders: boolean;
  fields: ProductField[];
  singlePrice?: {
    sellPrice: number;
    costPrice: number;
  };
  packages?: ProductPackage[];
  servers?: ProductServer[];
}

export interface StoreProductInput {
  name: string;
  nameEn?: string;
  sku?: string;
  description: string;
  logo: string;
  banner?: string;
  isActive: boolean;
  isVisible?: boolean;
  openingType: ProductOpeningType;
  pricingType: ProductPricingType;
  fulfillment: ProductFulfillmentType;
  providerId?: string;
  providerLabel?: string;
  externalProviderId?: string;
  fields: ProductField[];
  singlePrice?: {
    sellPrice: number;
    costPrice: number;
  };
  packages?: ProductPackage[];
  servers?: ProductServer[];
}
