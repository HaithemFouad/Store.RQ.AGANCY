/**
 * Admin Overview Dashboard Types, Mock Data & Future API Integration Points.
 * TODO(BACKEND): Replace each `fetchAdmin*` function with real authenticated admin API calls.
 */

export type AdminDateRange =
  | "today"
  | "7days"
  | "30days"
  | "this_month"
  | "custom";

export type OrderStatusType =
  | "pending"
  | "in_progress"
  | "completed"
  | "failed"
  | "cancelled"
  | "refunded";

export interface AdminNavItem {
  id: string;
  label: string;
  icon: string;
  href: string;
  enabled: boolean;
  badgeCount?: number;
  badgeTone?: "gold" | "mint" | "error";
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    id: "overview",
    label: "الرئيسية",
    icon: "grid_view",
    href: "/admin",
    enabled: true,
  },
  {
    id: "orders",
    label: "الطلبات",
    icon: "shopping_bag",
    href: "/admin/orders",
    enabled: true,
  },
  {
    id: "deposits",
    label: "الإيداعات",
    icon: "account_balance_wallet",
    href: "/admin/deposits",
    enabled: true,
  },
  {
    id: "store",
    label: "المتجر",
    icon: "storefront",
    href: "/admin/store",
    enabled: true,
  },
  {
    id: "all-products",
    label: "إدارة المنتجات",
    icon: "inventory_2",
    href: "/admin/store/products",
    enabled: true,
  },
  {
    id: "add-product",
    label: "إضافة منتج",
    icon: "add_box",
    href: "/admin/store/products/new",
    enabled: true,
  },
  {
    id: "banners",
    label: "البانرات",
    icon: "view_carousel",
    href: "/admin/banners",
    enabled: true,
  },
  {
    id: "currencies",
    label: "الأسعار الإضافية",
    icon: "currency_exchange",
    href: "/admin/currencies",
    enabled: true,
  },
  {
    id: "provider",
    label: "مزودو الخدمات",
    icon: "hub",
    href: "/admin/provider",
    enabled: true,
  },
  {
    id: "users",
    label: "المستخدمون",
    icon: "group",
    href: "/admin/customers",
    enabled: true,
  },
  {
    id: "wallets",
    label: "المحافظ والحركات",
    icon: "receipt_long",
    href: "/admin/wallets",
    enabled: true,
  },
  {
    id: "payment-methods",
    label: "وسائل الدفع (Studio)",
    icon: "payments",
    href: "/admin/payment-methods",
    enabled: true,
  },
  {
    id: "admin-users",
    label: "المستخدمون الإداريون",
    icon: "admin_panel_settings",
    href: "/admin/admin-users",
    enabled: true,
  },
  {
    id: "roles-permissions",
    label: "الأدوار والصلاحيات",
    icon: "key",
    href: "/admin/roles-permissions",
    enabled: true,
  },
  {
    id: "verification",
    label: "التحقق من الهوية",
    icon: "verified_user",
    href: "/admin/verification",
    enabled: true,
  },
  {
    id: "levels",
    label: "المستويات والمكافآت",
    icon: "military_tech",
    href: "/admin/levels",
    enabled: true,
  },
  {
    id: "reports",
    label: "التقارير",
    icon: "analytics",
    href: "/admin/reports",
    enabled: true,
  },
  {
    id: "settings",
    label: "الإعدادات",
    icon: "settings",
    href: "/admin/settings",
    enabled: false,
  },
];

export interface AdminOverviewKpis {
  totalSalesEgp: number;
  salesDeltaPct: string;
  netProfitEgp: number;
  profitDeltaPct: string;
  profitMarginPct: number;
  ordersCount: number;
  ordersDeltaText: string;
  completedOrders: number;
  completedRatePct: string;
  inProgressOrders: number;
  failedOrders: number;
  failedDeltaText: string;
  pendingDepositsCount: number;
  pendingDepositsValueEgp: number;
  newCustomers: number;
  newCustomersDeltaPct: string;
  avgOrderValueEgp: number;
  avgOrderDeltaPct: string;
  totalWalletsBalanceEgp: number;
}

