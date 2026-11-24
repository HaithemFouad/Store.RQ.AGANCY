/**
 * TypeScript Data Model for Admin Service Providers (`/admin/provider`).
 */

export type ProviderStatus =
  | "active"
  | "inactive"
  | "configuration_required"
  | "error";

export type ProviderIntegrationType = "api" | "manual";

export type ProviderAdapterType =
  | "top1store"
  | "technorex_compatible"
  | "smm_v2"
  | "custom_rest"
  | "manual";

export type ProviderApiPreset =
  | "top1store"
  | "technorex_compatible"
  | "smm_v2"
  | "custom";

export type ProviderAuthType =
  | "api-token"
  | "bearer"
  | "query"
  | "key_secret"
  | "hmac";

export interface ProviderAdapterDescriptor {
  adapterType: ProviderAdapterType;
  label: string;
  defaultBaseUrl: string;
  defaultAuthType: ProviderAuthType;
  defaultAuthParamName: string;
  defaultOrderMethod: "GET" | "POST";
  defaultEndpoints: {
    profile: string;
    products: string;
    order: string;
    status: string;
  };
}

export type ProviderSyncStatus = "idle" | "running" | "success" | "failed";

export type ProviderPricingType =
  | "UNIT_PRICE"
  | "FIXED_PACKAGE_PRICE"
  | "PER_1000_PRICE"
  | "QUANTITY_BASED_PRICE"
  | "CUSTOM";

export type ProviderPricingMode = ProviderPricingType | "AUTO_FROM_PRODUCT";
export type ProviderQuantityMode = "range" | "fixed_options" | "package" | "none";
export type ProviderPricingStatus = "resolved" | "needs_review";

export interface ProviderSyncStats {
  reviewedCount: number;
  priceChangedCount: number;
  becameUnavailableCount: number;
  becameAvailableCount: number;
}

export interface ServiceProvider {
  id: string;
  name: string;
  code: string;
  baseUrl: string;
  integrationType: ProviderIntegrationType;
  adapterType?: ProviderAdapterType;
  apiPreset?: ProviderApiPreset;
  authType: ProviderAuthType;
  authParamName: string;
  profileEndpoint: string;
  productsEndpoint: string;
  orderEndpoint: string;
  orderMethod: "GET" | "POST";
  statusEndpoint: string;
  status: ProviderStatus;
  description: string;
  notes?: string;
  timeoutMs?: number;
  webhookEnabled?: boolean;
  tokenConfigured: boolean;
  maskedToken?: string | null;
  hasApiKey?: boolean;
  hasApiSecret?: boolean;
  hasWebhookSecret?: boolean;
  lastBalance?: string | null;
  lastConnectionCheck?: string | null;
  lastError?: string | null;
  autoSyncEnabled?: boolean;
  lastCatalogFetchAt?: string | null;
  lastSyncedAt?: string | null;
  syncStatus?: ProviderSyncStatus;
  syncError?: string | null;
  lastSyncStats?: ProviderSyncStats;
  defaultSourceCurrency?: string | null;
  defaultPricingMode?: ProviderPricingMode;
}

export interface ServiceProviderInput {
  id?: string;
  name: string;
  code: string;
  baseUrl: string;
  integrationType: ProviderIntegrationType;
  adapterType?: ProviderAdapterType;
  apiPreset?: ProviderApiPreset;
  authType: ProviderAuthType;
  authParamName: string;
  profileEndpoint: string;
  productsEndpoint: string;
  orderEndpoint: string;
  orderMethod: "GET" | "POST";
  statusEndpoint: string;
  status: ProviderStatus;
  description: string;
  notes?: string;
  timeoutMs?: number;
  webhookEnabled?: boolean;
  apiToken?: string;
  apiKey?: string;
  apiSecret?: string;
  webhookSecret?: string;
  defaultSourceCurrency?: string | null;
  defaultPricingMode?: ProviderPricingMode;
}

export interface ProviderProductMapping {
  productId: string;
  productName: string;
  sectionId: string;
  providerId: string;
  externalProductId: string;
  mappingStatus: "mapped" | "unmapped";
}

export interface ProviderExternalPackage {
  name: string;
  amount: string;
  costPrice: number;
}

