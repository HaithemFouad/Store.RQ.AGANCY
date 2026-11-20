import type {
  ProductField,
  ProductFieldKind,
  StoreProduct,
  StoreProductInput,
  StoreSection,
  StoreSectionInput,
} from "@/lib/types/admin-store";

/**
 * SAMPLE DATA ONLY — Prices shown in this file are placeholder mock prices
 * and are NOT approved store prices.
 *
 * TODO(BACKEND): Replace each async function below with authenticated Admin API calls.
 * TODO(BACKEND): IMPORTANT — When a customer places an order, the backend MUST store a
 * snapshot of the submitted purchase-modal fields (field labels + values + package/server name)
 * on the order record itself, so editing or deleting a product form later never breaks old orders.
 */

const INITIAL_SECTIONS: StoreSection[] = [
  {
    id: "games",
    name: "شحن الألعاب",
    description:
      "شحن شدات وجواهر الألعاب بالـ ID مثل PUBG Global، Free Fire، Call of Duty، Mobile Legends.",
    icon: "sports_esports",
    order: 1,
    isActive: true,
    productsCount: 4,
    activeProductsCount: 3,
    isArchived: false,
    badgeText: "الأكثر شعبية",
    popularityPct: 48,
  },
  {
    id: "digital-cards",
    name: "البطاقات الرقمية",
    description:
      "أكواد وقسائم الهدايا الفورية: Google Play، iTunes، PlayStation، Steam، Xbox، Roblox.",
    icon: "redeem",
    order: 2,
    isActive: true,
    productsCount: 1,
    activeProductsCount: 1,
    isArchived: false,
    popularityPct: 32,
  },
  {
    id: "telecom-data",
    name: "البيانات والاتصال",
    description:
      "شحن رصيد وباقات إنترنت فودافون، أورنج، اتصالات، والمصرية للاتصالات WE.",
    icon: "cell_tower",
    order: 3,
    isActive: true,
    productsCount: 1,
    activeProductsCount: 1,
    isArchived: false,
    popularityPct: 15,
  },
  {
    id: "voice-apps",
    name: "التطبيقات الصوتية",
    description:
      "شحن كوينز وماسات تطبيقات البث الصوتي والمباشر مثل سهرة شات، لايكي لايف، سول ستار.",
    icon: "graphic_eq",
    order: 4,
    isActive: true,
    productsCount: 2,
    activeProductsCount: 2,
    isArchived: false,
    popularityPct: 5,
  },
  {
    id: "vip-frames",
    name: "إطارات وبروفايل VIP",
    description:
      "إطارات النيون الملكية وشارات الحسابات المخصصة لكبار العملاء والأعضاء المتميزين.",
    icon: "workspace_premium",
    order: 5,
    isActive: false,
    productsCount: 0,
    activeProductsCount: 0,
    isArchived: false,
    badgeText: "مسودة",
  },
];