export interface TimeSeriesPoint {
  label: string;
  sales: number;
  previousSales: number;
  profit: number;
  orders: number;
}

export interface OrderStatusSlice {
  status: OrderStatusType;
  label: string;
  count: number;
  color: string;
}

export interface SectionSalesItem {
  id: string;
  label: string;
  icon: string;
  amountEgp: number;
  sharePct: number;
  barClass: string;
  textClass: string;
}

export interface DepositMethodItem {
  id: string;
  label: string;
  amountEgp: number;
  sharePct: number;
  colorClass: string;
}

export interface AttentionOrderRow {
  orderId: string;
  productName: string;
  customerName: string;
  customerMeta: string;
  amountEgp: number;
  issueLabel: string;
  issueTone: "error" | "pending";
  issueIcon: string;
  sinceText: string;
  primaryActionLabel: string;
}

export interface PendingDepositRow {
  depositId: string;
  depositNumber?: string | null;
  customerName: string;
  methodSubtitle: string;
  methodName: string;
  amountEgp: number;
  sinceText: string;
  referenceCode: string;
}

export interface RecentOrderRow {
  orderId: string;
  productName: string;
  productMeta: string;
  customerName: string;
  dateTime: string;
  amountEgp: number;
  source: string;
  deliveryMethod: string;
  status: OrderStatusType;
}

export interface TopProductRow {
  id: string;
  name: string;
  category: string;
  ordersCount: number;
  revenueEgp: number;
}

export interface TopCustomerRow {
  id: string;
  name: string;
  tier: "VIP" | "GOLD" | "SILVER";
  ordersCount: number;
  totalSpentEgp: number;
}

export interface CustomerLevelDistribution {
  tier: "SILVER" | "GOLD" | "VIP";
  labelAr: string;
  usersCount: number;
  sharePct: number;
  color: string;
}

export interface ProviderStatusItem {
  id: string;
  name: string;
  category: string;
  latencyMs: number;
  status: "online" | "degraded";
}

export interface AdminActivityItem {
  id: string;
  title: string;
  timeText: string;
  tone: "mint" | "gold" | "error";
  icon: string;
}

