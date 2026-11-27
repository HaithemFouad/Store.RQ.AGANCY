const WEB_BASE_URL = (
  process.env.EXPO_PUBLIC_WEB_URL || "https://rqagency.app"
).replace(/\/+$/, "");

export const EXTERNAL_LINKS = {
  support:
    process.env.EXPO_PUBLIC_SUPPORT_URL || "https://wa.me/201000000000",
  terms:
    process.env.EXPO_PUBLIC_TERMS_URL || `${WEB_BASE_URL}/terms`,
  privacy:
    process.env.EXPO_PUBLIC_PRIVACY_URL || `${WEB_BASE_URL}/privacy`,
} as const;
