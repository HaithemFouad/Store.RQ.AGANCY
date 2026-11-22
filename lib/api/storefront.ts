const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/, "");

export function resolveStoreAssetUrl(path?: string | null): string {
  if (!path) return "";
  if (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("data:") ||
    path.startsWith("/")
  ) {
    if (path.startsWith("/uploads/")) {
      return `${API_ORIGIN}${path}`;
    }
    return path;
  }
  return "";
}

export interface PublicStoreSection {
  id: string;
  name: string;
  description: string;
  icon: string;
  order: number;
  isActive: boolean;
  isArchived: boolean;
  badgeText?: string;
  popularityPct: number;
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
  isAvailableForPurchase: boolean;
  fields: Record<string, unknown>[];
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
