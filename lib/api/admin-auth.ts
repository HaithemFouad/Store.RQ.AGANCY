import {
  adminFetch,
  type AdminFetchOptions,
  notifyAdminLoggedIn,
  notifyAdminLoggedOut,
  parseApiErrorMessage,
} from "@/lib/api/admin-client";

export interface AuthenticatedAdminRole {
  id: string;
  code: string;
  nameAr: string;
  nameEn?: string;
  permissionIds: string[];
}

export interface AuthenticatedAdmin {
  id: string;
  name: string;
  email: string;
  status: "active" | "inactive" | "suspended";
  isTwoFactorEnabled: boolean;
  lastLoginAt: string | null;
  role: AuthenticatedAdminRole;
}

export class AdminApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AdminApiError";
    this.statusCode = statusCode;
  }
}

async function adminAuthRequest<T>(
  path: string,
  init: RequestInit = {},
  options: AdminFetchOptions = {}
): Promise<T> {
  const response = await adminFetch(path, init, options);

  if (!response.ok) {
    const message = await parseApiErrorMessage(response);
    throw new AdminApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export async function adminLoginApi(payload: {
  email: string;
  password: string;
  rememberMe: boolean;
}): Promise<{ admin: AuthenticatedAdmin }> {
  const res = await adminAuthRequest<{ admin: AuthenticatedAdmin }>(
    "/admin/auth/login",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    { skipAuthRefresh: true, skipAutoLogout: true }
  );
  notifyAdminLoggedIn();
  return res;
}

export async function adminMeApi(
  options?: AdminFetchOptions
): Promise<{ admin: AuthenticatedAdmin }> {
  return adminAuthRequest<{ admin: AuthenticatedAdmin }>(
    "/admin/auth/me",
    { method: "GET" },
    options
  );
}

export async function adminRefreshApi(): Promise<{
  admin: AuthenticatedAdmin;
}> {
  return adminAuthRequest<{ admin: AuthenticatedAdmin }>(
    "/admin/auth/refresh",
    { method: "POST" },
    { skipAuthRefresh: true, skipAutoLogout: true }
  );
}

export async function adminLogoutApi(): Promise<{ message: string }> {
  try {
    return await adminAuthRequest<{ message: string }>(
      "/admin/auth/logout",
      { method: "POST" },
      { skipAuthRefresh: true, skipAutoLogout: true }
    );
  } finally {
    notifyAdminLoggedOut();
  }
}

export async function adminLogoutAllApi(): Promise<{
  message: string;
  revokedCount: number;
}> {
  try {
    return await adminAuthRequest<{ message: string; revokedCount: number }>(
      "/admin/auth/logout-all",
      { method: "POST" },
      { skipAuthRefresh: true, skipAutoLogout: true }
    );
  } finally {
    notifyAdminLoggedOut();
  }
}
