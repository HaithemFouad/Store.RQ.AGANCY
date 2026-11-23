import { adminFetch, parseApiErrorMessage } from "@/lib/api/admin-client";

export interface AdminBanner {
  id: string;
  imageDesktopUrl: string;
  imageMobileUrl?: string;
  altText: string;
  linkUrl?: string;
  order: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export class AdminBannersApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AdminBannersApiError";
    this.statusCode = statusCode;
  }
}

async function adminBannersRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await adminFetch(path, init);

  if (!response.ok) {
    const message = await parseApiErrorMessage(response);
    throw new AdminBannersApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export async function fetchAdminBannersApi(): Promise<AdminBanner[]> {
  const res = await adminBannersRequest<{ banners: AdminBanner[] }>(
    "/admin/banners",
    { method: "GET" }
  );
  return res.banners ?? [];
}

export async function createAdminBannerApi(payload: {
  desktopImage: File;
  mobileImage?: File | null;
  altText?: string;
  linkUrl?: string;
  isActive: boolean;
}): Promise<AdminBanner> {
  const formData = new FormData();
  formData.append("desktopImage", payload.desktopImage);
  if (payload.mobileImage) {
    formData.append("mobileImage", payload.mobileImage);
  }
  if (payload.altText !== undefined) {
    formData.append("altText", payload.altText);
  }
  if (payload.linkUrl !== undefined) {
    formData.append("linkUrl", payload.linkUrl);
  }
  formData.append("isActive", String(payload.isActive));

  const res = await adminBannersRequest<{ banner: AdminBanner }>(
    "/admin/banners",
    {
      method: "POST",
      body: formData,
    }
  );
  return res.banner;
}

export async function updateAdminBannerApi(
  id: string,
  payload: {
    desktopImage?: File | null;
    mobileImage?: File | null;
    removeMobileImage?: boolean;
    altText?: string;
    linkUrl?: string;
    isActive?: boolean;
  }
): Promise<AdminBanner> {
  const formData = new FormData();
  if (payload.desktopImage) {
    formData.append("desktopImage", payload.desktopImage);
  }
  if (payload.mobileImage) {
    formData.append("mobileImage", payload.mobileImage);
  }
  if (payload.removeMobileImage) {
    formData.append("removeMobileImage", "true");
  }
  if (payload.altText !== undefined) {
    formData.append("altText", payload.altText);
  }
  if (payload.linkUrl !== undefined) {
    formData.append("linkUrl", payload.linkUrl);
  }
  if (payload.isActive !== undefined) {
    formData.append("isActive", String(payload.isActive));
  }

  const res = await adminBannersRequest<{ banner: AdminBanner }>(
    `/admin/banners/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: formData,
    }
  );
  return res.banner;
}

export async function toggleAdminBannerActiveApi(
  id: string,
  isActive: boolean
): Promise<AdminBanner> {
  const res = await adminBannersRequest<{ banner: AdminBanner }>(
    `/admin/banners/${encodeURIComponent(id)}/active`,
    {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
    }
  );
  return res.banner;
}

export async function reorderAdminBannersApi(
  orderedIds: string[]
): Promise<AdminBanner[]> {
  const res = await adminBannersRequest<{ banners: AdminBanner[] }>(
    "/admin/banners/reorder",
    {
      method: "PATCH",
      body: JSON.stringify({ orderedIds }),
    }
  );
  return res.banners ?? [];
}

export async function deleteAdminBannerApi(
  id: string
): Promise<{ deleted: boolean }> {
  return adminBannersRequest<{ deleted: boolean }>(
    `/admin/banners/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );
}