export const KPI_BY_RANGE: Record<AdminDateRange, AdminOverviewKpis> = {
  today: {
    totalSalesEgp: 24850,
    salesDeltaPct: "+11.2%",
    netProfitEgp: 2180,
    profitDeltaPct: "+9.4%",
    profitMarginPct: 8.8,
    ordersCount: 148,
    ordersDeltaText: "+14% عن أمس",
    completedOrders: 139,
    completedRatePct: "93.9%",
    inProgressOrders: 6,
    failedOrders: 3,
    failedDeltaText: "-0.8% تحسن ملحوظ",
    pendingDepositsCount: 5,
    pendingDepositsValueEgp: 14800,
    newCustomers: 28,
    newCustomersDeltaPct: "+16.5%",
    avgOrderValueEgp: 167.9,
    avgOrderDeltaPct: "+3.2%",
    totalWalletsBalanceEgp: 186400,
  },
  "7days": {
    totalSalesEgp: 168400,
    salesDeltaPct: "+15.1%",
    netProfitEgp: 14480,
    profitDeltaPct: "+12.8%",
    profitMarginPct: 8.6,
    ordersCount: 985,
    ordersDeltaText: "+10.4% هذا الأسبوع",
    completedOrders: 922,
    completedRatePct: "93.6%",
    inProgressOrders: 41,
    failedOrders: 22,
    failedDeltaText: "-1.1% تحسن ملحوظ",
    pendingDepositsCount: 5,
    pendingDepositsValueEgp: 14800,
    newCustomers: 146,
    newCustomersDeltaPct: "+19.4%",
    avgOrderValueEgp: 171.0,
    avgOrderDeltaPct: "+4.8%",
    totalWalletsBalanceEgp: 186400,
  },
  "30days": {
    totalSalesEgp: 485250,
    salesDeltaPct: "+18.4%",
    netProfitEgp: 41246,
    profitDeltaPct: "+14.2%",
    profitMarginPct: 8.5,
    ordersCount: 2840,
    ordersDeltaText: "+12.1% هذا الشهر",
    completedOrders: 2654,
    completedRatePct: "93.4%",
    inProgressOrders: 118,
    failedOrders: 68,
    failedDeltaText: "-1.5% تحسن ملحوظ",
    pendingDepositsCount: 5,
    pendingDepositsValueEgp: 14800,
    newCustomers: 432,
    newCustomersDeltaPct: "+22.8%",
    avgOrderValueEgp: 170.8,
    avgOrderDeltaPct: "+5.6%",
    totalWalletsBalanceEgp: 186400,
  },
  this_month: {
    totalSalesEgp: 392100,
    salesDeltaPct: "+16.2%",
    netProfitEgp: 33328,
    profitDeltaPct: "+13.0%",
    profitMarginPct: 8.5,
    ordersCount: 2295,
    ordersDeltaText: "+11.5% منذ بداية الشهر",
    completedOrders: 2145,
    completedRatePct: "93.5%",
    inProgressOrders: 96,
    failedOrders: 54,
    failedDeltaText: "-1.2% تحسن ملحوظ",
    pendingDepositsCount: 5,
    pendingDepositsValueEgp: 14800,
    newCustomers: 348,
    newCustomersDeltaPct: "+20.1%",
    avgOrderValueEgp: 170.8,
    avgOrderDeltaPct: "+4.9%",
    totalWalletsBalanceEgp: 186400,
  },
  custom: {
    totalSalesEgp: 485250,
    salesDeltaPct: "+18.4%",
    netProfitEgp: 41246,
    profitDeltaPct: "+14.2%",
    profitMarginPct: 8.5,
    ordersCount: 2840,
    ordersDeltaText: "+12.1% للفترة المحددة",
    completedOrders: 2654,
    completedRatePct: "93.4%",
    inProgressOrders: 118,
    failedOrders: 68,
    failedDeltaText: "-1.5% تحسن ملحوظ",
    pendingDepositsCount: 5,
    pendingDepositsValueEgp: 14800,
    newCustomers: 432,
    newCustomersDeltaPct: "+22.8%",
    avgOrderValueEgp: 170.8,
    avgOrderDeltaPct: "+5.6%",
    totalWalletsBalanceEgp: 186400,
  },
};

export const TIME_SERIES_DATA: Record<
  "daily" | "weekly" | "monthly",
  TimeSeriesPoint[]
> = {
  daily: [
    { label: "08:00", sales: 2400, previousSales: 1900, profit: 210, orders: 14 },
    { label: "10:00", sales: 3800, previousSales: 3100, profit: 330, orders: 22 },
    { label: "12:00", sales: 5200, previousSales: 4600, profit: 455, orders: 31 },
    { label: "14:00", sales: 6900, previousSales: 5200, profit: 590, orders: 40 },
    { label: "16:00", sales: 8100, previousSales: 6800, profit: 710, orders: 48 },
    { label: "18:00", sales: 9400, previousSales: 7900, profit: 820, orders: 56 },
    { label: "20:00", sales: 11200, previousSales: 8800, profit: 960, orders: 64 },
  ],
  weekly: [
    { label: "السبت", sales: 48200, previousSales: 41000, profit: 4097, orders: 284 },
    { label: "الأحد", sales: 64100, previousSales: 53000, profit: 5448, orders: 378 },
    { label: "الإثنين", sales: 59300, previousSales: 58200, profit: 5040, orders: 345 },
    { label: "الثلاثاء", sales: 74800, previousSales: 61500, profit: 6358, orders: 438 },
    { label: "الأربعاء", sales: 71400, previousSales: 64000, profit: 6069, orders: 418 },
    { label: "الخميس", sales: 85050, previousSales: 69300, profit: 7229, orders: 495 },
    { label: "الجمعة (اليوم)", sales: 82400, previousSales: 63000, profit: 7005, orders: 482 },
  ],
  monthly: [
    { label: "الأسبوع 1", sales: 98400, previousSales: 84000, profit: 8364, orders: 580 },
    { label: "الأسبوع 2", sales: 114200, previousSales: 96000, profit: 9707, orders: 670 },
    { label: "الأسبوع 3", sales: 129500, previousSales: 112000, profit: 11007, orders: 755 },
    { label: "الأسبوع 4", sales: 143150, previousSales: 118000, profit: 12168, orders: 835 },
  ],
};

