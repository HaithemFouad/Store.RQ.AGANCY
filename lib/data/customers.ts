import { getWallets } from "@/lib/data/wallet-finance";
import { getAdminOrders, ORDER_STATUS_LABELS } from "@/lib/mock/admin-orders";

const CUSTOMERS_STORAGE_KEY = "rokn_admin_customers_v2";

export type CustomerStatus = "active" | "restricted" | "suspended" | "banned";
export type CustomerRole = "CUSTOMER" | "WHOLESALE" | "VIP";
export type CustomerTier = "BRONZE" | "SILVER" | "GOLD" | "VIP";

export type SegmentFeatureType =
  | "standard"
  | "api"
  | "wholesale"
  | "wholesale_api";

export type RestrictionType =
  | "orders"
  | "wallet"
  | "deposits"
  | "promotions"
  | "login";

export interface CustomerRestriction {
  id: string;
  customerId: string;
  customerName: string;
  type: RestrictionType;
  reason: string;
  active: boolean;
  createdAt: string;
  createdBy: string;
}

export interface CustomerNote {
  id: string;
  customerId: string;
  customerName: string;
  content: string;
  author: string;
  createdAt: string;
}

export interface CustomerActivity {
  id: string;
  customerId: string;
  customerName: string;
  description: string;
  module: "الطلبات" | "المحفظة والإيداعات" | "الأمان والحساب" | "الإدارة" | "بوابة API";
  createdAt: string;
}

export interface WholesaleProductDiscount {
  productId: string;
  productName: string;
  discountPercent: number; // e.g., 5, 10, 15 (%)
}

export interface CustomerApiSettings {
  apiEnabled: boolean;
  apiToken: string; // 40-char hex token e.g. 1c282416a8c557e6f43a3cd563154cdc190397edf19e5b04
  allowedIps: string; // One IP per line
  webhookUrl: string;
  allowAllIps: boolean;
  lastUpdatedAt?: string;
}

export interface CustomerRecord {
  id: string;
  displayName: string;
  email: string;
  phone: string;
  role: CustomerRole;
  tier: CustomerTier;
  status: CustomerStatus;
  currency: string;
  walletBalance: number;
  totalOrders: number;
  completedOrders: number;
  pendingOrders: number;
  totalSpending: number;
  totalDeposits: number;
  registeredAt: string;
  lastLogin: string;
  kycVerified: boolean;
  tags: string[];
  segmentIds: string[];
  apiSettings: CustomerApiSettings;
  wholesaleDiscountPercent: number;
  customProductDiscounts: WholesaleProductDiscount[];
  restrictions: CustomerRestriction[];
  notes: CustomerNote[];
}

export interface CustomerSegment {
  id: string;
  name: string;
  description: string;
  status: "active" | "disabled";
  segmentType: SegmentFeatureType;
  enableApiAccess: boolean;
  defaultDiscountPercent: number;
  productDiscounts: WholesaleProductDiscount[];
  minSpending: number;
  statusFilter: CustomerStatus | "all";
  roleFilter?: CustomerRole | "all";
  criteria: string;
  count?: number;
  createdAt: string;
}

export const customerStatusLabels: Record<CustomerStatus, string> = {
  active: "نشط",
  restricted: "مقيّد جزئياً",
  suspended: "موقوف مؤقتاً",
  banned: "محظور نهائياً",
};

export const customerRoleLabels: Record<CustomerRole, string> = {
  CUSTOMER: "عميل متجر",
  WHOLESALE: "تاجر جملة / موزع",
  VIP: "عضو روقان VIP",
};

export const segmentTypeLabels: Record<SegmentFeatureType, string> = {
  standard: "شريحة تسويقية قياسية",
  api: "شريحة ربط برمجي (API Token)",
  wholesale: "شريحة تجار جملة (خصم منتجات %)",
  wholesale_api: "شريحة تجار جملة + ربط API",
};

export const restrictionLabels: Record<RestrictionType, string> = {
  orders: "تقييد إنشاء الطلبات الشرائية",
  wallet: "تجميد استخدام رصيد المحفظة",
  deposits: "تقييد طلبات شحن وإيداع الرصيد",
  promotions: "الحرمان من الكوبونات والعروض",
  login: "تقييد تسجيل الدخول",
};

export { ORDER_STATUS_LABELS as orderStatusLabels };

/**
 * Generates a realistic 40-character hexadecimal API token
 * matching the format: 1c282416a8c557e6f43a3cd563154cdc190397edf19e5b04
 */
export function generateHexApiToken(seed = ""): string {
  const hexChars = "0123456789abcdef";
  let token = "";
  for (let i = 0; i < 40; i++) {
    const seedCode = seed ? seed.charCodeAt(i % seed.length) : 0;
    const rand = Math.floor(Math.random() * 16);
    const idx = (rand + seedCode + i * 7) % 16;
    token += hexChars[idx];
  }
  return token;
}

