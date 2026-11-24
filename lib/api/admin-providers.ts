import { adminFetch, parseApiErrorMessage } from "@/lib/api/admin-client";
import type {
  CachedProviderCatalogResponse,
  ProductChangeHistoryItem,
  ProviderAdapterDescriptor,
  ProviderExternalProduct,
  ProviderImportPricingPreview,
  ProviderIntegrationType,
  ProviderProductMapping,
  ProviderStatus,
  ServiceProvider,
  ServiceProviderInput,
} from "@/lib/types/admin-provider";

export const PROVIDER_STATUS_LABELS: Record<ProviderStatus, string> = {
  active: "نشط ومتصل",
  configuration_required: "يتطلب إعداد",
  inactive: "معطل",
  error: "خطأ في الاتصال",
};

export const PROVIDER_TYPE_LABELS: Record<ProviderIntegrationType, string> = {
  api: "تكامل API تلقائي",
  manual: "تنفيذ يدوي",
};

export class AdminProvidersApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AdminProvidersApiError";
    this.statusCode = statusCode;
  }
}

async function adminProvidersRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await adminFetch(path, init);

  if (!response.ok) {
    const message = await parseApiErrorMessage(response);
    throw new AdminProvidersApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export async function fetchAdminProvidersApi(): Promise<ServiceProvider[]> {
  const res = await adminProvidersRequest<{ providers: ServiceProvider[] }>(
    "/admin/providers",
    { method: "GET" }
  );
  return res.providers ?? [];
}

export async function fetchRegisteredAdaptersApi(): Promise<
  ProviderAdapterDescriptor[]
> {
  const res = await adminProvidersRequest<{
    adapters: ProviderAdapterDescriptor[];
  }>("/admin/providers/adapters", { method: "GET" });
  return res.adapters ?? [];
}

export async function createAdminProviderApi(
  input: ServiceProviderInput
): Promise<ServiceProvider> {
  const res = await adminProvidersRequest<{ provider: ServiceProvider }>(
    "/admin/providers",
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
  return res.provider;
}

export async function updateAdminProviderApi(
  id: string,
  input: Partial<ServiceProviderInput>
): Promise<ServiceProvider> {
  const res = await adminProvidersRequest<{ provider: ServiceProvider }>(
    `/admin/providers/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    }
  );
  return res.provider;
}

export async function updateAdminProviderCredentialsApi(
  id: string,
  credentials: {
    apiToken?: string;
    apiKey?: string;
    apiSecret?: string;
    webhookSecret?: string;
  }
): Promise<{
  tokenConfigured: boolean;
  maskedToken: string | null;
  hasApiKey: boolean;
  hasApiSecret: boolean;
  hasWebhookSecret: boolean;
}> {
  const res = await adminProvidersRequest<{
    credentials: {
      tokenConfigured: boolean;
      maskedToken: string | null;
      hasApiKey: boolean;
      hasApiSecret: boolean;
      hasWebhookSecret: boolean;
    };
  }>(`/admin/providers/${encodeURIComponent(id)}/credentials`, {
    method: "PUT",
    body: JSON.stringify(credentials),
  });
  return res.credentials;
}

export async function checkAdminProviderConnectionApi(id: string): Promise<{
  ok: boolean;
  message: string;
  balance?: string;
  currency?: string;
}> {
  return adminProvidersRequest<{
    ok: boolean;
    message: string;
    balance?: string;
    currency?: string;
  }>(`/admin/providers/${encodeURIComponent(id)}/check-connection`, {
    method: "POST",
  });
}

export async function fetchAdminProviderBalanceApi(id: string): Promise<{
  balance: string;
  currency?: string;
}> {
  return adminProvidersRequest<{ balance: string; currency?: string }>(
    `/admin/providers/${encodeURIComponent(id)}/balance`,
    { method: "GET" }
  );
}

export async function fetchAdminProviderCatalogApi(
  id: string,
  categoryId?: string
): Promise<ProviderExternalProduct[]> {
  const path = categoryId
    ? `/admin/providers/${encodeURIComponent(id)}/catalog/${encodeURIComponent(categoryId)}`
    : `/admin/providers/${encodeURIComponent(id)}/catalog`;
  const res = await adminProvidersRequest<{
    products: ProviderExternalProduct[];
  }>(path, { method: "GET" });
  return res.products ?? [];
}

export async function deleteAdminProviderApi(
  id: string
): Promise<{ deleted: boolean }> {
  return adminProvidersRequest<{ deleted: boolean }>(
    `/admin/providers/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
}

export async function fetchAdminProviderMappingsApi(
  providerId: string
): Promise<ProviderProductMapping[]> {
  const res = await adminProvidersRequest<{
    mappings: ProviderProductMapping[];
  }>(`/admin/providers/${encodeURIComponent(providerId)}/mappings`, {
    method: "GET",
  });
  return res.mappings ?? [];
}

export async function upsertAdminProviderMappingApi(
  providerId: string,
  input: {
    productId: string;
    productName?: string;
    sectionId?: string;
    externalProductId?: string;
  }
): Promise<ProviderProductMapping> {
  const res = await adminProvidersRequest<{
    mapping: ProviderProductMapping;
  }>(`/admin/providers/${encodeURIComponent(providerId)}/mappings`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
  return res.mapping;
}

export async function fetchAllProviderCatalogApi(
  providerId: string
): Promise<CachedProviderCatalogResponse> {
  return adminProvidersRequest<CachedProviderCatalogResponse>(
    `/admin/providers/${encodeURIComponent(providerId)}/catalog/fetch`,
    { method: "POST" }
  );
}

export async function getCachedProviderCatalogApi(
  providerId: string
): Promise<CachedProviderCatalogResponse> {
  return adminProvidersRequest<CachedProviderCatalogResponse>(
    `/admin/providers/${encodeURIComponent(providerId)}/catalog/cached`,
    { method: "GET" }
  );
}

export async function addProviderProductToStoreApi(
  providerId: string,
  input: {
    externalProductId: string;
    profitMarginPct: number;
    name?: string;
    sectionId?: string;
    description?: string;
  }
) {
  return adminProvidersRequest<{
    storeProduct: {
      id: string;
      name: string;
      costPrice: number;
      profitMarginPct: number;
      sellPrice: number;
      availability: string;
      isAvailableForPurchase: boolean;
    };
    mappingId: string;
  }>(`/admin/providers/${encodeURIComponent(providerId)}/catalog/add-to-store`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateMappingProfitMarginApi(
  mappingId: string,
  profitMarginPct: number
): Promise<{
  mappingId: string;
  productId: string;
  providerCost: number;
  profitMarginPct: number;
  calculatedSellPrice: number;
}> {
  return adminProvidersRequest(
    `/admin/providers/mappings/${encodeURIComponent(mappingId)}/margin`,
    {
      method: "PATCH",
      body: JSON.stringify({ profitMarginPct }),
    }
  );
}

export async function syncProviderCatalogApi(providerId: string): Promise<{
  providerId: string;
  lastSyncedAt: string;
  syncStatus: "success" | "failed";
  stats?: {
    reviewedCount: number;
    priceChangedCount: number;
    becameUnavailableCount: number;
    becameAvailableCount: number;
  };
}> {
  return adminProvidersRequest(
    `/admin/providers/${encodeURIComponent(providerId)}/sync`,
    { method: "POST" }
  );
}

export async function updateProviderSyncSettingsApi(
  providerId: string,
  autoSyncEnabled: boolean
): Promise<{ providerId: string; autoSyncEnabled: boolean }> {
  return adminProvidersRequest(
    `/admin/providers/${encodeURIComponent(providerId)}/sync-settings`,
    {
      method: "PATCH",
      body: JSON.stringify({ autoSyncEnabled }),
    }
  );
}

export async function fetchProviderChangeHistoryApi(
  providerId?: string,
  changeType?: "price_change" | "availability_change"
): Promise<ProductChangeHistoryItem[]> {
  const params = new URLSearchParams();
  if (providerId) params.set("providerId", providerId);
  if (changeType) params.set("changeType", changeType);
  const qs = params.toString() ? `?${params.toString()}` : "";
  const res = await adminProvidersRequest<{
    history: ProductChangeHistoryItem[];
  }>(`/admin/providers/change-history${qs}`, { method: "GET" });
  return res.history ?? [];
}

export async function previewProviderProductImportApi(
  providerId: string,
  input: {
    externalProductId: string;
    costRatePerUsd?: string;
    profitMode?: "MARKUP" | "MARGIN" | "FIXED_USD";
    profitPct?: number;
    minProfitEgp?: string;
    quantity?: number;
  }
): Promise<ProviderImportPricingPreview> {
  return adminProvidersRequest<ProviderImportPricingPreview>(
    `/admin/providers/${encodeURIComponent(providerId)}/preview-import`,
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
}

export interface ProviderWebhookConfig {
  providerId: string;
  slug: string;
  webhookEnabled: boolean;
  maskedSecret: string;
  webhookUrl: string;
  secretRevealed: boolean;
}

export interface ProviderWebhookEventItem {
  id: string;
  method: string;
  path: string;
  query: Record<string, unknown>;
  headers: Record<string, unknown>;
  rawBody: string;
  contentType: string;
  sourceIp: string;
  detectedKeys: string[];
  detectedOrderIds: string[];
  detectedOrderUuids: string[];
  processingResult: string;
  createdAt: string;
}

export interface ProviderCompatibilityResult {
  ok: boolean;
  suggestion: string;
  checks: Array<{
    key: "profile" | "products" | "check";
    label: string;
    ok: boolean;
    message: string;
    details?: Record<string, unknown>;
  }>;
}

export async function getProviderWebhookConfigApi(
  providerId: string,
  reveal = false
): Promise<ProviderWebhookConfig> {
  return adminProvidersRequest<ProviderWebhookConfig>(
    `/admin/providers/${encodeURIComponent(providerId)}/webhook-config${
      reveal ? "?reveal=1" : ""
    }`,
    { method: "GET" }
  );
}

export async function regenerateProviderWebhookSecretApi(
  providerId: string
): Promise<{ ok: boolean; maskedSecret: string }> {
  return adminProvidersRequest<{ ok: boolean; maskedSecret: string }>(
    `/admin/providers/${encodeURIComponent(providerId)}/webhook/regenerate-secret`,
    { method: "POST" }
  );
}

export async function sendTestWebhookApi(
  providerId: string
): Promise<{ ok: boolean; status: number; detail?: string }> {
  return adminProvidersRequest<{ ok: boolean; status: number; detail?: string }>(
    `/admin/providers/${encodeURIComponent(providerId)}/webhook/test`,
    { method: "POST" }
  );
}

export async function listProviderWebhookEventsApi(
  providerId: string
): Promise<ProviderWebhookEventItem[]> {
  const res = await adminProvidersRequest<{
    events: ProviderWebhookEventItem[];
  }>(`/admin/providers/${encodeURIComponent(providerId)}/webhook-events`, {
    method: "GET",
  });
  return res.events ?? [];
}

export async function runProviderCompatibilityTestApi(
  providerId: string
): Promise<ProviderCompatibilityResult> {
  return adminProvidersRequest<ProviderCompatibilityResult>(
    `/admin/providers/${encodeURIComponent(providerId)}/compatibility-test`,
    { method: "POST" }
  );
}

export async function syncAdminOrderNowApi(orderId: string): Promise<{
  ok: boolean;
  status: string | null;
  providerStatus: string | null;
  lastSyncAt: string | null;
}> {
  return adminProvidersRequest(`/admin/orders/${encodeURIComponent(orderId)}/sync-now`, {
    method: "POST",
  });
}