export const ORDERS_BY_STATUS_DATA: OrderStatusSlice[] = [
  { status: "completed", label: "مكتمل", count: 2654, color: "#00C978" },
  { status: "in_progress", label: "قيد التنفيذ", count: 118, color: "#8B5CF6" },
  { status: "pending", label: "قيد الانتظار", count: 42, color: "#F5B942" },
  { status: "failed", label: "فشل", count: 48, color: "#EF4444" },
  { status: "cancelled", label: "ملغي", count: 15, color: "#94A3B8" },
  { status: "refunded", label: "مسترد", count: 5, color: "#EC4899" },
];

export const SALES_BY_SECTION_DATA: SectionSalesItem[] = [
  {
    id: "games",
    label: "شحن الألعاب المباشر (PUBG, FreeFire...)",
    icon: "sports_esports",
    amountEgp: 245000,
    sharePct: 50.5,
    barClass: "bg-primary-container shadow-[0_0_10px_#ffc400]",
    textClass: "text-primary-container",
  },
  {
    id: "digital-cards",
    label: "البطاقات الرقمية وأكواد المتاجر",
    icon: "card_membership",
    amountEgp: 165250,
    sharePct: 34.0,
    barClass: "bg-tertiary shadow-[0_0_10px_#95ffbc]",
    textClass: "text-tertiary",
  },
  {
    id: "telecom",
    label: "خدمات الرصيد والبيانات والاتصال",
    icon: "wifi",
    amountEgp: 75000,
    sharePct: 15.5,
    barClass: "bg-secondary",
    textClass: "text-secondary",
  },
];

export const DEPOSITS_BY_METHOD_DATA: DepositMethodItem[] = [
  {
    id: "vodafone",
    label: "فودافون كاش مصر (Vodafone Cash)",
    amountEgp: 112000,
    sharePct: 60,
    colorClass: "bg-error",
  },
  {
    id: "instapay",
    label: "إنستاباي مصر (InstaPay IPN)",
    amountEgp: 56000,
    sharePct: 30,
    colorClass: "bg-secondary",
  },
  {
    id: "usdt",
    label: "العملات الرقمية (USDT TRC20)",
    amountEgp: 18400,
    sharePct: 10,
    colorClass: "bg-tertiary",
  },
];

export const ATTENTION_ORDERS_DATA: AttentionOrderRow[] = [
  {
    orderId: "#ORD-9821",
    productName: "PUBG Mobile 660 UC",
    customerName: "أحمد الديب",
    customerMeta: "01023456789",
    amountEgp: 480,
    issueLabel: "خطأ ID اللاعب",
    issueTone: "error",
    issueIcon: "warning",
    sinceText: "8 دقائق",
    primaryActionLabel: "إعادة المحاولة",
  },
  {
    orderId: "#ORD-9818",
    productName: "فودافون رصيد 100 ج.م",
    customerName: "عمر فتحي",
    customerMeta: "01098765432",
    amountEgp: 100,
    issueLabel: "تأخر مزود الـ API",
    issueTone: "pending",
    issueIcon: "schedule",
    sinceText: "22 دقيقة",
    primaryActionLabel: "تنفيذ يدوي",
  },
  {
    orderId: "#ORD-9805",
    productName: "Google Play $25 (US)",
    customerName: "سارة ممدوح",
    customerMeta: "VIP Member",
    amountEgp: 840,
    issueLabel: "نفاد المخزون المؤقت",
    issueTone: "error",
    issueIcon: "inventory_2",
    sinceText: "45 دقيقة",
    primaryActionLabel: "إدخال كود",
  },
];