const DEFAULT_STORE_PRODUCT_CATALOG = [
  { id: "pubg-global", name: "ببجي موبايل جلوبال (PUBG Mobile Global)" },
  { id: "free-fire", name: "فري فاير (Free Fire Diamonds)" },
  { id: "sahra-chat", name: "سهرة شات — شحن كوينز فوري" },
  { id: "likee-live", name: "لايكي لايف (Likee Diamonds)" },
  { id: "itunes-us", name: "بطاقات آيتونز أمريكي (iTunes USA)" },
  { id: "google-play", name: "بطاقات جوجل بلاي (Google Play)" },
  { id: "vodafone-topup", name: "كروت شحن وباقات فودافون مصر" },
];

export function getStoreProductsForDiscountConfig() {
  return DEFAULT_STORE_PRODUCT_CATALOG;
}

const INITIAL_CUSTOMERS: CustomerRecord[] = [
  {
    id: "CUS-101",
    displayName: "أحمد خليل المنصوري",
    email: "ahmed.khalil@roknrawqan.com",
    phone: "01012345678",
    role: "VIP",
    tier: "VIP",
    status: "active",
    currency: "EGP",
    walletBalance: 2450,
    totalOrders: 14,
    completedOrders: 12,
    pendingOrders: 2,
    totalSpending: 6850,
    totalDeposits: 4200,
    registeredAt: "2026-06-12T10:15:00.000Z",
    lastLogin: "2026-11-18T21:15:00.000Z",
    kycVerified: true,
    tags: ["عميل VIP", "شريحة API", "إنستاباي موثق"],
    segmentIds: ["SEG-API", "SEG-VIP"],
    apiSettings: {
      apiEnabled: true,
      apiToken: "1c282416a8c557e6f43a3cd563154cdc190397edf19e5b04",
      allowedIps: "197.55.128.14\n41.33.192.88",
      webhookUrl: "https://api.ahmedstore.com/webhooks/roknrawqan",
      allowAllIps: true,
      lastUpdatedAt: "2026-11-18T21:15:00.000Z",
    },
    wholesaleDiscountPercent: 5,
    customProductDiscounts: [
      {
        productId: "pubg-global",
        productName: "ببجي موبايل جلوبال (PUBG Mobile Global)",
        discountPercent: 6,
      },
      {
        productId: "itunes-us",
        productName: "بطاقات آيتونز أمريكي (iTunes USA)",
        discountPercent: 5,
      },
    ],
    restrictions: [],
    notes: [
      {
        id: "NOTE-101-1",
        customerId: "CUS-101",
        customerName: "أحمد خليل المنصوري",
        content:
          "عميل مميز منتظم في شحن شدات ببجي وبطاقات الهدايا، مفعل له شريحة API.",
        author: "م. أحمد الشامي",
        createdAt: "2026-11-10T14:20:00.000Z",
      },
    ],
  },
  {
    id: "CUS-102",
    displayName: "محمد طارق الشناوي",
    email: "m.tarek@roknrawqan.com",
    phone: "01098765432",
    role: "WHOLESALE",
    tier: "GOLD",
    status: "active",
    currency: "EGP",
    walletBalance: 1850,
    totalOrders: 22,
    completedOrders: 20,
    pendingOrders: 2,
    totalSpending: 14200,
    totalDeposits: 3100,
    registeredAt: "2026-05-03T09:00:00.000Z",
    lastLogin: "2026-11-18T20:46:00.000Z",
    kycVerified: true,
    tags: ["تاجر جملة API", "خصم جملة 10%", "إيداع Binance UID"],
    segmentIds: ["SEG-WHOLESALE-API"],
    apiSettings: {
      apiEnabled: true,
      apiToken: "9f84b2c17e3059a6d4128f7c3b50e192a4d6c8f0e1b3a5c7",
      allowedIps: "156.204.91.102\n156.204.91.103",
      webhookUrl: "https://topup.tarekagency.net/api/callback",
      allowAllIps: true,
      lastUpdatedAt: "2026-11-18T20:46:00.000Z",
    },
    wholesaleDiscountPercent: 10,
    customProductDiscounts: [
      {
        productId: "pubg-global",
        productName: "ببجي موبايل جلوبال (PUBG Mobile Global)",
        discountPercent: 12,
      },
      {
        productId: "sahra-chat",
        productName: "سهرة شات — شحن كوينز فوري",
        discountPercent: 15,
      },
      {
        productId: "free-fire",
        productName: "فري فاير (Free Fire Diamonds)",
        discountPercent: 10,
      },
    ],
    restrictions: [],
    notes: [
      {
        id: "NOTE-102-1",
        customerId: "CUS-102",
        customerName: "محمد طارق الشناوي",
        content:
          "تاجر جملة API معتمد، له خصم مخصص 12% على ببجي و15% على سهرة شات.",
        author: "م. أحمد الشامي",
        createdAt: "2026-11-15T18:00:00.000Z",
      },
    ],
  },
  {
    id: "CUS-103",
    displayName: "سارة محمود عبد العزيز",
    email: "sara.mahmoud@roknrawqan.com",
    phone: "01122334455",
    role: "VIP",
    tier: "VIP",
    status: "active",
    currency: "EGP",
    walletBalance: 5400,
    totalOrders: 19,
    completedOrders: 18,
    pendingOrders: 1,
    totalSpending: 11400,
    totalDeposits: 7900,
    registeredAt: "2026-07-19T13:30:00.000Z",
    lastLogin: "2026-11-18T19:22:00.000Z",
    kycVerified: true,
    tags: ["عميل VIP", "USDT TRC20", "تطبيقات لايف"],
    segmentIds: ["SEG-VIP"],
    apiSettings: {
      apiEnabled: false,
      apiToken: "",
      allowedIps: "",
      webhookUrl: "",
      allowAllIps: false,
    },
    wholesaleDiscountPercent: 4,
    customProductDiscounts: [],
    restrictions: [],
    notes: [],
  },
  {
    id: "CUS-104",
    displayName: "عمر حسام الدين",
    email: "omar.hossam@roknrawqan.com",
    phone: "01065432198",
    role: "CUSTOMER",
    tier: "SILVER",
    status: "active",
    currency: "EGP",
    walletBalance: 600,
    totalOrders: 6,
    completedOrders: 5,
    pendingOrders: 1,
    totalSpending: 1850,
    totalDeposits: 1600,
    registeredAt: "2026-09-01T16:45:00.000Z",
    lastLogin: "2026-11-18T18:12:00.000Z",
    kycVerified: true,
    tags: ["فودافون كاش"],
    segmentIds: [],
    apiSettings: {
      apiEnabled: false,
      apiToken: "",
      allowedIps: "",
      webhookUrl: "",
      allowAllIps: false,
    },
    wholesaleDiscountPercent: 0,
    customProductDiscounts: [],
    restrictions: [],
    notes: [],
  },
  {
    id: "CUS-105",
    displayName: "كريم عادل النجار",
    email: "karim.adel@roknrawqan.com",
    phone: "01288776655",
    role: "CUSTOMER",
    tier: "BRONZE",
    status: "restricted",
    currency: "EGP",
    walletBalance: 120,
    totalOrders: 3,
    completedOrders: 2,
    pendingOrders: 1,
    totalSpending: 540,
    totalDeposits: 500,
    registeredAt: "2026-10-22T11:10:00.000Z",
    lastLogin: "2026-11-18T21:18:00.000Z",
    kycVerified: false,
    tags: ["تحت التدقيق الجنائي", "تكرار مرجع إيداع"],
    segmentIds: ["SEG-RESTRICTED"],
    apiSettings: {
      apiEnabled: false,
      apiToken: "",
      allowedIps: "",
      webhookUrl: "",
      allowAllIps: false,
    },
    wholesaleDiscountPercent: 0,
    customProductDiscounts: [],
    restrictions: [
      {
        id: "RST-105-1",
        customerId: "CUS-105",
        customerName: "كريم عادل النجار",
        type: "deposits",
        reason:
          "محاولة إعادة استخدام Order ID في إيصال Binance UID معدّل (DEP-2026-906)",
        active: true,
        createdAt: "2026-11-18T21:19:00.000Z",
        createdBy: "م. أحمد الشامي",
      },
    ],
    notes: [
      {
        id: "NOTE-105-1",
        customerId: "CUS-105",
        customerName: "كريم عادل النجار",
        content:
          "تم رصد إيصال Binance مكرر ومعدل عبر محرك الفحص الجنائي؛ يرجى عدم اعتماد أي إيداع له إلا بعد مطابقة كشف الحساب يدوياً.",
        author: "م. أحمد الشامي",
        createdAt: "2026-11-18T21:20:00.000Z",
      },
    ],
  },
  {
    id: "CUS-1042",
    displayName: "محمود سالم الدسوقي",
    email: "mahmoud.salem@roknrawqan.com",
    phone: "01012345678",
    role: "CUSTOMER",
    tier: "GOLD",
    status: "active",
    currency: "EGP",
    walletBalance: 980,
    totalOrders: 9,
    completedOrders: 8,
    pendingOrders: 1,
    totalSpending: 3420,
    totalDeposits: 4400,
    registeredAt: "2026-08-14T15:00:00.000Z",
    lastLogin: "2026-11-18T12:48:00.000Z",
    kycVerified: true,
    tags: ["ببجي موبايل", "شحن تلقائي"],
    segmentIds: [],
    apiSettings: {
      apiEnabled: false,
      apiToken: "",
      allowedIps: "",
      webhookUrl: "",
      allowAllIps: false,
    },
    wholesaleDiscountPercent: 0,
    customProductDiscounts: [],
    restrictions: [],
    notes: [],
  },
  {
    id: "CUS-1088",
    displayName: "أنس الشامي",
    email: "anas.shami@roknrawqan.com",
    phone: "01122334455",
    role: "WHOLESALE",
    tier: "VIP",
    status: "active",
    currency: "EGP",
    walletBalance: 3200,
    totalOrders: 27,
    completedOrders: 25,
    pendingOrders: 2,
    totalSpending: 19600,
    totalDeposits: 22800,
    registeredAt: "2026-04-10T08:30:00.000Z",
    lastLogin: "2026-11-18T12:35:00.000Z",
    kycVerified: true,
    tags: ["تاجر جملة API", "سهرة شات", "VIP"],
    segmentIds: ["SEG-WHOLESALE-API"],
    apiSettings: {
      apiEnabled: true,
      apiToken: "7a19e4d2c8b053f61294e8a7d3c5b109f4e2a6d8c0b2e4f6",
      allowedIps: "102.44.18.90",
      webhookUrl: "https://anas-topup.io/api/webhooks/rokn",
      allowAllIps: false,
      lastUpdatedAt: "2026-11-18T12:35:00.000Z",
    },
    wholesaleDiscountPercent: 12,
    customProductDiscounts: [
      {
        productId: "sahra-chat",
        productName: "سهرة شات — شحن كوينز فوري",
        discountPercent: 18,
      },
      {
        productId: "likee-live",
        productName: "لايكي لايف (Likee Diamonds)",
        discountPercent: 14,
      },
      {
        productId: "pubg-global",
        productName: "ببجي موبايل جلوبال (PUBG Mobile Global)",
        discountPercent: 10,
      },
    ],
    restrictions: [],
    notes: [],
  },
];

