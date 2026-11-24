import { adminFetch, parseApiErrorMessage } from "@/lib/api/admin-client";

export interface SelectableIsoCurrencyItem {
  code: string;
  nameAr: string;
  nameEn: string;
  symbol: string;
  defaultDecimals: number;
  countryNameAr: string;
  lockedRatePerUsd?: string;
}

export interface AdminStoreBaseCurrencySettings {
  code: string;
  nameAr: string;
  nameEn: string;
  symbol: string;
  countryNameAr: string;
  decimals: number;
  ratePerUsd: string | null;
  isConfigured: boolean;
  updatedAt?: string;
  updatedBy?: string | null;
}

export interface AdminStoreCurrencyItem {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  symbol: string;
  countryNameAr: string;
  decimals: number;
  ratePerUsd: string;
  isLockedRate: boolean;
  isActive: boolean;
  order: number;
  selectedCustomersCount: number;
  preview100StoreCurrency: string | null;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCurrencyRateHistoryItem {
  id: string;
  code: string;
  action: "create" | "update_rate" | "toggle_active" | "update_store_rate";
  oldRatePerUsd: string | null;
  newRatePerUsd: string;
  isActive: boolean | null;
  adminId: string | null;
  adminEmail: string | null;
  createdAt: string;
}

export interface AdminCurrenciesListResponse {
  storeCurrency: AdminStoreBaseCurrencySettings;
  catalogue: SelectableIsoCurrencyItem[];
  currencies: AdminStoreCurrencyItem[];
  history: AdminCurrencyRateHistoryItem[];
}

export class AdminCurrenciesApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AdminCurrenciesApiError";
    this.statusCode = statusCode;
  }
}

async function adminCurrenciesRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await adminFetch(path, init);

  if (!response.ok) {
    const message = await parseApiErrorMessage(response);
    throw new AdminCurrenciesApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export interface CbeUsdEgpReferenceResponse {
  rate: string | null;
  rateType: string;
  rateDate: string | null;
  source: string;
  fetchedAt: string | null;
  stale: boolean;
  previousRate: string | null;
  status: "ok" | "stale" | "failed" | "not_configured";
  reason: string | null;
}

export async function fetchUsdEgpReferenceRateApi(): Promise<CbeUsdEgpReferenceResponse> {
  return adminCurrenciesRequest<CbeUsdEgpReferenceResponse>(
    "/admin/currencies/usd-egp-reference",
    { method: "GET" }
  );
}

export async function refreshUsdEgpReferenceRateApi(): Promise<CbeUsdEgpReferenceResponse> {
  return adminCurrenciesRequest<CbeUsdEgpReferenceResponse>(
    "/admin/currencies/usd-egp-reference/refresh",
    { method: "POST" }
  );
}

export async function setManualUsdEgpReferenceRateApi(input: {
  rate: string;
  rateDate: string;
  rateType?: string;
}): Promise<CbeUsdEgpReferenceResponse> {
  return adminCurrenciesRequest<CbeUsdEgpReferenceResponse>(
    "/admin/currencies/usd-egp-reference/manual",
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
}

export async function fetchAdminCurrenciesApi(): Promise<AdminCurrenciesListResponse> {
  return adminCurrenciesRequest<AdminCurrenciesListResponse>(
    "/admin/currencies",
    { method: "GET" }
  );
}

export async function updateAdminStoreCurrencyRateApi(input: {
  ratePerUsd: string;
  decimals?: number;
  confirmLargeChange?: boolean;
}): Promise<{ storeCurrency: AdminStoreBaseCurrencySettings }> {
  return adminCurrenciesRequest<{
    storeCurrency: AdminStoreBaseCurrencySettings;
  }>("/admin/currencies/store-rate", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function createAdminCurrencyApi(input: {
  code: string;
  nameAr?: string;
  nameEn?: string;
  symbol?: string;
  countryNameAr?: string;
  ratePerUsd?: string;
  decimals?: number;
  isActive?: boolean;
}): Promise<{ currency: AdminStoreCurrencyItem }> {
  return adminCurrenciesRequest<{ currency: AdminStoreCurrencyItem }>(
    "/admin/currencies",
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
}

export async function updateAdminCurrencyApi(
  code: string,
  input: {
    ratePerUsd?: string;
    decimals?: number;
    confirmLargeChange?: boolean;
  }
): Promise<{ currency: AdminStoreCurrencyItem }> {
  return adminCurrenciesRequest<{ currency: AdminStoreCurrencyItem }>(
    `/admin/currencies/${encodeURIComponent(code)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    }
  );
}

export async function toggleAdminCurrencyActiveApi(
  code: string,
  isActive: boolean
): Promise<{ currency: AdminStoreCurrencyItem }> {
  return adminCurrenciesRequest<{ currency: AdminStoreCurrencyItem }>(
    `/admin/currencies/${encodeURIComponent(code)}/active`,
    {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
    }
  );
}

export async function reorderAdminCurrenciesApi(
  orderedCodes: string[]
): Promise<{ currencies: AdminStoreCurrencyItem[] }> {
  return adminCurrenciesRequest<{ currencies: AdminStoreCurrencyItem[] }>(
    "/admin/currencies/reorder",
    {
      method: "PATCH",
      body: JSON.stringify({ orderedCodes }),
    }
  );
}
