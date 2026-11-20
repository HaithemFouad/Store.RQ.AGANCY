import type { StoreSection, StoreSectionInput } from "@/lib/types/admin-store";

export class AdminCategoriesApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AdminCategoriesApiError";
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

async function adminCategoriesRequest<T>(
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
    throw new AdminCategoriesApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export async function fetchAdminCategoriesApi(): Promise<StoreSection[]> {
  try {
    const res = await adminCategoriesRequest<{ sections: StoreSection[] }>(
      "/admin/store/sections",
      { method: "GET" }
    );
    return res.sections ?? [];
  } catch (err) {
    // Sections/Categories endpoint is not yet implemented in Phase 1; return clean empty state.
    if (err instanceof AdminCategoriesApiError && err.statusCode === 404) {
      return [];
    }
    throw err;
  }
}

export async function createAdminCategoryApi(
  input: StoreSectionInput
): Promise<StoreSection> {
  const res = await adminCategoriesRequest<{ section: StoreSection }>(
    "/admin/store/sections",
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
  return res.section;
}

export async function updateAdminCategoryApi(
  id: string,
  input: Partial<StoreSectionInput> & { isArchived?: boolean }
): Promise<StoreSection> {
  const res = await adminCategoriesRequest<{ section: StoreSection }>(
    `/admin/store/sections/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    }
  );
  return res.section;
}

export async function deleteOrArchiveAdminCategoryApi(
  id: string
): Promise<{ archived: boolean }> {
  return adminCategoriesRequest<{ archived: boolean }>(
    `/admin/store/sections/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );
}

export async function reorderAdminCategoriesApi(
  orderedIds: string[]
): Promise<StoreSection[]> {
  const res = await adminCategoriesRequest<{ sections: StoreSection[] }>(
    "/admin/store/sections/reorder",
    {
      method: "POST",
      body: JSON.stringify({ orderedIds }),
    }
  );
  return res.sections ?? [];
}
