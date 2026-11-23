import { adminFetch, parseApiErrorMessage } from "@/lib/api/admin-client";
import type {
  StoreProduct,
  StoreProductInput,
  StoreSection,
} from "@/lib/types/admin-store";

export interface AdminProductsListResponse {
  sections: StoreSection[];
  products: StoreProduct[];
}

export class AdminProductsApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AdminProductsApiError";
    this.statusCode = statusCode;
  }
}

async function adminProductsRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await adminFetch(path, init);

  if (!response.ok) {
    const message = await parseApiErrorMessage(response);
    throw new AdminProductsApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export async function fetchAdminProductsApi(): Promise<AdminProductsListResponse> {
  try {
    const [sectionsRes, productsRes] = await Promise.all([
      adminProductsRequest<{ sections: StoreSection[] }>(
        "/admin/store/sections",
        { method: "GET" }
      ),
      adminProductsRequest<{ products: StoreProduct[] }>("/admin/products", {
        method: "GET",
      }),
    ]);

    return {
      sections: sectionsRes.sections ?? [],
      products: productsRes.products ?? [],
    };
  } catch (err) {
    // Store/Products endpoints are not yet implemented in Phase 1; return clean empty state.
    if (err instanceof AdminProductsApiError && err.statusCode === 404) {
      return {
        sections: [],
        products: [],
      };
    }
    throw err;
  }
}

export async function toggleAdminProductStatusApi(
  productId: string,
  isActive: boolean,
  isVisible?: boolean
): Promise<StoreProduct> {
  const res = await adminProductsRequest<{ product: StoreProduct }>(
    `/admin/products/${encodeURIComponent(productId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({
        isActive,
        ...(isVisible !== undefined ? { isVisible } : {}),
      }),
    }
  );
  return res.product;
}

export async function bulkUpdateAdminProductsApi(
  productIds: string[],
  action: "activate" | "deactivate" | "show" | "hide"
): Promise<{ updatedCount: number }> {
  return adminProductsRequest<{ updatedCount: number }>(
    "/admin/products/bulk-status",
    {
      method: "POST",
      body: JSON.stringify({ productIds, action }),
    }
  );
}

export async function deleteOrArchiveAdminProductApi(
  productId: string
): Promise<{ archived: boolean }> {
  return adminProductsRequest<{ archived: boolean }>(
    `/admin/products/${encodeURIComponent(productId)}`,
    {
      method: "DELETE",
    }
  );
}

export async function fetchAdminSectionProductsApi(
  sectionId: string
): Promise<StoreProduct[]> {
  const res = await adminProductsRequest<{ products: StoreProduct[] }>(
    `/admin/products?sectionId=${encodeURIComponent(sectionId)}`,
    { method: "GET" }
  );
  return res.products ?? [];
}

export async function fetchAdminProductByIdApi(
  productId: string
): Promise<StoreProduct | null> {
  try {
    const res = await adminProductsRequest<{ product: StoreProduct }>(
      `/admin/products/${encodeURIComponent(productId)}`,
      { method: "GET" }
    );
    return res.product ?? null;
  } catch (err) {
    if (err instanceof AdminProductsApiError && err.statusCode === 404) {
      return null;
    }
    throw err;
  }
}

export async function createAdminProductApi(
  sectionId: string,
  input: StoreProductInput
): Promise<StoreProduct> {
  const res = await adminProductsRequest<{ product: StoreProduct }>(
    "/admin/products",
    {
      method: "POST",
      body: JSON.stringify({
        sectionId,
        ...input,
      }),
    }
  );
  return res.product;
}

export async function updateAdminProductApi(
  productId: string,
  input: Partial<StoreProductInput> & { sectionId?: string }
): Promise<StoreProduct> {
  const res = await adminProductsRequest<{ product: StoreProduct }>(
    `/admin/products/${encodeURIComponent(productId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    }
  );
  return res.product;
}

export interface UploadStoreImageResponse {
  thumbUrl: string;
  fullUrl: string;
}

export async function uploadAdminStoreImageApi(
  kind: "product" | "section",
  file: File
): Promise<UploadStoreImageResponse> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("kind", kind);

  const response = await adminFetch(
    `/admin/store/images?kind=${encodeURIComponent(kind)}`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (!response.ok) {
    const message = await parseApiErrorMessage(response);
    throw new AdminProductsApiError(message, response.status);
  }

  return (await response.json()) as UploadStoreImageResponse;
}