// SAMPLE DATA ONLY — Prices are placeholders and NOT approved store prices.
const INITIAL_PRODUCTS: StoreProduct[] = [
  {
    id: "pubg-global",
    sectionId: "games",
    sku: "PUBG-GLB",
    name: "ببجي موبايل جلوبال (PUBG Mobile Global)",
    description: "شحن شدات ببجي UC فوري ومباشر بمعرف اللاعب عبر الباقات الرسمية.",
    logo: "sports_esports",
    isActive: true,
    isArchived: false,
    order: 1,
    openingType: "packages_page",
    pricingType: "packages",
    fulfillment: "api",
    providerLabel: "Midasbuy Direct (تصنيف واجهة)",
    monthlySalesCount: 1420,
    hasOrders: true,
    fields: [
      {
        id: "f-pubg-pid",
        label: "معرف اللاعب (Player ID)",
        kind: "player_id",
        placeholder: "أدخل رقم الـ ID المكون من 8-12 رقم",
        required: true,
        min: 8,
        max: 12,
        validationPattern: "^[0-9]{8,12}$",
        order: 1,
      },
      {
        id: "f-pubg-char",
        label: "اسم الحساب في اللعبة (اختياري)",
        kind: "text",
        placeholder: "مثال: RAWAGAN_PRO",
        required: false,
        order: 2,
      },
      {
        id: "f-pubg-phone",
        label: "رقم هاتف للتواصل (واتساب)",
        kind: "egypt_phone",
        placeholder: "01X XXXX XXXX",
        required: true,
        min: 11,
        max: 11,
        validationPattern: "^01[0125][0-9]{8}$",
        order: 3,
      },
    ],
    packages: [
      {
        id: "pkg-pubg-60",
        name: "60 UC",
        amount: "60 شدة",
        sellPrice: 48,
        costPrice: 42,
        fulfillment: "auto",
        isActive: true,
        order: 1,
      },
      {
        id: "pkg-pubg-325",
        name: "325 UC",
        amount: "300 + 25 شدة",
        bonus: "25+ مجاني",
        sellPrice: 240,
        costPrice: 212,
        fulfillment: "auto",
        isActive: true,
        order: 2,
      },
      {
        id: "pkg-pubg-660",
        name: "660 UC",
        amount: "600 + 60 شدة",
        bonus: "60+ مجاني",
        sellPrice: 480,
        costPrice: 425,
        fulfillment: "auto",
        isActive: true,
        order: 3,
      },
      {
        id: "pkg-pubg-1800",
        name: "1800 UC",
        amount: "1500 + 300 شدة",
        bonus: "300+ مجاني",
        sellPrice: 1200,
        costPrice: 1070,
        fulfillment: "auto",
        isActive: true,
        order: 4,
      },
    ],
  },
  {
    id: "pubg-tr",
    sectionId: "games",
    sku: "PUBG-TR",
    name: "ببجي موبايل (النسخة التركية)",
    description: "شحن شدات ببجي سيرفر تركيا بأسعار اقتصادية مخفضة وتسليم آلي.",
    logo: "military_tech",
    isActive: true,
    isArchived: false,
    order: 2,
    openingType: "packages_page",
    pricingType: "packages",
    fulfillment: "api",
    providerLabel: "RazerGold TR (تصنيف واجهة)",
    monthlySalesCount: 684,
    hasOrders: true,
    fields: [
      {
        id: "f-pubgtr-pid",
        label: "معرف اللاعب (Player ID)",
        kind: "player_id",
        placeholder: "أدخل رقم الـ ID",
        required: true,
        min: 8,
        max: 12,
        order: 1,
      },
    ],
    packages: [
      {
        id: "pkg-tr-60",
        name: "60 UC TR",
        amount: "60 شدة",
        sellPrice: 44,
        costPrice: 39,
        fulfillment: "auto",
        isActive: true,
        order: 1,
      },
      {
        id: "pkg-tr-325",
        name: "325 UC TR",
        amount: "325 شدة",
        sellPrice: 220,
        costPrice: 196,
        fulfillment: "auto",
        isActive: true,
        order: 2,
      },
    ],
  },
  {
    id: "free-fire",
    sectionId: "games",
    sku: "FF-GLB",
    name: "فري فاير جلوبال (Free Fire)",
    description: "شحن جواهر فري فاير العالمية بالـ ID فوراً وعلى مدار 24 ساعة.",
    logo: "local_fire_department",
    isActive: true,
    isArchived: false,
    order: 3,
    openingType: "packages_page",
    pricingType: "packages",
    fulfillment: "auto",
    providerLabel: "تسليم آلي مباشر",
    monthlySalesCount: 930,
    hasOrders: true,
    fields: [
      {
        id: "f-ff-pid",
        label: "معرف اللاعب (Player ID)",
        kind: "player_id",
        placeholder: "أدخل معرف حساب فري فاير",
        required: true,
        min: 8,
        max: 12,
        order: 1,
      },
    ],
    packages: [
      {
        id: "pkg-ff-100",
        name: "100 جوهرة",
        amount: "100 Diamonds",
        bonus: "10+ بونص",
        sellPrice: 52,
        costPrice: 45,
        fulfillment: "auto",
        isActive: true,
        order: 1,
      },
      {
        id: "pkg-ff-530",
        name: "530 جوهرة",
        amount: "530 Diamonds",
        bonus: "53+ بونص",
        sellPrice: 255,
        costPrice: 225,
        fulfillment: "auto",
        isActive: true,
        order: 2,
      },
    ],
  },
  {
    id: "custom-vip-game",
    sectionId: "games",
    sku: "VIP-CUSTOM",
    name: "طلب شحن لعبة مخصص (Custom VIP)",
    description: "منتج مرن مخصص لطلبات الشحن الخاصة غير المدرجة في الباقات القياسية.",
    logo: "tune",
    isActive: false,
    isArchived: false,
    order: 4,
    openingType: "custom",
    pricingType: "single",
    fulfillment: "manual",
    providerLabel: "تنفيذ يدوي خاص",
    monthlySalesCount: 0,
    hasOrders: false,
    fields: [],
    singlePrice: {
      sellPrice: 150,
      costPrice: 120,
    },
  },
  {
    id: "sahra-chat",
    sectionId: "voice-apps",
    sku: "SAHRA-CHAT",
    name: "سهرة شات (Sahra Chat)",
    description: "شحن كوينز سهرة شات عبر خوادم متعددة (P1-Auto، P2-Manual، P3-Auto).",
    logo: "graphic_eq",
    isActive: true,
    isArchived: false,
    order: 1,
    openingType: "server_first",
    pricingType: "packages",
    fulfillment: "auto",
    providerLabel: "خوادم سهرة المتعددة",
    monthlySalesCount: 540,
    hasOrders: true,
    fields: [
      {
        id: "f-sahra-uid",
        label: "معرف المستخدم (User ID)",
        kind: "user_id",
        placeholder: "أدخل آيدي الحساب في سهرة شات",
        required: true,
        min: 5,
        max: 12,
        order: 1,
      },
    ],
    servers: [
      {
        id: "srv-p1",
        name: "P1-Auto",
        deliveryType: "auto",
        packages: [
          {
            id: "pkg-p1-1500",
            name: "1,500 كوينز",
            amount: "1500 Coins",
            sellPrice: 55,
            costPrice: 48,
            fulfillment: "auto",
            isActive: true,
            order: 1,
          },
          {
            id: "pkg-p1-7500",
            name: "7,500 كوينز",
            amount: "7500 Coins",
            sellPrice: 270,
            costPrice: 240,
            fulfillment: "auto",
            isActive: true,
            order: 2,
          },
        ],
      },
      {
        id: "srv-p2",
        name: "P2-Manual",
        deliveryType: "manual",
        packages: [
          {
            id: "pkg-p2-1500",
            name: "1,500 كوينز (P2)",
            amount: "1500 Coins",
            sellPrice: 52,
            costPrice: 45,
            fulfillment: "manual",
            isActive: true,
            order: 1,
          },
          {
            id: "pkg-p2-15000",
            name: "15,000 كوينز (P2)",
            amount: "15000 Coins",
            sellPrice: 510,
            costPrice: 455,
            fulfillment: "manual",
            isActive: true,
            order: 2,
          },
        ],
      },
      {
        id: "srv-p3",
        name: "P3-Auto",
        deliveryType: "auto",
        packages: [
          {
            id: "pkg-p3-3000",
            name: "3,000 كوينز (P3)",
            amount: "3000 Coins",
            sellPrice: 115,
            costPrice: 100,
            fulfillment: "auto",
            isActive: true,
            order: 1,
          },
        ],
      },
    ],
  },
  {
    id: "likee-live",
    sectionId: "voice-apps",
    sku: "LIKEE-LIVE",
    name: "لايكي لايف (Likee Live)",
    description: "شحن ماسات لايكي المباشر عبر نافذة شراء سريعة بدون سيرفرات.",
    logo: "live_tv",
    isActive: true,
    isArchived: false,
    order: 2,
    openingType: "direct_modal",
    pricingType: "packages",
    fulfillment: "auto",
    providerLabel: "تسليم ID فوري",
    monthlySalesCount: 315,
    hasOrders: true,
    fields: [
      {
        id: "f-likee-uid",
        label: "معرف المستخدم (User ID)",
        kind: "user_id",
        placeholder: "أدخل آيدي لايكي",
        required: true,
        min: 5,
        max: 14,
        order: 1,
      },
      {
        id: "f-likee-phone",
        label: "رقم واتساب للمتابعة",
        kind: "egypt_phone",
        placeholder: "01X XXXX XXXX",
        required: false,
        order: 2,
      },
    ],
    packages: [
      {
        id: "pkg-likee-1000",
        name: "1,000 ماسة",
        amount: "1000 Diamonds",
        sellPrice: 63,
        costPrice: 55,
        fulfillment: "auto",
        isActive: true,
        order: 1,
      },
      {
        id: "pkg-likee-5000",
        name: "5,000 ماسة",
        amount: "5000 Diamonds",
        sellPrice: 310,
        costPrice: 275,
        fulfillment: "auto",
        isActive: true,
        order: 2,
      },
    ],
  },
  {
    id: "google-play",
    sectionId: "digital-cards",
    sku: "GPLAY-US",
    name: "بطاقات جوجل بلاي (Google Play US)",
    description: "أكواد جوجل بلاي أمريكي أصلية مع إمكانية اختيار الكمية من 1 إلى 100.",
    logo: "card_giftcard",
    isActive: true,
    isArchived: false,
    order: 1,
    openingType: "direct_modal",
    pricingType: "packages",
    fulfillment: "auto",
    providerLabel: "المخزون الرقمي الفوري",
    monthlySalesCount: 890,
    hasOrders: true,
    fields: [
      {
        id: "f-gp-email",
        label: "البريد الإلكتروني لاستلام الكود",
        kind: "email",
        placeholder: "name@example.com",
        required: true,
        order: 1,
      },
      {
        id: "f-gp-qty",
        label: "الكمية المطلوبة",
        kind: "quantity",
        placeholder: "من 1 إلى 100",
        required: true,
        min: 1,
        max: 100,
        order: 2,
      },
    ],
    packages: [
      {
        id: "pkg-gp-5",
        name: "بطاقة $5",
        amount: "5 USD",
        sellPrice: 260,
        costPrice: 245,
        fulfillment: "auto",
        isActive: true,
        order: 1,
      },
      {
        id: "pkg-gp-10",
        name: "بطاقة $10",
        amount: "10 USD",
        sellPrice: 515,
        costPrice: 488,
        fulfillment: "auto",
        isActive: true,
        order: 2,
      },
      {
        id: "pkg-gp-25",
        name: "بطاقة $25",
        amount: "25 USD",
        sellPrice: 1280,
        costPrice: 1215,
        fulfillment: "auto",
        isActive: true,
        order: 3,
      },
    ],
  },
  {
    id: "vodafone-balance",
    sectionId: "telecom-data",
    sku: "VF-EG",
    name: "شحن رصيد فودافون مصر",
    description: "شحن رصيد فوري لخطوط فودافون مصر مع كاش باك لعضويات VIP.",
    logo: "smartphone",
    isActive: true,
    isArchived: false,
    order: 1,
    openingType: "direct_modal",
    pricingType: "single",
    fulfillment: "manual",
    providerLabel: "بوابة الاتصالات",
    monthlySalesCount: 210,
    hasOrders: false,
    fields: [
      {
        id: "f-vf-phone",
        label: "رقم الموبايل المصري",
        kind: "egypt_phone",
        placeholder: "010XXXXXXXX",
        required: true,
        min: 11,
        max: 11,
        validationPattern: "^01[0125][0-9]{8}$",
        order: 1,
      },
      {
        id: "f-vf-amount",
        label: "قيمة الرصيد المطلوبة (ج.م)",
        kind: "amount",
        placeholder: "أدخل المبلغ من 10 إلى 500",
        required: true,
        min: 10,
        max: 500,
        order: 2,
      },
    ],
    singlePrice: {
      sellPrice: 105,
      costPrice: 98,
    },
  },
];