const INITIAL_SEGMENTS: CustomerSegment[] = [
  {
    id: "SEG-WHOLESALE-API",
    name: "تجار جملة API (Wholesale + API Token)",
    description:
      "شريحة مخصصة لتجار الجملة والموزعين تمنح العميل API Token خاص بحسابه للربط البرمجي مع خصومات مئوية مخصصة على المنتجات التي يحددها المسؤول.",
    status: "active",
    segmentType: "wholesale_api",
    enableApiAccess: true,
    defaultDiscountPercent: 10,
    productDiscounts: [
      {
        productId: "pubg-global",
        productName: "ببجي موبايل جلوبال (PUBG Mobile Global)",
        discountPercent: 12,
      },
      {
        productId: "sahra-chat",
        productName: "سهرة شات — شحن كوينز فوري",
        discountPercent: 15,
      },
      {
        productId: "free-fire",
        productName: "فري فاير (Free Fire Diamonds)",
        discountPercent: 10,
      },
    ],
    minSpending: 1000,
    statusFilter: "active",
    roleFilter: "WHOLESALE",
    criteria:
      "ميزة: API Token + خصم جملة 10% (3 منتجات مخصصة) · الحالة = نشط",
    createdAt: "2026-06-01T10:00:00.000Z",
  },
  {
    id: "SEG-API",
    name: "شريحة الربط البرمجي (API Access)",
    description:
      "تتيح للمستخدم الحصول على الـ API Token الخاص بحسابه وإدارة الـ IPs المسموح لها ورابط الـ Webhook.",
    status: "active",
    segmentType: "api",
    enableApiAccess: true,
    defaultDiscountPercent: 0,
    productDiscounts: [],
    minSpending: 0,
    statusFilter: "active",
    roleFilter: "all",
    criteria: "ميزة: تفعيل API Token للمستخدم · الحالة = نشط",
    createdAt: "2026-06-10T11:00:00.000Z",
  },
  {
    id: "SEG-WHOLESALE-ONLY",
    name: "تجار جملة (خصومات منتجات مخصصة)",
    description:
      "شريحة خصومات تجار الجملة على منتجات محددة بنسبة مئوية يحددها المسؤول بدون تفعيل بوابة API.",
    status: "active",
    segmentType: "wholesale",
    enableApiAccess: false,
    defaultDiscountPercent: 8,
    productDiscounts: [
      {
        productId: "itunes-us",
        productName: "بطاقات آيتونز أمريكي (iTunes USA)",
        discountPercent: 8,
      },
      {
        productId: "google-play",
        productName: "بطاقات جوجل بلاي (Google Play)",
        discountPercent: 7,
      },
    ],
    minSpending: 500,
    statusFilter: "active",
    roleFilter: "WHOLESALE",
    criteria: "ميزة: خصم جملة 8% على منتجات محددة · الحالة = نشط",
    createdAt: "2026-07-01T12:00:00.000Z",
  },
  {
    id: "SEG-VIP",
    name: "نخبة روقان VIP (كبار المشترين)",
    description:
      "العملاء الذين يتجاوز إجمالي إنفاقهم 5,000 ج.م ويتمتعون بأولوية التنفيذ الفوري.",
    status: "active",
    segmentType: "standard",
    enableApiAccess: false,
    defaultDiscountPercent: 5,
    productDiscounts: [],
    minSpending: 5000,
    statusFilter: "active",
    roleFilter: "all",
    criteria: "الإنفاق >= 5,000 ج.م · الحالة = نشط",
    createdAt: "2026-08-01T09:00:00.000Z",
  },
];

