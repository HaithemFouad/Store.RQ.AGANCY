const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/, "");

export function resolveStoreAssetUrl(
  path?: string | null
): string | undefined {
  if (!path) return undefined;
  const trimmed = path.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("blob:") || trimmed.startsWith("data:")) {
    return undefined;
  }
  if (trimmed.startsWith("/uploads/")) {
    return `${API_ORIGIN}${trimmed}`;
  }
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  return undefined;
}

export const DEFAULT_SECTION_ICON = "category";
export const DEFAULT_PRODUCT_ICON = "inventory_2";

export function resolveMaterialIconName(
  value?: string | null,
  fallback = DEFAULT_SECTION_ICON
): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  if (/^[a-f0-9]{24}$/i.test(trimmed)) return fallback;
  if (/^[a-z][a-z0-9_]{1,40}$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export interface PublicStoreSection {
  id: string;
  name: string;
  nameEn?: string;
  slug?: string;
  previousSlugs?: string[];
  description: string;
  icon: string;
  order: number;
  isActive: boolean;
  isVisible?: boolean;
  isArchived: boolean;
  badgeText?: string;
  popularityPct: number;
  productsCount: number;
  activeProductsCount: number;
}

export interface PublicResolvedSectionResponse {
  section: PublicStoreSection;
  canonicalSlug: string | null;
  isCanonical: boolean;
  matchedBy: "slug" | "previousSlug" | "objectId";
}

export function getStoreSectionHref(section: {
  id: string;
  slug?: string | null;
}): string {
  const cleanSlug = section.slug?.trim();
  return `/store/${cleanSlug || section.id}`;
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
  kind:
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
  openingType: "packages_page" | "direct_modal" | "server_first" | "custom";
  pricingType: "single" | "packages";
  fulfillment: "auto" | "manual" | "api";
  sellPrice: number;
  currency: string;
  monthlySalesCount: number;
  availability: "available" | "unavailable" | "unknown";
  isActive?: boolean;
  isVisible?: boolean;
  isAvailableForPurchase: boolean;
  isPurchasable?: boolean;
  fields: PublicStoreProductField[];
  singlePrice?: { sellPrice: number };
  packages?: PublicStoreProductPackage[];
  servers?: PublicStoreProductServer[];
  createdAt?: string;
}

export interface PublicProductsPageResponse {
  items: PublicStoreProduct[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface PublicProductSearchResponse {
  items: PublicStoreProduct[];
}

export interface PublicStoreBanner {
  id: string;
  imageDesktopUrl: string;
  imageMobileUrl?: string;
  altText: string;
  linkUrl?: string;
  order: number;
}

export async function fetchPublicStoreBannersApi(
  signal?: AbortSignal
): Promise<PublicStoreBanner[]> {
  const response = await fetch(`${API_BASE_URL}/store/banners`, {
    method: "GET",
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    throw new Error("تعذر تحميل بانرات المتجر في الوقت الحالي.");
  }

  const data = (await response.json()) as { banners?: PublicStoreBanner[] };
  return Array.isArray(data.banners) ? data.banners : [];
}

export async function fetchPublicStoreSectionsApi(
  signal?: AbortSignal
): Promise<PublicStoreSection[]> {
  const response = await fetch(`${API_BASE_URL}/store/sections`, {
    method: "GET",
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    throw new Error("تعذر تحميل أقسام المتجر في الوقت الحالي.");
  }

  const data = (await response.json()) as { sections?: PublicStoreSection[] };
  return Array.isArray(data.sections) ? data.sections : [];
}

export async function fetchPublicStoreSectionBySlugOrIdApi(
  slugOrId: string,
  signal?: AbortSignal
): Promise<PublicResolvedSectionResponse | null> {
  const trimmed = slugOrId.trim();
  if (!trimmed) return null;

  const response = await fetch(
    `${API_BASE_URL}/store/sections/${encodeURIComponent(trimmed)}`,
    {
      method: "GET",
      cache: "no-store",
      signal,
    }
  );

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error("تعذر تحميل بيانات القسم في الوقت الحالي.");
  }

  return (await response.json()) as PublicResolvedSectionResponse;
}

export async function fetchPublicProductsApi(params: {
  cursor?: string | null;
  limit?: number;
  sectionId?: string;
  signal?: AbortSignal;
}): Promise<PublicProductsPageResponse> {
  const searchParams = new URLSearchParams();
  if (params.cursor) searchParams.set("cursor", params.cursor);
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.sectionId) searchParams.set("sectionId", params.sectionId);

  const query = searchParams.toString();
  const response = await fetch(
    `${API_BASE_URL}/store/products${query ? `?${query}` : ""}`,
    {
      method: "GET",
      cache: "no-store",
      signal: params.signal,
    }
  );

  if (!response.ok) {
    throw new Error("تعذر تحميل المنتجات في الوقت الحالي.");
  }

  const data = (await response.json()) as PublicProductsPageResponse;
  return {
    items: Array.isArray(data.items) ? data.items : [],
    nextCursor: data.nextCursor ?? null,
    hasMore: Boolean(data.hasMore),
  };
}

export async function searchPublicProductsApi(params: {
  q: string;
  sectionId?: string;
  limit?: number;
  signal?: AbortSignal;
}): Promise<PublicProductSearchResponse> {
  const trimmed = params.q.trim();
  if (trimmed.length < 2) {
    return { items: [] };
  }

  const searchParams = new URLSearchParams();
  searchParams.set("q", trimmed);
  if (params.sectionId) searchParams.set("sectionId", params.sectionId);
  if (params.limit) searchParams.set("limit", String(params.limit));

  const response = await fetch(
    `${API_BASE_URL}/store/products/search?${searchParams.toString()}`,
    {
      method: "GET",
      cache: "no-store",
      signal: params.signal,
    }
  );

  if (!response.ok) {
    throw new Error("تعذر البحث عن المنتجات في الوقت الحالي.");
  }

  const data = (await response.json()) as PublicProductSearchResponse;
  return {
    items: Array.isArray(data.items) ? data.items : [],
  };
}

export interface PublicStoreCurrencyInfo {
  code: string;
  nameAr: string;
  symbol: string;
  decimals: number;
  ratePerUsd: string | null;
}

export interface PublicDisplayCurrencyItem {
  code: string;
  nameAr: string;
  symbol: string;
  decimals: number;
  ratePerUsd: string;
}

export interface PublicStoreCurrenciesResponse {
  storeCurrency: PublicStoreCurrencyInfo;
  currencies: PublicDisplayCurrencyItem[];
}

export interface CustomerCurrencyPreferenceResponse {
  baseCurrency: string;
  secondaryCurrency: string | null;
  secondaryCurrencyDetails: PublicDisplayCurrencyItem | null;
}

function getClientCsrfToken(): string | undefined {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie.match(
    /(?:^|;\s*)(?:rq_customer_csrf|rq_admin_csrf)=([^;]+)/
  );
  return match ? decodeURIComponent(match[1]) : undefined;
}

export async function fetchPublicStoreCurrenciesApi(
  signal?: AbortSignal
): Promise<PublicStoreCurrenciesResponse> {
  const response = await fetch(`${API_BASE_URL}/store/currencies`, {
    method: "GET",
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    throw new Error("تعذر تحميل أسعار العملات في الوقت الحالي.");
  }

  const data = (await response.json()) as PublicStoreCurrenciesResponse;
  return {
    storeCurrency: data.storeCurrency ?? {
      code: "EGP",
      nameAr: "جنيه مصري",
      symbol: "ج.م",
      decimals: 2,
      ratePerUsd: null,
    },
    currencies: Array.isArray(data.currencies) ? data.currencies : [],
  };
}

export async function fetchCustomerCurrencyPreferenceApi(
  signal?: AbortSignal
): Promise<CustomerCurrencyPreferenceResponse | null> {
  const response = await fetch(`${API_BASE_URL}/auth/preferences`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    signal,
  });

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new Error("تعذر جلب تفضيلات العملة الإضافية.");
  }

  return (await response.json()) as CustomerCurrencyPreferenceResponse;
}

export async function updateCustomerCurrencyPreferenceApi(
  secondaryCurrency: string | null
): Promise<CustomerCurrencyPreferenceResponse> {
  const csrfToken = getClientCsrfToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (csrfToken) {
    headers["x-csrf-token"] = csrfToken;
  }

  const response = await fetch(`${API_BASE_URL}/auth/preferences`, {
    method: "PATCH",
    credentials: "include",
    cache: "no-store",
    headers,
    body: JSON.stringify({ secondaryCurrency }),
  });

  const payload = await response.json().catch(() => ({}));

  if (response.status === 401) {
    throw new Error("يرجى تسجيل الدخول لتغيير العملة الإضافية.");
  }

  if (response.status === 429) {
    throw new Error(
      "تم تجاوز الحد المسموح لتغيير العملة؛ يرجى الانتظار قليلاً ثم المحاولة مرة أخرى."
    );
  }

  if (!response.ok) {
    const rawMsg = (payload as { message?: string | string[] })?.message;
    const message = Array.isArray(rawMsg)
      ? rawMsg[0]
      : typeof rawMsg === "string"
        ? rawMsg
        : "تعذر تحديث العملة الإضافية؛ قد تكون العملة غير متاحة حالياً.";
    throw new Error(message);
  }

  return payload as CustomerCurrencyPreferenceResponse;
}