// Local-storage backed mock store so changes persist across navigation and reflect on user pages.
const STORE_SECTIONS_STORAGE_KEY = "rokn_admin_store_sections_v1";
const STORE_PRODUCTS_STORAGE_KEY = "rokn_admin_store_products_v1";

let sectionsStore: StoreSection[] = structuredClone(INITIAL_SECTIONS);
let productsStore: StoreProduct[] = structuredClone(INITIAL_PRODUCTS);

function hydrateAdminStore() {
  if (typeof window === "undefined") return;
  try {
    const rawSections = window.localStorage.getItem(STORE_SECTIONS_STORAGE_KEY);
    if (rawSections) {
      const parsed = JSON.parse(rawSections) as StoreSection[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        sectionsStore = parsed;
      }
    }
    const rawProducts = window.localStorage.getItem(STORE_PRODUCTS_STORAGE_KEY);
    if (rawProducts) {
      const parsed = JSON.parse(rawProducts) as StoreProduct[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        productsStore = parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
}

function persistAdminStore() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORE_SECTIONS_STORAGE_KEY,
      JSON.stringify(sectionsStore)
    );
    window.localStorage.setItem(
      STORE_PRODUCTS_STORAGE_KEY,
      JSON.stringify(productsStore)
    );
    window.dispatchEvent(new Event("rokn-store-catalog-updated"));
  } catch {
    // ignore storage errors
  }
}

