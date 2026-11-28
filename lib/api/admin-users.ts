import { adminFetch, parseApiErrorMessage } from "@/lib/api/admin-client";
import type { AdminStatus, AdminUser } from "@/lib/data/administration";

export class AdminUsersApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AdminUsersApiError";
    this.statusCode = statusCode;
  }
}

async function adminUsersRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await adminFetch(path, init);
  if (!response.ok) {
    const message = await parseApiErrorMessage(response);
    throw new AdminUsersApiError(message, response.status);
  }
  return (await response.json()) as T;
}

export async function fetchAdminUsersApi(): Promise<AdminUser[]> {
  const res = await adminUsersRequest<{ users?: AdminUser[] }>("/admin/users", {
    method: "GET",
  });
  return res.users ?? [];
}

export async function createAdminUserApi(input: {
  name: string;
  email: string;
  password: string;
  roleId: string;
  status: AdminStatus;
  notes?: string;
}): Promise<AdminUser> {
  const res = await adminUsersRequest<{ user: AdminUser }>("/admin/users", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return res.user;
}

export async function updateAdminUserApi(
  id: string,
  input: {
    name?: string;
    email?: string;
    password?: string;
    roleId?: string;
    status?: AdminStatus;
    notes?: string;
  }
): Promise<AdminUser> {
  const res = await adminUsersRequest<{ user: AdminUser }>(
    `/admin/users/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    }
  );
  return res.user;
}

export async function updateAdminUserStatusApi(
  id: string,
  status: AdminStatus
): Promise<AdminUser> {
  const res = await adminUsersRequest<{ user: AdminUser }>(
    `/admin/users/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
  return res.user;
}

export async function deleteAdminUserApi(id: string): Promise<void> {
  await adminUsersRequest<{ deleted: boolean }>(
    `/admin/users/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );
}