export const PENDING_DEPOSITS_DATA: PendingDepositRow[] = [
  {
    depositId: "#DEP-5421",
    customerName: "يوسف الكردي",
    methodSubtitle: "فودافون كاش • محول من 01011223344",
    methodName: "فودافون كاش",
    amountEgp: 1500,
    sinceText: "منذ 10 دقائق (14:32)",
    referenceCode: "VF-TX-9988221",
  },
  {
    depositId: "#DEP-5420",
    customerName: "محمد عبد الرحيم",
    methodSubtitle: "إنستاباي InstaPay • مرجع IPN-88741",
    methodName: "إنستاباي InstaPay",
    amountEgp: 3200,
    sinceText: "منذ 27 دقيقة (14:15)",
    referenceCode: "IPN-REF-88741-EG",
  },
  {
    depositId: "#DEP-5418",
    customerName: "كريم عادل",
    methodSubtitle: "فودافون كاش • محول من 01066778899",
    methodName: "فودافون كاش",
    amountEgp: 500,
    sinceText: "منذ 52 دقيقة (13:50)",
    referenceCode: "VF-TX-5511223",
  },
];

export const RECENT_ORDERS_DATA: RecentOrderRow[] = [
  {
    orderId: "#ORD-9830",
    productName: "PUBG Mobile 325 UC",
    productMeta: "Player ID: 5124899120",
    customerName: "محمود سالم",
    dateTime: "اليوم 14:48",
    amountEgp: 240,
    source: "API مزود",
    deliveryMethod: "آلي فوري",
    status: "completed",
  },
  {
    orderId: "#ORD-9829",
    productName: "فري فاير 1080 جوهرة",
    productMeta: "Player ID: 881273901",
    customerName: "أنس الشامي",
    dateTime: "اليوم 14:45",
    amountEgp: 510,
    source: "API مزود",
    deliveryMethod: "آلي فوري",
    status: "completed",
  },
  {
    orderId: "#ORD-9828",
    productName: "بطاقة Google Play $10",
    productMeta: "كود رقمي أمريكي",
    customerName: "طارق حسام",
    dateTime: "اليوم 14:40",
    amountEgp: 340,
    source: "المخزون الداخلي",
    deliveryMethod: "بريد إلكتروني",
    status: "completed",
  },
  {
    orderId: "#ORD-9827",
    productName: "تجديد باقة WE إنترنت منزلي 140GB",
    productMeta: "الرقم الأرضي: 0233445566",
    customerName: "حسام نبيل",
    dateTime: "اليوم 14:38",
    amountEgp: 190,
    source: "بوابة الاتصالات",
    deliveryMethod: "معالجة API",
    status: "in_progress",
  },
  {
    orderId: "#ORD-9826",
    productName: "Apple iTunes $15 (US)",
    productMeta: "بطاقة رقمية",
    customerName: "مروان العمدة",
    dateTime: "اليوم 14:30",
    amountEgp: 515,
    source: "المخزون الداخلي",
    deliveryMethod: "بريد إلكتروني",
    status: "completed",
  },
  {
    orderId: "#ORD-9825",
    productName: "Roblox 800 Robux",
    productMeta: "كود بطاقة شحن",
    customerName: "زياد علاء",
    dateTime: "اليوم 14:24",
    amountEgp: 360,
    source: "المخزون الداخلي",
    deliveryMethod: "آلي فوري",
    status: "completed",
  },
  {
    orderId: "#ORD-9824",
    productName: "PlayStation Store $20 (US)",
    productMeta: "كود ستور بلايستيشن",
    customerName: "بلال الشريف",
    dateTime: "اليوم 14:18",
    amountEgp: 690,
    source: "المخزون الداخلي",
    deliveryMethod: "رسالة SMS",
    status: "completed",
  },
  {
    orderId: "#ORD-9823",
    productName: "TikTok Coins 1,400 عملة",
    productMeta: "Username: @rawa_gaming",
    customerName: "روان خالد",
    dateTime: "اليوم 14:10",
    amountEgp: 780,
    source: "تنفيذ يدوي",
    deliveryMethod: "بانتظار المشرف",
    status: "pending",
  },
];