const SECTION_SLUG_TO_ADMIN_ID: Record<string, string> = {
  "app-recharge": "voice-apps",
  "voice-apps": "voice-apps",
  games: "games",
  "digital-cards": "digital-cards",
  "data-and-telecom": "telecom-data",
  "telecom-data": "telecom-data",
  "vip-frames": "vip-frames",
};

const PRODUCT_SLUG_TO_ADMIN_ID: Record<string, string> = {
  pubg: "pubg-global",
  "pubg-mobile-global": "pubg-global",
  "pubg-global": "pubg-global",
  "free-fire": "free-fire",
  saharah: "saharah-chat",
  "saharah-chat": "saharah-chat",
  likee: "likee-live",
  "likee-live": "likee-live",
  "google-play": "google-play-us",
  "google-play-us": "google-play-us",
  vodafone: "vodafone-cash-balance",
  "vodafone-cash-balance": "vodafone-cash-balance",
};

export function isStoreSectionAvailable(sectionIdOrSlug: string): boolean {
  hydrateAdminStore();
  const key = sectionIdOrSlug.trim().toLowerCase();
  const mappedId = SECTION_SLUG_TO_ADMIN_ID[key] ?? sectionIdOrSlug;
  const sec = sectionsStore.find(
    (s) => s.id === mappedId || s.id === sectionIdOrSlug
  );
  if (!sec) return true;
  return Boolean(sec.isActive && !sec.isArchived);
}