const INITIAL_ACTIVITIES: CustomerActivity[] = [
  {
    id: "ACT-API-1",
    customerId: "CUS-101",
    customerName: "أحمد خليل المنصوري",
    description:
      "تم تفعيل شريحة API وتوليد التوكن البرمجي وتحديث عناوين الـ IP المسموح لها",
    module: "بوابة API",
    createdAt: "2026-11-18T21:15:00.000Z",
  },
  {
    id: "ACT-API-2",
    customerId: "CUS-102",
    customerName: "محمد طارق الشناوي",
    description:
      "تم تفعيل شريحة تجار جملة API بخصم مخصص (12% ببجي، 15% سهرة شات) وربط Webhook",
    module: "بوابة API",
    createdAt: "2026-11-18T20:50:00.000Z",
  },
  {
    id: "ACT-1",
    customerId: "CUS-105",
    customerName: "كريم عادل النجار",
    description:
      "تنبيه من محرك الفحص الجنائي: رصد إعادة استخدام Order ID في طلب الإيداع DEP-2026-906",
    module: "المحفظة والإيداعات",
    createdAt: "2026-11-18T21:18:05.000Z",
  },
  {
    id: "ACT-2",
    customerId: "CUS-101",
    customerName: "أحمد خليل المنصوري",
    description:
      "تقديم طلب شحن رصيد جديد عبر إنستاباي بقيمة 1,250 ج.م (DEP-2026-902)",
    module: "المحفظة والإيداعات",
    createdAt: "2026-11-18T21:13:00.000Z",
  },
];

