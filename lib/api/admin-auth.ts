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

async function adminAuthRequest<T>(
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
    throw new AdminApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export async function adminLoginApi(payload: {
  email: string;
  password: string;
  rememberMe: boolean;
}): Promise<{ admin: AuthenticatedAdmin }> {
  return adminAuthRequest<{ admin: AuthenticatedAdmin }>("/admin/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function adminMeApi(): Promise<{ admin: AuthenticatedAdmin }> {
  return adminAuthRequest<{ admin: AuthenticatedAdmin }>("/admin/auth/me", {
    method: "GET",
  });
}

export async function adminRefreshApi(): Promise<{
  admin: AuthenticatedAdmin;
}> {
  return adminAuthRequest<{ admin: AuthenticatedAdmin }>(
    "/admin/auth/refresh",
    {
      method: "POST",
    }
  );
}

export async function adminLogoutApi(): Promise<{ message: string }> {
  return adminAuthRequest<{ message: string }>("/admin/auth/logout", {
    method: "POST",
  });
}

export async function adminLogoutAllApi(): Promise<{
  message: string;
  revokedCount: number;
}> {
  return adminAuthRequest<{ message: string; revokedCount: number }>(
    "/admin/auth/logout-all",
    {
      method: "POST",
    }
  );
}