export const TOP_SELLING_PRODUCTS: TopProductRow[] = [
  {
    id: "tp-1",
    name: "PUBG Mobile 660 UC",
    category: "الألعاب",
    ordersCount: 612,
    revenueEgp: 148900,
  },
  {
    id: "tp-2",
    name: "Google Play $10 (US)",
    category: "البطاقات الرقمية",
    ordersCount: 428,
    revenueEgp: 112400,
  },
  {
    id: "tp-3",
    name: "سهرة شات — سيرفر P1-Auto",
    category: "شحن التطبيقات",
    ordersCount: 389,
    revenueEgp: 84200,
  },
  {
    id: "tp-4",
    name: "فودافون رصيد وكاش باك",
    category: "البيانات والاتصال",
    ordersCount: 310,
    revenueEgp: 54100,
  },
  {
    id: "tp-5",
    name: "Free Fire 1080 Diamonds",
    category: "الألعاب",
    ordersCount: 274,
    revenueEgp: 49350,
  },
];

export const TOP_CUSTOMERS_DATA: TopCustomerRow[] = [
  {
    id: "cu-1",
    name: "سارة ممدوح",
    tier: "VIP",
    ordersCount: 84,
    totalSpentEgp: 62400,
  },
  {
    id: "cu-2",
    name: "محمد عبد الرحيم",
    tier: "VIP",
    ordersCount: 69,
    totalSpentEgp: 51800,
  },
  {
    id: "cu-3",
    name: "يوسف الكردي",
    tier: "GOLD",
    ordersCount: 52,
    totalSpentEgp: 38250,
  },
  {
    id: "cu-4",
    name: "طارق حسام",
    tier: "SILVER",
    ordersCount: 31,
    totalSpentEgp: 19400,
  },
];

export const CUSTOMER_LEVELS_DISTRIBUTION: CustomerLevelDistribution[] = [
  {
    tier: "SILVER",
    labelAr: "الفضية (SILVER)",
    usersCount: 1420,
    sharePct: 68,
    color: "#d4bcf5",
  },
  {
    tier: "GOLD",
    labelAr: "الذهبية (GOLD)",
    usersCount: 485,
    sharePct: 23,
    color: "#ffc400",
  },
  {
    tier: "VIP",
    labelAr: "الملكية (VIP)",
    usersCount: 185,
    sharePct: 9,
    color: "#00C978",
  },
];

export const PROVIDER_STATUS_PLACEHOLDERS: ProviderStatusItem[] = [
  {
    id: "prov-1",
    name: "بوابة شحن الألعاب (Direct API)",
    category: "PUBG / FreeFire",
    latencyMs: 140,
    status: "online",
  },
  {
    id: "prov-2",
    name: "مزود البطاقات الرقمية العالمي",
    category: "Google / iTunes / PSN",
    latencyMs: 210,
    status: "online",
  },
  {
    id: "prov-3",
    name: "بوابة شبكات الاتصالات المصرية",
    category: "VF / Orange / ET / WE",
    latencyMs: 490,
    status: "degraded",
  },
];

export const RECENT_ACTIVITY_FEED: AdminActivityItem[] = [
  {
    id: "act-1",
    title: "تم تنفيذ طلب #ORD-9830 (PUBG 325 UC) آلياً",
    timeText: "منذ دقيقتين",
    tone: "mint",
    icon: "bolt",
  },
  {
    id: "act-2",
    title: "طلب إيداع جديد #DEP-5421 بقيمة 1,500 ج.م قيد المراجعة",
    timeText: "منذ 10 دقائق",
    tone: "gold",
    icon: "account_balance_wallet",
  },
  {
    id: "act-3",
    title: "تعثر الطلب #ORD-9821 بسبب خطأ في Player ID",
    timeText: "منذ 8 دقائق",
    tone: "error",
    icon: "warning",
  },
  {
    id: "act-4",
    title: "ترقية العميل يوسف الكردي إلى العضوية الذهبية GOLD",
    timeText: "منذ 34 دقيقة",
    tone: "gold",
    icon: "military_tech",
  },
];

/**
 * Future Backend Service Integration Placeholders
 * TODO(BACKEND): Connect each loader below to its corresponding REST / RPC endpoint.
 */
export async function fetchAdminOverviewKpis(
  range: AdminDateRange
): Promise<AdminOverviewKpis> {
  return KPI_BY_RANGE[range];
}

export async function fetchAdminTimeSeries(
  granularity: "daily" | "weekly" | "monthly"
): Promise<TimeSeriesPoint[]> {
  return TIME_SERIES_DATA[granularity];
}