let customersState: CustomerRecord[] = structuredClone(INITIAL_CUSTOMERS);
let segmentsState: CustomerSegment[] = structuredClone(INITIAL_SEGMENTS);
let activitiesState: CustomerActivity[] = structuredClone(INITIAL_ACTIVITIES);

function persistCustomersState() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      CUSTOMERS_STORAGE_KEY,
      JSON.stringify({
        customers: customersState,
        segments: segmentsState,
        activities: activitiesState,
      })
    );
    window.dispatchEvent(new Event("rokn-customers-updated"));
  } catch {
    // ignore storage errors
  }
}

function loadCustomersState() {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(CUSTOMERS_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as {
      customers?: CustomerRecord[];
      segments?: CustomerSegment[];
      activities?: CustomerActivity[];
    };
    if (Array.isArray(parsed.customers) && parsed.customers.length > 0) {
      customersState = parsed.customers;
    }
    if (Array.isArray(parsed.segments) && parsed.segments.length > 0) {
      segmentsState = parsed.segments;
    }
    if (Array.isArray(parsed.activities) && parsed.activities.length > 0) {
      activitiesState = parsed.activities;
    }
  } catch {
    // ignore
  }
}

export async function syncCustomersFromBackend(): Promise<void> {
  loadCustomersState();
  const wallets = getWallets();
  const orders = getAdminOrders();

  customersState = customersState.map((c) => {
    const matchedWallet = wallets.find((w) => w.customerId === c.id);
    const matchedOrders = orders.filter(
      (o) =>
        o.customerId === c.id ||
        o.customerEmail.toLowerCase() === c.email.toLowerCase()
    );

    const completedCount = matchedOrders.filter(
      (o) => o.status === "completed"
    ).length;
    const pendingCount = matchedOrders.filter(
      (o) => o.status === "pending_review" || o.status === "processing"
    ).length;

    return {
      ...c,
      walletBalance: matchedWallet ? matchedWallet.balance : c.walletBalance,
      totalDeposits: matchedWallet
        ? matchedWallet.totalDeposits
        : c.totalDeposits,
      totalOrders: Math.max(c.totalOrders, matchedOrders.length),
      completedOrders: Math.max(c.completedOrders, completedCount),
      pendingOrders: matchedOrders.length > 0 ? pendingCount : c.pendingOrders,
    };
  });
}

export function hydrateCustomersFromStorage(): void {
  loadCustomersState();
}

export function getCustomers(): CustomerRecord[] {
  return customersState;
}

export function getCustomerById(id: string): CustomerRecord | undefined {
  return customersState.find(
    (c) => c.id.toLowerCase() === id.trim().toLowerCase()
  );
}

export function getCustomerStats() {
  const total = customersState.length;
  const active = customersState.filter((c) => c.status === "active").length;
  const restricted = customersState.filter(
    (c) => c.status !== "active" || c.restrictions.some((r) => r.active)
  ).length;
  const vipCount = customersState.filter(
    (c) => c.role === "VIP" || c.role === "WHOLESALE"
  ).length;
  const apiUsersCount = customersState.filter(
    (c) => c.apiSettings?.apiEnabled
  ).length;
  const spending = customersState.reduce((sum, c) => sum + c.totalSpending, 0);
  const totalBalances = customersState.reduce(
    (sum, c) => sum + c.walletBalance,
    0
  );

  return {
    total,
    active,
    restricted,
    vipCount,
    apiUsersCount,
    spending,
    totalBalances,
  };
}