export function isStoreProductAvailable(
  productIdOrSlug: string,
  sectionSlug?: string
): boolean {
  hydrateAdminStore();
  if (sectionSlug && !isStoreSectionAvailable(sectionSlug)) {
    return false;
  }
  const key = productIdOrSlug.trim().toLowerCase();
  const mappedId = PRODUCT_SLUG_TO_ADMIN_ID[key] ?? productIdOrSlug;
  const prod = productsStore.find(
    (p) =>
      p.id === mappedId ||
      p.id === productIdOrSlug ||
      p.sku?.toLowerCase() === key
  );
  if (!prod) return true;
  if (!isStoreSectionAvailable(prod.sectionId)) return false;
  return Boolean(prod.isActive && !prod.isArchived);
}

function syncSectionProductCounts(sectionId: string) {
  const sectionProducts = productsStore.filter(
    (p) => p.sectionId === sectionId && !p.isArchived
  );
  const activeCount = sectionProducts.filter((p) => p.isActive).length;
  sectionsStore = sectionsStore.map((sec) =>
    sec.id === sectionId
      ? {
          ...sec,
          productsCount: sectionProducts.length,
          activeProductsCount: activeCount,
        }
      : sec
  );
}

export function calculateProfitAndMargin(sellPrice: number, costPrice: number) {
  const safeSell = Number.isFinite(sellPrice) ? sellPrice : 0;
  const safeCost = Number.isFinite(costPrice) ? costPrice : 0;
  const profit = safeSell - safeCost;
  const marginPct = safeSell > 0 ? (profit / safeSell) * 100 : 0;
  return {
    profit: Number(profit.toFixed(2)),
    marginPct: Number(marginPct.toFixed(1)),
  };
}

const SENSITIVE_FIELD_KEYWORDS = [
  "كلمة سر",
  "كلمة السر",
  "كلمه سر",
  "كلمة المرور",
  "كلمه المرور",
  "باسورد",
  "باسوورد",
  "الرقم السري",
  "رقم سري",
  "بطاقة بنكية",
  "بطاقه بنكيه",
  "رقم البطاقة",
  "رقم الكارت",
  "فيزا",
  "ماستركارد",
  "password",
  "passcode",
  "pin code",
  "cvv",
  "cvc",
  "credit card",
  "debit card",
  "bank card",
  "card number",
  "secret",
];

