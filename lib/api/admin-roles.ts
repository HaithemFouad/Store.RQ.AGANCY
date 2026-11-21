import { adminFetch, parseApiErrorMessage } from "@/lib/api/admin-client";
import type { AdminRole, AdminStatus } from "@/lib/data/administration";

export class AdminRolesApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AdminRolesApiError";
    this.statusCode = statusCode;
  }
}

async function adminRolesRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await adminFetch(path, init);
  if (!response.ok) {
    const message = await parseApiErrorMessage(response);
    throw new AdminRolesApiError(message, response.status);
  }
  return (await response.json()) as T;
}

export async function fetchAdminRolesApi(): Promise<AdminRole[]> {
  const res = await adminRolesRequest<{ roles?: AdminRole[] }>("/admin/roles", {
    method: "GET",
  });
  return res.roles ?? [];
}

export async function createAdminRoleApi(input: {
  code?: string;
  nameAr: string;
  nameEn?: string;
  description: string;
  status: AdminStatus;
  permissionIds: string[];
}): Promise<AdminRole> {
  const res = await adminRolesRequest<{ role: AdminRole }>("/admin/roles", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return res.role;
}

export async function updateAdminRoleApi(
  id: string,
  input: {
    nameAr?: string;
    nameEn?: string;
    description?: string;
    status?: AdminStatus;
    permissionIds?: string[];
  }
): Promise<AdminRole> {
  const res = await adminRolesRequest<{ role: AdminRole }>(
    `/admin/roles/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    }
  );
  return res.role;
}

export async function updateAdminRoleStatusApi(
  id: string,
  status: AdminStatus
): Promise<AdminRole> {
  const res = await adminRolesRequest<{ role: AdminRole }>(
    `/admin/roles/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
  return res.role;
}

export async function deleteAdminRoleApi(id: string): Promise<void> {
  await adminRolesRequest<{ deleted: boolean }>(
    `/admin/roles/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );
}