export function createCustomer(input: {
  displayName: string;
  email: string;
  phone: string;
  role: CustomerRole;
  tier: CustomerTier;
  initialBalance?: number;
  tags?: string[];
  kycVerified?: boolean;
  enableApiAccess?: boolean;
  wholesaleDiscountPercent?: number;
  customProductDiscounts?: WholesaleProductDiscount[];
}): CustomerRecord {
  loadCustomersState();
  const id = `CUS-${Math.floor(1100 + Math.random() * 8900)}`;
  const nowIso = new Date().toISOString();
  const enableApi = Boolean(input.enableApiAccess);

  const created: CustomerRecord = {
    id,
    displayName: input.displayName.trim(),
    email: input.email.trim(),
    phone: input.phone.trim(),
    role: input.role,
    tier: input.tier,
    status: "active",
    currency: "EGP",
    walletBalance: Number(input.initialBalance || 0),
    totalOrders: 0,
    completedOrders: 0,
    pendingOrders: 0,
    totalSpending: 0,
    totalDeposits: Number(input.initialBalance || 0),
    registeredAt: nowIso,
    lastLogin: nowIso,
    kycVerified: Boolean(input.kycVerified),
    tags:
      input.tags && input.tags.length > 0
        ? input.tags
        : [
            customerRoleLabels[input.role],
            ...(enableApi ? ["شريحة API"] : []),
          ],
    segmentIds: enableApi
      ? input.role === "WHOLESALE"
        ? ["SEG-WHOLESALE-API"]
        : ["SEG-API"]
      : [],
    apiSettings: {
      apiEnabled: enableApi,
      apiToken: enableApi ? generateHexApiToken(id) : "",
      allowedIps: "",
      webhookUrl: "",
      allowAllIps: true,
      lastUpdatedAt: nowIso,
    },
    wholesaleDiscountPercent: Number(input.wholesaleDiscountPercent || 0),
    customProductDiscounts: input.customProductDiscounts || [],
    restrictions: [],
    notes: [],
  };

  customersState = [created, ...customersState];
  activitiesState = [
    {
      id: `ACT-${Date.now()}`,
      customerId: created.id,
      customerName: created.displayName,
      description: `تم إنشاء حساب العميل (${created.displayName}) ${enableApi ? "مع تفعيل API Token" : ""}`,
      module: enableApi ? "بوابة API" : "الإدارة",
      createdAt: nowIso,
    },
    ...activitiesState,
  ];
  persistCustomersState();
  return created;
}

/**
 * Updates a customer's API configuration (Allowed IPs, Webhook URL, Allow All IPs, API Enabled)
 * Called from both the Customer-Facing `/api-access` page and Admin Customer Profile!
 */
export function updateCustomerApiSettings(
  customerId: string,
  partial: Partial<CustomerApiSettings>
): CustomerRecord | null {
  loadCustomersState();
  const target = customersState.find(
    (c) => c.id.toLowerCase() === customerId.trim().toLowerCase()
  );
  if (!target) return null;

  const nowIso = new Date().toISOString();
  const willEnable =
    partial.apiEnabled !== undefined
      ? partial.apiEnabled
      : target.apiSettings.apiEnabled;

  const token =
    partial.apiToken !== undefined
      ? partial.apiToken
      : willEnable && !target.apiSettings.apiToken
        ? generateHexApiToken(target.id)
        : target.apiSettings.apiToken;

  target.apiSettings = {
    ...target.apiSettings,
    ...partial,
    apiEnabled: willEnable,
    apiToken: token,
    lastUpdatedAt: nowIso,
  };

  if (willEnable && !target.tags.includes("شريحة API") && !target.tags.includes("تاجر جملة API")) {
    target.tags = [
      ...target.tags,
      target.role === "WHOLESALE" ? "تاجر جملة API" : "شريحة API",
    ];
  }

  activitiesState = [
    {
      id: `ACT-API-${Date.now()}`,
      customerId: target.id,
      customerName: target.displayName,
      description: `تم تحديث إعدادات بوابة الـ API (IPs / Webhook / حالة التوكن)`,
      module: "بوابة API",
      createdAt: nowIso,
    },
    ...activitiesState,
  ];

  persistCustomersState();
  return structuredClone(target);
}

/**
 * Regenerates a customer's 40-char hexadecimal API Token
 */
export function regenerateCustomerApiToken(customerId: string): string | null {
  loadCustomersState();
  const target = customersState.find(
    (c) => c.id.toLowerCase() === customerId.trim().toLowerCase()
  );
  if (!target) return null;

  const newToken = generateHexApiToken(`${target.id}-${Date.now()}`);
  target.apiSettings = {
    ...target.apiSettings,
    apiEnabled: true,
    apiToken: newToken,
    lastUpdatedAt: new Date().toISOString(),
  };

  activitiesState = [
    {
      id: `ACT-TOKEN-${Date.now()}`,
      customerId: target.id,
      customerName: target.displayName,
      description: `تم توليد API Token جديد لحساب العميل`,
      module: "بوابة API",
      createdAt: new Date().toISOString(),
    },
    ...activitiesState,
  ];

  persistCustomersState();
  return newToken;
}

/**
 * Updates a customer's assigned segments and wholesale product discount percentages
 */
export function updateCustomerWholesaleAndSegments(
  customerId: string,
  payload: {
    segmentIds?: string[];
    apiEnabled?: boolean;
    wholesaleDiscountPercent?: number;
    customProductDiscounts?: WholesaleProductDiscount[];
  }
): CustomerRecord | null {
  loadCustomersState();
  const target = customersState.find(
    (c) => c.id.toLowerCase() === customerId.trim().toLowerCase()
  );
  if (!target) return null;

  if (payload.segmentIds !== undefined) {
    target.segmentIds = payload.segmentIds;
  }

  // Check if any assigned segment enables API access
  const assignedSegs = segmentsState.filter((s) =>
    target.segmentIds.includes(s.id)
  );
  const segEnablesApi = assignedSegs.some((s) => s.enableApiAccess);

  const shouldEnableApi =
    payload.apiEnabled !== undefined
      ? payload.apiEnabled
      : segEnablesApi || target.apiSettings.apiEnabled;

  if (shouldEnableApi && !target.apiSettings.apiToken) {
    target.apiSettings.apiToken = generateHexApiToken(target.id);
  }
  target.apiSettings.apiEnabled = shouldEnableApi;

  if (payload.wholesaleDiscountPercent !== undefined) {
    target.wholesaleDiscountPercent = Math.max(
      0,
      Math.min(90, Number(payload.wholesaleDiscountPercent))
    );
  }

  if (payload.customProductDiscounts !== undefined) {
    target.customProductDiscounts = payload.customProductDiscounts;
  }

  activitiesState = [
    {
      id: `ACT-WS-${Date.now()}`,
      customerId: target.id,
      customerName: target.displayName,
      description: `تحديث شرائح العميل وخصومات الجملة (${target.wholesaleDiscountPercent}% عام، ${target.customProductDiscounts.length} منتجات مخصصة)`,
      module: "بوابة API",
      createdAt: new Date().toISOString(),
    },
    ...activitiesState,
  ];

  persistCustomersState();
  return structuredClone(target);
}

