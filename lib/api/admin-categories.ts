import { adminFetch, parseApiErrorMessage } from "@/lib/api/admin-client";
import type { StoreSection, StoreSectionInput } from "@/lib/types/admin-store";

export class AdminCategoriesApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AdminCategoriesApiError";
    this.statusCode = statusCode;
  }
}

async function adminCategoriesRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await adminFetch(path, init);

  if (!response.ok) {
    const message = await parseApiErrorMessage(response);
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

export async function fetchAdminCategoryByIdApi(
  id: string
): Promise<StoreSection | null> {
  try {
    const res = await adminCategoriesRequest<{ section: StoreSection }>(
      `/admin/store/sections/${encodeURIComponent(id)}`,
      { method: "GET" }
    );
    return res.section ?? null;
  } catch (err) {
    if (err instanceof AdminCategoriesApiError && err.statusCode === 404) {
      return null;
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
