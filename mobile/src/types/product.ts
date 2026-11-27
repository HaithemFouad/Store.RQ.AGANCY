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

export interface PublicStoreSection {
  id: string;
  name: string;
  nameEn?: string;
  slug?: string;
  description: string;
  icon: string;
  order: number;
  isActive: boolean;
  badgeText?: string;
  productsCount: number;
  activeProductsCount: number;
}

export interface PublicStoreProductPackage {
  id: string;
  name: string;
  amount: string;
  bonus?: string;
  sellPrice: number;
  fulfillment: "auto" | "manual";
  isActive: boolean;
  order: number;
}

export interface PublicStoreProductServer {
  id: string;
  name: string;
  deliveryType: "auto" | "manual";
  packages: PublicStoreProductPackage[];
}

export interface PublicStoreProductField {
  id: string;
  label: string;
  kind: ProductFieldKind;
  placeholder?: string;
  required: boolean;
  min?: number;
  max?: number;
  validationPattern?: string;
  options?: string[];
  order: number;
}

export interface PublicStoreProduct {
  id: string;
  sectionId: string;
  name: string;
  nameEn?: string;
  description: string;
  logo: string;
  banner?: string;
  order: number;
  openingType: ProductOpeningType;
  pricingType: ProductPricingType;
  fulfillment: ProductFulfillmentType;
  sellPrice: number;
  currency: string;
  availability: "available" | "unavailable" | "unknown";
  isAvailableForPurchase: boolean;
  fields: PublicStoreProductField[];
  singlePrice?: { sellPrice: number };
  packages?: PublicStoreProductPackage[];
  servers?: PublicStoreProductServer[];
}