/**
 * Returns the effective product discounts for a customer (merging their custom product discounts with their assigned segment discounts).
 */
export function getEffectiveCustomerProductDiscounts(
  customerId: string
): WholesaleProductDiscount[] {
  const customer = getCustomerById(customerId);
  if (!customer) return [];

  const map = new Map<string, WholesaleProductDiscount>();

  // First apply segment product discounts
  const assignedSegs = segmentsState.filter((s) =>
    (customer.segmentIds || []).includes(s.id)
  );
  for (const seg of assignedSegs) {
    for (const pd of seg.productDiscounts || []) {
      map.set(pd.productId, { ...pd });
    }
  }

  // Then override with customer-specific product discounts
  for (const pd of customer.customProductDiscounts || []) {
    map.set(pd.productId, { ...pd });
  }

  return Array.from(map.values());
}

export function updateCustomerStatus(
  id: string,
  status: CustomerStatus
): boolean {
  const target = getCustomerById(id);
  if (!target) return false;

  target.status = status;
  const nowIso = new Date().toISOString();
  activitiesState = [
    {
      id: `ACT-${Date.now()}`,
      customerId: target.id,
      customerName: target.displayName,
      description: `تم تغيير حالة حساب العميل إلى (${customerStatusLabels[status]})`,
      module: "الأمان والحساب",
      createdAt: nowIso,
    },
    ...activitiesState,
  ];
  persistCustomersState();
  return true;
}

export function updateCustomerRoleAndTier(
  id: string,
  role: CustomerRole,
  tier: CustomerTier,
  kycVerified: boolean
): boolean {
  const target = getCustomerById(id);
  if (!target) return false;

  target.role = role;
  target.tier = tier;
  target.kycVerified = kycVerified;
  activitiesState = [
    {
      id: `ACT-${Date.now()}`,
      customerId: target.id,
      customerName: target.displayName,
      description: `تحديث تصنيف الحساب إلى (${customerRoleLabels[role]} - مستوى ${tier})`,
      module: "الإدارة",
      createdAt: new Date().toISOString(),
    },
    ...activitiesState,
  ];
  persistCustomersState();
  return true;
}

export function addRestriction(
  customerId: string,
  type: RestrictionType,
  reason: string,
  author = "م. أحمد الشامي"
): boolean {
  const target = getCustomerById(customerId);
  if (!target || !reason.trim()) return false;

  const nowIso = new Date().toISOString();
  const item: CustomerRestriction = {
    id: `RST-${Date.now()}`,
    customerId: target.id,
    customerName: target.displayName,
    type,
    reason: reason.trim(),
    active: true,
    createdAt: nowIso,
    createdBy: author,
  };

  target.restrictions = [item, ...target.restrictions];
  if (target.status === "active") {
    target.status = "restricted";
  }

  activitiesState = [
    {
      id: `ACT-${Date.now()}`,
      customerId: target.id,
      customerName: target.displayName,
      description: `فرض قيد (${restrictionLabels[type]}): ${reason.trim()}`,
      module: "الأمان والحساب",
      createdAt: nowIso,
    },
    ...activitiesState,
  ];
  persistCustomersState();
  return true;
}

export function toggleRestriction(
  customerId: string,
  restrictionId: string
): boolean {
  const target = getCustomerById(customerId);
  if (!target) return false;

  const r = target.restrictions.find((x) => x.id === restrictionId);
  if (!r) return false;

  r.active = !r.active;
  const hasAnyActive = target.restrictions.some((x) => x.active);
  if (!hasAnyActive && target.status === "restricted") {
    target.status = "active";
  } else if (hasAnyActive && target.status === "active") {
    target.status = "restricted";
  }

  activitiesState = [
    {
      id: `ACT-${Date.now()}`,
      customerId: target.id,
      customerName: target.displayName,
      description: `${r.active ? "إعادة تفعيل" : "رفع"} قيد (${restrictionLabels[r.type]})`,
      module: "الأمان والحساب",
      createdAt: new Date().toISOString(),
    },
    ...activitiesState,
  ];
  persistCustomersState();
  return true;
}