export function containsSensitiveFieldKeyword(label: string): string | null {
  const normalized = label.trim().toLowerCase();
  if (!normalized) return null;
  const matched = SENSITIVE_FIELD_KEYWORDS.find((kw) =>
    normalized.includes(kw.toLowerCase())
  );
  if (matched) {
    return `ممنوع أمنياً: لا يمكن إضافة خانة تطلب "${matched}". يُمنع طلب كلمات سر الحسابات أو بيانات البطاقات البنكية.`;
  }
  return null;
}

export const PRODUCT_FIELD_PRESETS: Array<{
  kind: ProductFieldKind;
  presetLabel: string;
  defaultLabel: string;
  placeholder: string;
  required: boolean;
  min?: number;
  max?: number;
  validationPattern?: string;
}> = [
  {
    kind: "player_id",
    presetLabel: "+ معرف اللاعب (Player ID)",
    defaultLabel: "معرف اللاعب (Player ID)",
    placeholder: "أدخل رقم الـ ID المكون من 8-12 رقم",
    required: true,
    min: 8,
    max: 12,
    validationPattern: "^[0-9]{8,12}$",
  },
  {
    kind: "user_id",
    presetLabel: "+ User ID",
    defaultLabel: "معرف المستخدم (User ID)",
    placeholder: "أدخل آيدي الحساب في التطبيق",
    required: true,
    min: 5,
    max: 14,
  },
  {
    kind: "egypt_phone",
    presetLabel: "+ رقم هاتف مصري",
    defaultLabel: "رقم الهاتف المصري (واتساب)",
    placeholder: "01X XXXX XXXX",
    required: true,
    min: 11,
    max: 11,
    validationPattern: "^01[0125][0-9]{8}$",
  },
  {
    kind: "email",
    presetLabel: "+ بريد إلكتروني",
    defaultLabel: "البريد الإلكتروني",
    placeholder: "name@example.com",
    required: true,
    validationPattern: "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$",
  },
  {
    kind: "quantity",
    presetLabel: "+ كمية (1-100)",
    defaultLabel: "الكمية المطلوبة",
    placeholder: "أدخل الكمية من 1 إلى 100",
    required: true,
    min: 1,
    max: 100,
  },
  {
    kind: "amount",
    presetLabel: "+ مبلغ",
    defaultLabel: "المبلغ المطلوب (ج.م)",
    placeholder: "أدخل المبلغ بالجنيه المصري",
    required: true,
    min: 10,
    max: 5000,
  },
  {
    kind: "notes",
    presetLabel: "+ ملاحظات الطلب",
    defaultLabel: "ملاحظات إضافية للطلب",
    placeholder: "أي تفاصيل إضافية تساعد في التنفيذ...",
    required: false,
  },
];

export const AVAILABLE_SERVICE_PROVIDERS = [
  { id: "top1store", name: "Top1Store", status: "متصل ومستقر" },
  { id: "midasbuy", name: "Midasbuy Direct", status: "متصل ومستقر" },
  { id: "razergold", name: "RazerGold Global", status: "متصل ومستقر" },
  { id: "garena", name: "Garena Official Topup", status: "متصل ومستقر" },
  { id: "smileone", name: "Smile.one Direct", status: "متصل ومستقر" },
  { id: "internal-stock", name: "المخزون الرقمي الداخلي", status: "جاهز" },
] as const;

let tempIdCounter = 1;
export function generateTempId(prefix: string): string {
  tempIdCounter += 1;
  return `${prefix}-${tempIdCounter}`;
}

