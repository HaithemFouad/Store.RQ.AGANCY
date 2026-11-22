export const STORE_API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

export interface CustomerApiSettings {
  apiEnabled: boolean;
  apiToken: string | null;
  maskedApiToken: string | null;
  allowedIps: string;
  webhookUrl: string;
  allowAllIps: boolean;
  lastUpdatedAt: string | null;
}

async function parseError(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(body.message) && body.message[0]) return body.message[0];
    if (typeof body.message === "string" && body.message.trim()) {
      return body.message;
    }
  } catch {
    // ignore
  }
  return fallback;
}

export async function fetchMyApiSettingsApi(): Promise<CustomerApiSettings> {
  const response = await fetch(`${STORE_API_BASE_URL}/customer-api/settings`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(
      await parseError(response, "تعذر تحميل إعدادات الـ API.")
    );
  }
  const data = (await response.json()) as { apiSettings: CustomerApiSettings };
  return data.apiSettings;
}

export async function updateMyApiSettingsApi(payload: {
  allowedIps: string;
  webhookUrl: string;
  allowAllIps: boolean;
}): Promise<CustomerApiSettings> {
  const response = await fetch(`${STORE_API_BASE_URL}/customer-api/settings`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    cache: "no-store",
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, "تعذر حفظ إعدادات الـ API."));
  }
  const data = (await response.json()) as { apiSettings: CustomerApiSettings };
  return data.apiSettings;
}

export async function regenerateMyApiTokenApi(): Promise<CustomerApiSettings> {
  const response = await fetch(
    `${STORE_API_BASE_URL}/customer-api/regenerate-token`,
    {
      method: "POST",
      credentials: "include",
      cache: "no-store",
    }
  );
  if (!response.ok) {
    throw new Error(await parseError(response, "تعذر تجديد مفتاح الـ API."));
  }
  const data = (await response.json()) as { apiSettings: CustomerApiSettings };
  return data.apiSettings;
}
