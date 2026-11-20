import type { StoreProduct, StoreSection } from "@/lib/types/admin-store";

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

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const parts = document.cookie.split(";").map((part) => part.trim());
  for (const part of parts) {
    if (part.startsWith(`${name}=`)) {
      return decodeURIComponent(part.slice(name.length + 1));
    }
  }
  return null;
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      message?: string | string[];
    };
    if (Array.isArray(body.message) && body.message.length > 0) {
      return body.message[0];
    }
    if (typeof body.message === "string" && body.message.trim()) {
      return body.message;
    }
  } catch {
    // ignore JSON parse errors
  }
  return "تعذر إتمام الطلب. يرجى المحاولة مرة أخرى.";
}

async function adminProductsRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const method = (init.method || "GET").toUpperCase();
  const headers = new Headers(init.headers);

  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }

  if (method !== "GET" && method !== "HEAD") {
    const csrfToken = readCookie("rq_admin_csrf");
    if (csrfToken) {
      headers.set("X-CSRF-Token", csrfToken);
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    method,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    const message = await parseErrorMessage(response);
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
  isActive: boolean
): Promise<StoreProduct> {
  const res = await adminProductsRequest<{ product: StoreProduct }>(
    `/admin/products/${encodeURIComponent(productId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
    }
  );
  return res.product;
}

export async function bulkUpdateAdminProductsApi(
  productIds: string[],
  action: "activate" | "deactivate"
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