export function createFieldFromPreset(
  kind: ProductFieldKind,
  order: number
): ProductField {
  const preset = PRODUCT_FIELD_PRESETS.find((p) => p.kind === kind);
  return {
    id: `fld-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: preset?.defaultLabel ?? "خانة مخصصة",
    kind,
    placeholder: preset?.placeholder ?? "أدخل القيمة المطلوبة...",
    required: preset?.required ?? false,
    min: preset?.min,
    max: preset?.max,
    validationPattern: preset?.validationPattern,
    options: kind === "select" ? ["خيار 1", "خيار 2"] : undefined,
    order,
  };
}

// ============================================================================
// ASYNC API PLACEHOLDER FUNCTIONS (1 function per data need)
// ============================================================================

export async function fetchAdminStoreSections(): Promise<StoreSection[]> {
  hydrateAdminStore();
  // TODO(BACKEND): GET /api/admin/store/sections
  return structuredClone(sectionsStore).sort((a, b) => a.order - b.order);
}

export async function fetchAdminStoreSectionById(
  sectionId: string
): Promise<StoreSection | null> {
  hydrateAdminStore();
  // TODO(BACKEND): GET /api/admin/store/sections/:sectionId
  const found = sectionsStore.find((s) => s.id === sectionId);
  return found ? structuredClone(found) : null;
}

export async function createAdminStoreSection(
  input: StoreSectionInput
): Promise<StoreSection> {
  // TODO(BACKEND): POST /api/admin/store/sections
  const slugBase = input.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const newSection: StoreSection = {
    id: `${slugBase || "sec"}-${Date.now().toString(36).slice(-4)}`,
    name: input.name.trim(),
    description: input.description.trim(),
    icon: input.icon || "category",
    order: sectionsStore.length + 1,
    isActive: input.isActive,
    productsCount: 0,
    activeProductsCount: 0,
    isArchived: false,
    badgeText: input.badgeText?.trim() || undefined,
  };
  sectionsStore = [...sectionsStore, newSection];
  persistAdminStore();
  return structuredClone(newSection);
}

export async function updateAdminStoreSection(
  sectionId: string,
  input: Partial<StoreSectionInput> & { isArchived?: boolean }
): Promise<StoreSection | null> {
  hydrateAdminStore();
  // TODO(BACKEND): PATCH /api/admin/store/sections/:sectionId
  let updated: StoreSection | null = null;
  sectionsStore = sectionsStore.map((sec) => {
    if (sec.id !== sectionId) return sec;
    updated = {
      ...sec,
      ...input,
    };
    return updated;
  });
  persistAdminStore();
  return updated ? structuredClone(updated) : null;
}

export async function reorderAdminStoreSections(
  orderedIds: string[]
): Promise<StoreSection[]> {
  hydrateAdminStore();
  // TODO(BACKEND): PATCH /api/admin/store/sections/reorder
  const map = new Map(sectionsStore.map((s) => [s.id, s]));
  const reordered: StoreSection[] = [];
  orderedIds.forEach((id, idx) => {
    const item = map.get(id);
    if (item) {
      reordered.push({ ...item, order: idx + 1 });
      map.delete(id);
    }
  });
  for (const leftover of map.values()) {
    reordered.push({ ...leftover, order: reordered.length + 1 });
  }
  sectionsStore = reordered;
  persistAdminStore();
  return fetchAdminStoreSections();
}

export async function deleteOrArchiveAdminStoreSection(
  sectionId: string
): Promise<{ action: "archived" | "deleted"; sectionId: string }> {
  hydrateAdminStore();
  // TODO(BACKEND): DELETE /api/admin/store/sections/:sectionId (server enforces archive-only when productsCount > 0)
  const target = sectionsStore.find((s) => s.id === sectionId);
  if (!target) {
    throw new Error("القسم غير موجود");
  }
  if (target.productsCount > 0) {
    sectionsStore = sectionsStore.map((s) =>
      s.id === sectionId ? { ...s, isArchived: true, isActive: false } : s
    );
    persistAdminStore();
    return { action: "archived", sectionId };
  }
  sectionsStore = sectionsStore.filter((s) => s.id !== sectionId);
  persistAdminStore();
  return { action: "deleted", sectionId };
}

export async function fetchAdminAllProducts(): Promise<StoreProduct[]> {
  hydrateAdminStore();
  // TODO(BACKEND): GET /api/admin/store/products
  return structuredClone(
    productsStore
      .filter((p) => !p.isArchived)
      .sort((a, b) => a.order - b.order)
  );
}

export async function fetchAdminSectionProducts(
  sectionId: string
): Promise<StoreProduct[]> {
  hydrateAdminStore();
  // TODO(BACKEND): GET /api/admin/store/sections/:sectionId/products
  return structuredClone(
    productsStore
      .filter((p) => p.sectionId === sectionId && !p.isArchived)
      .sort((a, b) => a.order - b.order)
  );
}

export async function fetchAdminProductById(
  sectionId: string,
  productId: string
): Promise<StoreProduct | null> {
  hydrateAdminStore();
  // TODO(BACKEND): GET /api/admin/store/sections/:sectionId/products/:productId
  const found = productsStore.find(
    (p) => p.sectionId === sectionId && p.id === productId
  );
  return found ? structuredClone(found) : null;
}

export async function createAdminProduct(
  sectionId: string,
  input: StoreProductInput
): Promise<StoreProduct> {
  // TODO(BACKEND): POST /api/admin/store/sections/:sectionId/products
  const existingCount = productsStore.filter(
    (p) => p.sectionId === sectionId
  ).length;
  const newProduct: StoreProduct = {
    id: `prd-${Date.now().toString(36)}`,
    sectionId,
    sku: input.sku?.trim() || `SKU-${Date.now().toString(36).toUpperCase().slice(-5)}`,
    name: input.name.trim(),
    nameEn: input.nameEn?.trim() || undefined,
    description: input.description.trim(),
    logo: input.logo || "inventory_2",
    banner: input.banner,
    isActive: input.isActive,
    isArchived: false,
    order: existingCount + 1,
    openingType: input.openingType,
    pricingType: input.pricingType,
    fulfillment: input.fulfillment,
    providerLabel: input.providerLabel,
    externalProviderId: input.externalProviderId,
    monthlySalesCount: 0,
    hasOrders: false,
    fields: structuredClone(input.fields),
    singlePrice: input.singlePrice
      ? structuredClone(input.singlePrice)
      : undefined,
    packages: input.packages ? structuredClone(input.packages) : undefined,
    servers: input.servers ? structuredClone(input.servers) : undefined,
  };
  productsStore = [...productsStore, newProduct];
  syncSectionProductCounts(sectionId);
  persistAdminStore();
  return structuredClone(newProduct);
}

export async function updateAdminProduct(
  sectionId: string,
  productId: string,
  input: StoreProductInput
): Promise<StoreProduct | null> {
  hydrateAdminStore();
  // TODO(BACKEND): PUT /api/admin/store/sections/:sectionId/products/:productId
  let updated: StoreProduct | null = null;
  productsStore = productsStore.map((p) => {
    if (p.sectionId !== sectionId || p.id !== productId) return p;
    updated = {
      ...p,
      ...structuredClone(input),
    };
    return updated;
  });
  syncSectionProductCounts(sectionId);
  persistAdminStore();
  return updated ? structuredClone(updated) : null;
}

export async function toggleAdminProductStatus(
  sectionId: string,
  productId: string,
  isActive: boolean
): Promise<StoreProduct | null> {
  hydrateAdminStore();
  // TODO(BACKEND): PATCH /api/admin/store/sections/:sectionId/products/:productId/status
  let updated: StoreProduct | null = null;
  productsStore = productsStore.map((p) => {
    if (p.sectionId !== sectionId || p.id !== productId) return p;
    updated = { ...p, isActive };
    return updated;
  });
  syncSectionProductCounts(sectionId);
  persistAdminStore();
  return updated ? structuredClone(updated) : null;
}

export async function bulkUpdateAdminProducts(
  sectionId: string,
  productIds: string[],
  action: "activate" | "deactivate"
): Promise<StoreProduct[]> {
  hydrateAdminStore();
  // TODO(BACKEND): PATCH /api/admin/store/sections/:sectionId/products/bulk
  const idSet = new Set(productIds);
  const nextActive = action === "activate";
  productsStore = productsStore.map((p) =>
    p.sectionId === sectionId && idSet.has(p.id)
      ? { ...p, isActive: nextActive }
      : p
  );
  syncSectionProductCounts(sectionId);
  persistAdminStore();
  return fetchAdminSectionProducts(sectionId);
}

export async function deleteOrArchiveAdminProduct(
  sectionId: string,
  productId: string
): Promise<{ action: "archived" | "deleted"; productId: string }> {
  hydrateAdminStore();
  // TODO(BACKEND): DELETE /api/admin/store/sections/:sectionId/products/:productId (archive-only if hasOrders)
  const target = productsStore.find(
    (p) => p.sectionId === sectionId && p.id === productId
  );
  if (!target) {
    throw new Error("المنتج غير موجود");
  }
  if (target.hasOrders) {
    productsStore = productsStore.map((p) =>
      p.id === productId ? { ...p, isArchived: true, isActive: false } : p
    );
    syncSectionProductCounts(sectionId);
    persistAdminStore();
    return { action: "archived", productId };
  }
  productsStore = productsStore.filter((p) => p.id !== productId);
  syncSectionProductCounts(sectionId);
  persistAdminStore();
  return { action: "deleted", productId };
}
