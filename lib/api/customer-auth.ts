const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

import {
  customerFetch,
  maybeProactiveRefresh,
} from "@/lib/api/customer-client";

const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/, "");

export function resolveCustomerAssetUrl(
  path?: string | null
): string | undefined {
  if (!path) return undefined;
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("data:")) {
    return path;
  }
  return `${API_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}

export interface CustomerProfile {
  id: string;
  customerCode: string;
  displayName: string;
  firstName: string;
  lastName: string;
  email: string;
  username: string;
  phone: string;
  countryName: string;
  currency: string;
  tier: string;
  role: string;
  emailVerified: boolean;
  kycVerified: boolean;
  apiEnabled?: boolean;
  avatarUrl?: string;
  walletBalance: number;
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      message?: string | string[];
      error?: string;
    };
    if (Array.isArray(body.message) && body.message.length > 0) {
      return body.message[0];
    }
    if (typeof body.message === "string" && body.message.trim()) {
      return body.message;
    }
    if (typeof body.error === "string" && body.error.trim()) {
      return body.error;
    }
  } catch {
    // ignore JSON parse errors
  }
  return "حدث خطأ غير متوقع أثناء الاتصال بالخادم.";
}

export async function startCustomerRegistrationApi(payload: {
  firstName: string;
  lastName: string;
  email: string;
  username: string;
  password: string;
  countryName: string;
  phone: string;
  currency: string;
  referralCode?: string;
}): Promise<{
  ok: boolean;
  email: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
}> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/auth/register/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      cache: "no-store",
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      "تعذر الاتصال بالخادم، تأكد من تشغيل سيرفر الباك إند على المنفذ 4000."
    );
  }

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as {
    ok: boolean;
    email: string;
    expiresInSeconds: number;
    resendCooldownSeconds: number;
  };
}

export async function resendCustomerOtpApi(payload: {
  email: string;
  newEmail?: string;
}): Promise<{
  ok: boolean;
  email: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
}> {
  const response = await fetch(`${API_BASE_URL}/auth/register/resend`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    cache: "no-store",
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as {
    ok: boolean;
    email: string;
    expiresInSeconds: number;
    resendCooldownSeconds: number;
  };
}

export async function verifyCustomerOtpApi(payload: {
  email: string;
  code: string;
}): Promise<{ customer: CustomerProfile }> {
  const response = await fetch(`${API_BASE_URL}/auth/register/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    cache: "no-store",
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as { customer: CustomerProfile };
}

export async function loginCustomerApi(payload: {
  identifier: string;
  password: string;
  rememberMe?: boolean;
}): Promise<{ customer: CustomerProfile }> {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    cache: "no-store",
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as { customer: CustomerProfile };
}

export async function googleLoginCustomerApi(payload: {
  credential: string;
  rememberMe?: boolean;
}): Promise<{ customer: CustomerProfile }> {
  const response = await customerFetch(
    `/auth/google`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    },
    { skipAuthRedirect: true }
  );

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as { customer: CustomerProfile };
}

export async function getCustomerMeApi(): Promise<{
  customer: CustomerProfile;
} | null> {
  await maybeProactiveRefresh();
  const response = await customerFetch(
    "/auth/me",
    { method: "GET" },
    { skipAuthRedirect: true }
  );

  if (!response.ok) {
    return null;
  }

  return (await response.json()) as { customer: CustomerProfile };
}

export async function logoutAllCustomerSessionsApi(): Promise<void> {
  await customerFetch("/auth/logout-all", { method: "POST" });
}

export async function logoutCustomerApi(): Promise<void> {
  await fetch(`${API_BASE_URL}/auth/logout`, {
    method: "POST",
    credentials: "include",
    cache: "no-store",
  });
}

export async function updateCustomerProfileApi(payload: {
  firstName: string;
  lastName: string;
  email: string;
  username: string;
  phone: string;
}): Promise<{ customer: CustomerProfile }> {
  const response = await customerFetch(`/auth/profile`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as { customer: CustomerProfile };
}

export async function uploadCustomerAvatarApi(
  file: File
): Promise<{ customer: CustomerProfile }> {
  const formData = new FormData();
  formData.append("avatar", file);

  const response = await customerFetch(`/auth/profile/avatar`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as { customer: CustomerProfile };
}

export async function removeCustomerAvatarApi(): Promise<{
  customer: CustomerProfile;
}> {
  const response = await customerFetch(`/auth/profile/avatar`, {
    method: "DELETE",
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as { customer: CustomerProfile };
}

export async function completeCustomerProfileApi(payload: {
  countryName: string;
  phone: string;
  currency?: string;
  referralCode?: string;
}): Promise<{ customer: CustomerProfile }> {
  const response = await customerFetch(
    `/auth/complete-profile`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    { skipAuthRedirect: true },
  );

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as { customer: CustomerProfile };
}