export function addCustomerNote(
  customerId: string,
  content: string,
  author = "م. أحمد الشامي"
): boolean {
  const target = getCustomerById(customerId);
  if (!target || !content.trim()) return false;

  const nowIso = new Date().toISOString();
  const note: CustomerNote = {
    id: `NOTE-${Date.now()}`,
    customerId: target.id,
    customerName: target.displayName,
    content: content.trim(),
    author,
    createdAt: nowIso,
  };

  target.notes = [note, ...target.notes];
  activitiesState = [
    {
      id: `ACT-${Date.now()}`,
      customerId: target.id,
      customerName: target.displayName,
      description: `إضافة ملاحظة إدارية داخلية على ملف العميل`,
      module: "الإدارة",
      createdAt: nowIso,
    },
    ...activitiesState,
  ];
  persistCustomersState();
  return true;
}

export function deleteCustomerNote(
  customerId: string,
  noteId: string
): boolean {
  const target = getCustomerById(customerId);
  if (!target) return false;
  target.notes = target.notes.filter((n) => n.id !== noteId);
  persistCustomersState();
  return true;
}

export function getCustomerRestrictions(
  customerId?: string
): CustomerRestriction[] {
  const list = customerId
    ? getCustomerById(customerId)?.restrictions || []
    : customersState.flatMap((c) =>
        c.restrictions.map((r) => ({
          ...r,
          customerId: c.id,
          customerName: c.displayName,
        }))
      );
  return list;
}

export function getCustomerNotes(customerId?: string): CustomerNote[] {
  const list = customerId
    ? getCustomerById(customerId)?.notes || []
    : customersState.flatMap((c) =>
        c.notes.map((n) => ({
          ...n,
          customerId: c.id,
          customerName: c.displayName,
        }))
      );
  return list;
}

export function getCustomerActivity(customerId?: string): CustomerActivity[] {
  return customerId
    ? activitiesState.filter((a) => a.customerId === customerId)
    : activitiesState;
}

export function getSegments(): Array<CustomerSegment & { count: number }> {
  return segmentsState.map((seg) => {
    const count = customersState.filter((c) => {
      if ((c.segmentIds || []).includes(seg.id)) return true;
      if (seg.minSpending > 0 && c.totalSpending < seg.minSpending) {
        return false;
      }
      if (
        seg.statusFilter &&
        seg.statusFilter !== "all" &&
        c.status !== seg.statusFilter
      ) {
        return false;
      }
      if (
        seg.roleFilter &&
        seg.roleFilter !== "all" &&
        c.role !== seg.roleFilter
      ) {
        return false;
      }
      return true;
    }).length;

    return {
      ...seg,
      count,
    };
  });
}

export function saveSegment(seg: CustomerSegment): CustomerSegment {
  loadCustomersState();
  const nowIso = new Date().toISOString();
  let savedSeg: CustomerSegment;

  if (seg.id && segmentsState.some((x) => x.id === seg.id)) {
    segmentsState = segmentsState.map((x) => (x.id === seg.id ? seg : x));
    savedSeg = seg;
  } else {
    savedSeg = {
      ...seg,
      id: `SEG-${Date.now()}`,
      createdAt: nowIso,
    };
    segmentsState = [savedSeg, ...segmentsState];
  }

  // Propagate API token generation & product discounts to customers matching or assigned to this segment
  if (savedSeg.enableApiAccess || savedSeg.productDiscounts.length > 0) {
    customersState = customersState.map((c) => {
      const isAssigned = (c.segmentIds || []).includes(savedSeg.id);
      const matchesRole =
        savedSeg.roleFilter &&
        savedSeg.roleFilter !== "all" &&
        c.role === savedSeg.roleFilter;

      if (!isAssigned && !matchesRole) return c;

      const nextSegIds = Array.from(
        new Set([...(c.segmentIds || []), savedSeg.id])
      );
      const nextApiEnabled =
        c.apiSettings.apiEnabled || savedSeg.enableApiAccess;
      const nextApiToken =
        nextApiEnabled && !c.apiSettings.apiToken
          ? generateHexApiToken(c.id)
          : c.apiSettings.apiToken;

      return {
        ...c,
        segmentIds: nextSegIds,
        apiSettings: {
          ...c.apiSettings,
          apiEnabled: nextApiEnabled,
          apiToken: nextApiToken,
        },
        wholesaleDiscountPercent:
          savedSeg.defaultDiscountPercent > 0
            ? Math.max(
                c.wholesaleDiscountPercent,
                savedSeg.defaultDiscountPercent
              )
            : c.wholesaleDiscountPercent,
      };
    });
  }

  persistCustomersState();
  return savedSeg;
}

export function deleteSegment(id: string): boolean {
  loadCustomersState();
  segmentsState = segmentsState.filter((s) => s.id !== id);
  customersState = customersState.map((c) => ({
    ...c,
    segmentIds: (c.segmentIds || []).filter((sid) => sid !== id),
  }));
  persistCustomersState();
  return true;
}

export function getCustomerOrders(customerId: string) {
  const customer = getCustomerById(customerId);
  const allOrders = getAdminOrders();
  return allOrders.filter(
    (o) =>
      o.customerId.toLowerCase() === customerId.toLowerCase() ||
      (customer &&
        (o.customerEmail.toLowerCase() === customer.email.toLowerCase() ||
          o.customerName === customer.displayName))
  );
}
