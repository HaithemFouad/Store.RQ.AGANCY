import { STORE_CONFIG } from "@/lib/config";
import type { DemoUser, RegisteredNavSection } from "@/types/store";

/**
 * Centralized Mock User Object for Frontend Development Only.
 * TODO(BACKEND): Replace `DEMO_USER` with real authenticated session user data
 * once backend authentication and wallet services are integrated.
 */
export const DEMO_USER: DemoUser = {
  id: "demo-user-001",
  name: "مستخدم تجريبي",
  firstName: "مستخدم",
  lastName: "تجريبي",
  email: "user@roknstore.com",
  username: "demo_user",
  walletBalance: "1,500 EGP",
  accountStatus: "Active",
  accountStatusLabel: "مسجل الدخول",
  identityVerification: "Not verified",
  identityVerificationLabel: "غير موثق",
};

/**
 * Centralized Destination Paths for Registered User Navigation.
 * Routes with `routeExists: false` are planned for subsequent stages and
 * trigger a clear frontend navigation feedback notice instead of silently failing or 404ing.
 */
export const USER_ROUTES = {
  homeUser: "/home_user",
  vipLevels: "/vip-levels",
  appRecharge: "/app-recharge",
  games: "/games",
  digitalCards: "/digital-cards",
  telecomData: "/telecom-data",
  favorites: "/favorites",
  charge: "/charge",
  chargeHistory: "/charge/history",
  transfer: "/transfer",
  orderHistory: "/order-history",
  identityVerification: "/identity-verification",
  profile: "/profile",
  about: "/about",
  guestHome: "/",
} as const;

export const REGISTERED_USER_NAV_SECTIONS: RegisteredNavSection[] = [
  {
    id: "main-navigation",
    title: "التنقل الرئيسي",
    items: [
      {
        id: "home-user",
        label: "الرئيسية",
        icon: "home",
        href: USER_ROUTES.homeUser,
        routeExists: true,
      },
      {
        id: "vip-levels",
        label: "مستويات الولاء وVIP",
        icon: "workspace_premium",
        href: USER_ROUTES.vipLevels,
        routeExists: true,
      },
      {
        id: "games",
        label: "شحن الألعاب",
        icon: "sports_esports",
        href: USER_ROUTES.games,
        routeExists: true,
      },
      {
        id: "digital-cards",
        label: "البطاقات الرقمية",
        icon: "redeem",
        href: USER_ROUTES.digitalCards,
        routeExists: true,
      },
      {
        id: "telecom-data",
        label: "البيانات والاتصال",
        icon: "wifi",
        href: USER_ROUTES.telecomData,
        routeExists: true,
      },
      {
        id: "app-recharge",
        label: "شحن التطبيقات",
        icon: "cell_tower",
        href: USER_ROUTES.appRecharge,
        routeExists: true,
      },
      {
        id: "favorites",
        label: "منتجاتي المفضلة",
        icon: "favorite",
        href: USER_ROUTES.favorites,
        routeExists: true,
      },
      {
        id: "charge",
        label: "إضافة رصيد لحسابي",
        icon: "add_circle",
        href: USER_ROUTES.charge,
        routeExists: true,
      },
      {
        id: "charge-history",
        label: "دفعاتي المالية",
        icon: "receipt_long",
        href: USER_ROUTES.chargeHistory,
        routeExists: true,
      },
      {
        id: "transfer",
        label: "محفظتي",
        icon: "account_balance_wallet",
        href: USER_ROUTES.transfer,
        routeExists: true,
      },
      {
        id: "order-history",
        label: "مشترياتي",
        icon: "shopping_bag",
        href: USER_ROUTES.orderHistory,
        routeExists: true,
      },
    ],
  },
  {
    id: "communication",
    title: "التواصل والمجتمع",
    items: [
      {
        id: "whatsapp",
        label: "واتساب",
        icon: "chat",
        href: STORE_CONFIG.whatsappSupportUrl,
        isExternal: true,
        routeExists: true,
      },
      {
        id: "whatsapp-channel",
        label: "قناة الواتساب",
        icon: "podcasts",
        href: STORE_CONFIG.whatsappSupportUrl,
        isExternal: true,
        routeExists: true,
      },
    ],
  },
  {
    id: "account-security",
    title: "الحساب والأمان",
    items: [
      {
        id: "identity-verification",
        label: "تحقق من الهوية",
        icon: "verified_user",
        href: USER_ROUTES.identityVerification,
        routeExists: true,
      },
      {
        id: "profile",
        label: "حسابي",
        icon: "person",
        href: USER_ROUTES.profile,
        routeExists: true,
      },
      {
        id: "about",
        label: "حول المتجر",
        icon: "info",
        href: USER_ROUTES.about,
        routeExists: true,
      },
    ],
  },
];