export interface ProviderExternalProduct {
  externalId: string;
  name: string;
  providerId?: string;
  providerName?: string;
  categoryLabel?: string;
  categoryId?: string;
  suggestedSectionId?: string;
  costPrice?: number;
  costPriceRaw?: string | null;
  costPriceEgp?: number | null;
  costPriceUsd?: number | null;
  minQuantityForCalc?: number | null;
  minQuantityTotalRaw?: string | null;
  minQuantityTotalDisplay?: string | null;
  minQuantityTotalEgp?: string | null;
  price?: number;
  currency?: string | null;
  pricingType?: ProviderPricingType;
  allowedQuantities?: number[];
  minQuantity?: number | null;
  maxQuantity?: number | null;
  available?: boolean;
  isMultiServer?: boolean;
  packages?: ProviderExternalPackage[];
}

export interface ProviderImportPricingPreview {
  externalProductId: string;
  name: string;
  providerName: string;
  storeRatePerUsd: string | null;
  pricingType: ProviderPricingType;
  providerCurrency: string;
  unitCostOriginalRaw: string;
  quantityUsed: number;
  totalCostOriginalRaw: string;
  totalCostDisplay: string | null;
  costRatePerUsd: string;
  unitCostEgp: string;
  totalCostEgp: string;
  profitMode: "MARKUP" | "MARGIN" | "FIXED_USD";
  profitPct: string;
  totalSellEgp: string;
  unitSellEgp: string;
  totalSellOriginalRaw: string;
  totalSellOriginalDisplay: string | null;
  profitOriginalRaw: string;
  profitOriginalDisplay: string | null;
  cbeSellEgp: string | null;
  differsFromCbeOverHalfPct: boolean;
  profitEgp: string;
  effectiveMarginPct: string;
  effectiveMarkupPct: string;
  warnings: string[];
}

export type ProviderProductAvailability = "available" | "unavailable" | "unknown";

export interface ProviderCategoryItem {
  id: string;
  externalCategoryId: string;
  name: string;
  productCount: number;
  isDefault: boolean;
  lastFetchedAt: string;
}

export interface CachedProviderProduct {
  id: string;
  externalId: string;
  name: string;
  categoryId: string;
  categoryLabel: string;
  costPrice: number;
  costPriceRaw?: string | null;
  price: number;
  currency: string | null;
  pricingType?: ProviderPricingType;
  quantityMode?: ProviderQuantityMode;
  pricingStatus?: ProviderPricingStatus;
  allowedQuantities?: number[];
  localDisplayPrices?: Record<string, string> | null;
  costPriceEgp?: number | null;
  costPriceUsd?: number | null;
  minQuantityForCalc?: number | null;
  minQuantityTotalRaw?: string | null;
  minQuantityTotalDisplay?: string | null;
  minQuantityTotalEgp?: string | null;
  secondaryPrices?: Record<string, number> | null;
  minQuantity?: number | null;
  maxQuantity?: number | null;
  availability: ProviderProductAvailability;
  available: boolean;
  params?: string[];
  lastFetchedAt: string;
  lastSyncedAt: string | null;
  addedToStore: boolean;
  mappingId: string | null;
  storeProductId: string | null;
  profitMarginPct: number | null;
  calculatedSellPrice: number | null;
  isAvailableForPurchase: boolean;
}

export interface CachedProviderCatalogResponse {
  providerId: string;
  providerName: string;
  lastCatalogFetchAt: string | null;
  lastSyncedAt: string | null;
  syncStatus: ProviderSyncStatus;
  syncError: string | null;
  autoSyncEnabled: boolean;
  lastSyncStats: ProviderSyncStats;
  categories: ProviderCategoryItem[];
  products: CachedProviderProduct[];
}

export interface ProductChangeHistoryItem {
  id: string;
  providerId: string;
  providerName: string;
  productId: string | null;
  providerProductId: string;
  productName: string;
  changeType: "price_change" | "availability_change";
  oldPrice: number | null;
  newPrice: number | null;
  profitMarginPct: number | null;
  oldSellPrice: number | null;
  newSellPrice: number | null;
  oldAvailability: string | null;
  newAvailability: string | null;
  changedAt: string;
}
