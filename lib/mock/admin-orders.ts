import type {
  AdminOrder,
  AdminOrderStatus,
  FulfillmentMethod,
  FulfillmentRule,
  OrderTimelineEvent,
} from "@/lib/types/admin-orders";

/**
 * SAMPLE DATA ONLY — Mock orders, fulfillment rules & provider dispatch helpers for Admin Orders UI.
 * TODO(BACKEND): Replace each function with authenticated NestJS Admin Orders API calls.
 */

export const ORDER_STATUS_LABELS: Record<AdminOrderStatus, string> = {
  pending_review: "بانتظار المراجعة",
  processing: "قيد التنفيذ",
  completed: "مكتمل",
  rejected: "مرفوض",
  failed: "فاشل",
  cancelled: "ملغي",
  refunded: "مسترد",
};

export const FULFILLMENT_METHOD_LABELS: Record<FulfillmentMethod, string> = {
  manual: "تنفيذ يدوي",
  automatic: "تنفيذ تلقائي (API)",
};

const event = (
  id: string,
  label: string,
  createdAt: string,
  detail?: string,
  tone: OrderTimelineEvent["tone"] = "gold"
): OrderTimelineEvent => ({ id, label, createdAt, detail, tone });

const INITIAL_ORDERS: AdminOrder[] = [
  {
    id: "ORD-9830",
    customerId: "CUS-1042",
    customerName: "محمود سالم",
    customerEmail: "mahmoud.salem@example.com",
    customerPhone: "01012345678",
    customerTier: "GOLD",
    productId: "pubg-global",
    productName: "ببجي موبايل جلوبال (PUBG Mobile Global)",
    productType: "شحن ألعاب فوري",
    category: "الألعاب",
    packageId: "pubg-325",
    packageName: "325 شدة (UC)",
    quantity: 1,
    originalPrice: 245,
    discount: 5,
    finalPrice: 240,
    currency: "ج.م",
    paymentMethod: "محفظة ركن روقان",
    paymentStatus: "paid",
    transactionId: "TX-9830-EGP",
    customerInputs: [
      { key: "player_id", label: "معرف اللاعب (Player ID)", value: "5124899120" },
      { key: "player_name", label: "اسم اللاعب في اللعبة", value: "Rawaqan_King" },
    ],
    fulfillmentMethod: "automatic",
    fulfillmentStatus: "completed",
    status: "completed",
    providerId: "provider-midasbuy",
    providerName: "Midasbuy Direct",
    providerOrderId: "MDB-7782341",
    providerQuantity: 325,
    adminNotes: ["تم التحقق من معرف اللاعب والشحن الفوري عبر Midasbuy API."],
    createdAt: "2026-11-18T12:48:00.000Z",
    updatedAt: "2026-11-18T12:48:18.000Z",
    startedAt: "2026-11-18T12:48:03.000Z",
    completedAt: "2026-11-18T12:48:18.000Z",
    timeline: [
      event("e-9830-1", "تم إنشاء الطلب وخصم الرصيد من محفظة العميل", "2026-11-18T12:48:00.000Z", "240 ج.م", "gold"),
      event("e-9830-2", "تم إرسال الطلب تلقائياً إلى مزود Midasbuy Direct", "2026-11-18T12:48:03.000Z", "المرجع: MDB-7782341", "purple"),
      event("e-9830-3", "تم إتمام الشحن وتأكيد وصول 325 UC لحساب العميل", "2026-11-18T12:48:18.000Z", "زمن التنفيذ: 15 ثانية", "mint"),
    ],
  },
  {
    id: "ORD-9829",
    customerId: "CUS-1088",
    customerName: "أنس الشامي",
    customerEmail: "anas.shami@example.com",
    customerPhone: "01122334455",
    customerTier: "VIP",
    productId: "sahra-chat",
    productName: "سهرة شات — سيرفر P1-Auto",
    productType: "شحن تطبيقات صوتية",
    category: "شحن التطبيقات",
    packageId: "sahra-15000",
    packageName: "15,000 كوينز ذهب",
    quantity: 1,
    originalPrice: 540,
    discount: 30,
    finalPrice: 510,
    currency: "ج.م",
    paymentMethod: "محفظة ركن روقان",
    paymentStatus: "paid",
    transactionId: "TX-9829-EGP",
    customerInputs: [
      { key: "user_uid", label: "معرف المستخدم (UID)", value: "881273901" },
      { key: "server", label: "السيرفر المحدد", value: "P1-Auto (شحن فوري)" },
    ],
    fulfillmentMethod: "automatic",
    fulfillmentStatus: "completed",
    status: "completed",
    providerId: "provider-top1store",
    providerName: "Top1Store",
    providerOrderId: "T1S-992014",
    providerQuantity: 15000,
    adminNotes: [],
    createdAt: "2026-11-18T12:45:00.000Z",
    updatedAt: "2026-11-18T12:45:22.000Z",
    startedAt: "2026-11-18T12:45:04.000Z",
    completedAt: "2026-11-18T12:45:22.000Z",
    timeline: [
      event("e-9829-1", "تم إنشاء الطلب بنجاح", "2026-11-18T12:45:00.000Z", "خصم VIP مطبق", "gold"),
      event("e-9829-2", "تم الإرسال لمزود Top1Store API", "2026-11-18T12:45:04.000Z", "T1S-992014", "purple"),
      event("e-9829-3", "اكتمل تنفيذ الطلب بنجاح", "2026-11-18T12:45:22.000Z", undefined, "mint"),
    ],
  },
  {
    id: "ORD-9827",
    customerId: "CUS-1104",
    customerName: "حسام نبيل",
    customerEmail: "hossam.nabil@example.com",
    customerPhone: "01234567890",
    customerTier: "SILVER",
    productId: "we-home-internet",
    productName: "تجديد باقة WE إنترنت منزلي",
    productType: "خدمات اتصالات وبيانات",
    category: "البيانات والاتصال",
    packageId: "we-140gb",
    packageName: "باقة Super 140GB",
    quantity: 1,
    originalPrice: 190,
    discount: 0,
    finalPrice: 190,
    currency: "ج.م",
    paymentMethod: "محفظة ركن روقان",
    paymentStatus: "paid",
    transactionId: "TX-9827-EGP",
    customerInputs: [
      { key: "landline", label: "الرقم الأرضي شامل كود المحافظة", value: "0233445566" },
      { key: "mobile", label: "رقم الموبايل للتأكيد", value: "01555667788" },
    ],
    fulfillmentMethod: "automatic",
    fulfillmentStatus: "processing",
    status: "processing",
    providerId: "provider-top1store",
    providerName: "بوابة الاتصالات المصرية",
    providerOrderId: "TEL-44109",
    providerQuantity: 1,
    adminNotes: ["جاري انتظار رد تأكيد التجديد من بوابة WE."],
    createdAt: "2026-11-18T12:38:00.000Z",
    updatedAt: "2026-11-18T12:39:10.000Z",
    startedAt: "2026-11-18T12:38:15.000Z",
    timeline: [
      event("e-9827-1", "تم استلام الطلب من العميل", "2026-11-18T12:38:00.000Z", "190 ج.م", "gold"),
      event("e-9827-2", "بدأ التنفيذ وجاري المعالجة لدى المزود", "2026-11-18T12:38:15.000Z", "TEL-44109", "purple"),
    ],
  },
  {
    id: "ORD-9823",
    customerId: "CUS-1150",
    customerName: "روان خالد",
    customerEmail: "rawan.khaled@example.com",
    customerPhone: "01066554433",
    customerTier: "GOLD",
    productId: "tiktok-coins",
    productName: "عملات تيك توك (TikTok Coins)",
    productType: "شحن تطبيقات وبث مباشر",
    category: "شحن التطبيقات",
    packageId: "tiktok-1400",
    packageName: "1,400 عملة تيك توك",
    quantity: 1,
    originalPrice: 780,
    discount: 0,
    finalPrice: 780,
    currency: "ج.م",
    paymentMethod: "محفظة ركن روقان",
    paymentStatus: "paid",
    transactionId: "TX-9823-EGP",
    customerInputs: [
      { key: "tiktok_user", label: "اسم المستخدم (@Username)", value: "@rawa_gaming" },
      { key: "contact_whatsapp", label: "رقم واتساب للتنسيق", value: "+201066554433" },
    ],
    fulfillmentMethod: "manual",
    fulfillmentStatus: "pending_review",
    status: "pending_review",
    providerId: "provider-manual",
    providerName: "التنفيذ اليدوي الداخلي",
    providerQuantity: 1400,
    adminNotes: ["يتطلب مراجعة الحساب من المشرف المناوب قبل التحويل."],
    createdAt: "2026-11-18T12:10:00.000Z",
    updatedAt: "2026-11-18T12:10:00.000Z",
    timeline: [
      event("e-9823-1", "تم إنشاء الطلب وبانتظار مراجعة واعتماد الإدارة", "2026-11-18T12:10:00.000Z", "تنفيذ يدوي", "gold"),
    ],
  },
  {
    id: "ORD-9821",
    customerId: "CUS-1019",
    customerName: "أحمد الديب",
    customerEmail: "ahmed.eldeeb@example.com",
    customerPhone: "01023456789",
    customerTier: "SILVER",
    productId: "pubg-global",
    productName: "ببجي موبايل جلوبال (PUBG Mobile Global)",
    productType: "شحن ألعاب فوري",
    category: "الألعاب",
    packageId: "pubg-660",
    packageName: "660 شدة (UC)",
    quantity: 1,
    originalPrice: 480,
    discount: 0,
    finalPrice: 480,
    currency: "ج.م",
    paymentMethod: "محفظة ركن روقان",
    paymentStatus: "paid",
    transactionId: "TX-9821-EGP",
    customerInputs: [
      { key: "player_id", label: "معرف اللاعب (Player ID)", value: "990011223344" },
    ],
    fulfillmentMethod: "automatic",
    fulfillmentStatus: "failed",
    status: "failed",
    providerId: "provider-midasbuy",
    providerName: "Midasbuy Direct",
    providerQuantity: 660,
    failureReason: "ERR_INVALID_PLAYER_ID: معرف اللاعب غير صحيح أو ينتمي لنسخة كورية/صينية.",
    adminNotes: ["فشل الرد من المزود بسبب خطأ في Player ID المدخل من العميل."],
    createdAt: "2026-11-18T12:02:00.000Z",
    updatedAt: "2026-11-18T12:02:14.000Z",
    startedAt: "2026-11-18T12:02:04.000Z",
    timeline: [
      event("e-9821-1", "تم إنشاء الطلب", "2026-11-18T12:02:00.000Z", "480 ج.م", "gold"),
      event("e-9821-2", "محاولة إرسال للمزود Midasbuy Direct", "2026-11-18T12:02:04.000Z", undefined, "purple"),
      event("e-9821-3", "فشل التنفيذ من المزود الخارجي", "2026-11-18T12:02:14.000Z", "ERR_INVALID_PLAYER_ID", "error"),
    ],
  },
  {
    id: "ORD-9818",
    customerId: "CUS-1074",
    customerName: "عمر فتحي",
    customerEmail: "omar.fathy@example.com",
    customerPhone: "01098765432",
    customerTier: "SILVER",
    productId: "vodafone-topup",
    productName: "شحن رصيد فودافون مصر",
    productType: "خدمات اتصالات وبيانات",
    category: "البيانات والاتصال",
    packageId: "vf-100",
    packageName: "رصيد صافي 100 ج.م",
    quantity: 1,
    originalPrice: 145,
    discount: 0,
    finalPrice: 145,
    currency: "ج.م",
    paymentMethod: "محفظة ركن روقان",
    paymentStatus: "paid",
    transactionId: "TX-9818-EGP",
    customerInputs: [
      { key: "phone_number", label: "رقم هاتف فودافون", value: "01098765432" },
    ],
    fulfillmentMethod: "manual",
    fulfillmentStatus: "pending_review",
    status: "pending_review",
    providerId: "provider-manual",
    providerName: "التنفيذ اليدوي الداخلي",
    providerQuantity: 100,
    adminNotes: ["تأخر مزود الـ API — تم تحويل الطلب لطابور المراجعة اليدوية."],
    createdAt: "2026-11-18T11:45:00.000Z",
    updatedAt: "2026-11-18T11:46:00.000Z",
    timeline: [
      event("e-9818-1", "تم إنشاء الطلب وتحويله للمراجعة اليدوية", "2026-11-18T11:45:00.000Z", "145 ج.م", "gold"),
    ],
  },
  {
    id: "ORD-9805",
    customerId: "CUS-1001",
    customerName: "سارة ممدوح",
    customerEmail: "sara.mamdouh@example.com",
    customerPhone: "01011122233",
    customerTier: "VIP",
    productId: "google-play-us",
    productName: "بطاقة Google Play أمريكي",
    productType: "بطاقة رقمية فورية",
    category: "البطاقات الرقمية",
    packageId: "gplay-25",
    packageName: "بطاقة $25 (US Store)",
    quantity: 1,
    originalPrice: 860,
    discount: 20,
    finalPrice: 840,
    currency: "ج.م",
    paymentMethod: "محفظة ركن روقان",
    paymentStatus: "paid",
    transactionId: "TX-9805-EGP",
    customerInputs: [
      { key: "delivery_email", label: "البريد الإلكتروني لاستلام الكود", value: "sara.mamdouh@example.com" },
    ],
    fulfillmentMethod: "manual",
    fulfillmentStatus: "processing",
    status: "processing",
    providerId: "provider-manual",
    providerName: "المخزون الداخلي للبطاقات",
    providerQuantity: 1,
    adminNotes: ["جاري تزويد المخزون بكود $25 وإرساله للعميلة."],
    createdAt: "2026-11-18T11:15:00.000Z",
    updatedAt: "2026-11-18T11:20:00.000Z",
    startedAt: "2026-11-18T11:20:00.000Z",
    timeline: [
      event("e-9805-1", "تم إنشاء الطلب", "2026-11-18T11:15:00.000Z", "840 ج.م", "gold"),
      event("e-9805-2", "بدأ المشرف بتجهيز كود البطاقة الرقمية", "2026-11-18T11:20:00.000Z", undefined, "purple"),
    ],
  },
  {
    id: "ORD-9794",
    customerId: "CUS-1033",
    customerName: "طارق حسام",
    customerEmail: "tarek.hossam@example.com",
    customerPhone: "01199887766",
    customerTier: "SILVER",
    productId: "pubg-tr",
    productName: "ببجي موبايل (النسخة التركية)",
    productType: "بطاقة رقمية",
    category: "الألعاب",
    packageId: "pubg-tr-325",
    packageName: "كود 325 شدة تركي",
    quantity: 1,
    originalPrice: 215,
    discount: 0,
    finalPrice: 215,
    currency: "ج.م",
    paymentMethod: "محفظة ركن روقان",
    paymentStatus: "paid",
    transactionId: "TX-9794-EGP",
    customerInputs: [
      { key: "account_region", label: "منطقة الحساب", value: "Turkey (TR)" },
    ],
    fulfillmentMethod: "manual",
    fulfillmentStatus: "rejected",
    status: "rejected",
    providerId: "provider-razergold",
    providerName: "RazerGold Global",
    providerQuantity: 1,
    rejectionReason: "الحساب المرفق ليس على المتجر التركي ولا يقبل الأكواد التركية.",
    adminNotes: ["تم رفض الطلب بعد مراجعة بيانات منطقة الحساب."],
    createdAt: "2026-11-18T10:12:00.000Z",
    updatedAt: "2026-11-18T10:18:00.000Z",
    timeline: [
      event("e-9794-1", "تم إنشاء الطلب", "2026-11-18T10:12:00.000Z", "215 ج.م", "gold"),
      event("e-9794-2", "تم رفض الطلب من الإدارة", "2026-11-18T10:18:00.000Z", "عدم توافق منطقة الحساب", "error"),
    ],
  },
  {
    id: "ORD-9788",
    customerId: "CUS-1061",
    customerName: "زياد علاء",
    customerEmail: "ziad.alaa@example.com",
    customerPhone: "01055443322",
    customerTier: "SILVER",
    productId: "free-fire",
    productName: "فري فاير (Free Fire Diamonds)",
    productType: "شحن ألعاب فوري",
    category: "الألعاب",
    packageId: "ff-530",
    packageName: "530 جوهرة فري فاير",
    quantity: 1,
    originalPrice: 235,
    discount: 0,
    finalPrice: 235,
    currency: "ج.م",
    paymentMethod: "محفظة ركن روقان",
    paymentStatus: "refunded",
    transactionId: "TX-9788-EGP",
    customerInputs: [
      { key: "player_id", label: "معرف اللاعب (Player ID)", value: "441209871" },
    ],
    fulfillmentMethod: "automatic",
    fulfillmentStatus: "refunded",
    status: "refunded",
    providerId: "provider-top1store",
    providerName: "Top1Store",
    providerQuantity: 530,
    adminNotes: ["تم استرداد المبلغ لمحفظة العميل بناءً على طلبه قبل اكتمال التنفيذ."],
    createdAt: "2026-11-18T09:30:00.000Z",
    updatedAt: "2026-11-18T09:42:00.000Z",
    timeline: [
      event("e-9788-1", "تم إنشاء الطلب", "2026-11-18T09:30:00.000Z", "235 ج.م", "gold"),
      event("e-9788-2", "تم استرداد قيمة الطلب وإرجاع 235 ج.م إلى محفظة العميل", "2026-11-18T09:42:00.000Z", "استرداد كامل", "purple"),
    ],
  },
  {
    id: "ORD-9780",
    customerId: "CUS-1092",
    customerName: "كريم عادل",
    customerEmail: "karim.adel@example.com",
    customerPhone: "01066778899",
    customerTier: "GOLD",
    productId: "likee-live",
    productName: "لايكي لايف (Likee Live)",
    productType: "شحن تطبيقات صوتية",
    category: "شحن التطبيقات",
    packageId: "likee-1000",
    packageName: "1,000 ماسة لايكي",
    quantity: 2,
    originalPrice: 130,
    discount: 0,
    finalPrice: 130,
    currency: "ج.م",
    paymentMethod: "محفظة ركن روقان",
    paymentStatus: "paid",
    transactionId: "TX-9780-EGP",
    customerInputs: [
      { key: "likee_id", label: "معرف لايكي (Likee ID)", value: "Likee_Karim99" },
    ],
    fulfillmentMethod: "manual",
    fulfillmentStatus: "cancelled",
    status: "cancelled",
    providerId: "provider-manual",
    providerName: "التنفيذ اليدوي الداخلي",
    providerQuantity: 2000,
    adminNotes: ["ألغى العميل الطلب لاستبداله بباقة 5,000 ماسة."],
    createdAt: "2026-11-18T08:15:00.000Z",
    updatedAt: "2026-11-18T08:20:00.000Z",
    timeline: [
      event("e-9780-1", "تم إنشاء الطلب", "2026-11-18T08:15:00.000Z", "130 ج.م", "gold"),
      event("e-9780-2", "تم إلغاء الطلب بناءً على رغبة العميل", "2026-11-18T08:20:00.000Z", undefined, "error"),
    ],
  },
];

const INITIAL_RULES: FulfillmentRule[] = [
  {
    id: "rule-manual-default",
    name: "التنفيذ اليدوي الافتراضي (مراجعة المشرفين)",
    method: "manual",
    retry: true,
    cancellation: true,
    refund: true,
    timeout: 24,
    active: true,
  },
  {
    id: "rule-api-auto",
    name: "التنفيذ التلقائي الفوري عبر المزود (Direct API)",
    method: "automatic",
    retry: true,
    cancellation: false,
    refund: true,
    timeout: 1,
    active: true,
  },
  {
    id: "rule-digital-pins",
    name: "تسليم أكواد البطاقات الرقمية من المخزون",
    method: "automatic",
    retry: false,
    cancellation: false,
    refund: false,
    timeout: 1,
    active: true,
  },
];

let ordersStore: AdminOrder[] = structuredClone(INITIAL_ORDERS);
let rulesStore: FulfillmentRule[] = structuredClone(INITIAL_RULES);

const ALLOWED_TRANSITIONS: Record<AdminOrderStatus, AdminOrderStatus[]> = {
  pending_review: ["processing", "completed", "rejected", "cancelled"],
  processing: ["completed", "failed", "cancelled"],
  completed: ["refunded"],
  rejected: ["processing", "refunded"],
  failed: ["processing", "refunded"],
  cancelled: ["refunded"],
  refunded: [],
};

export function getAdminOrders(): AdminOrder[] {
  return structuredClone(ordersStore);
}

export function getAdminOrderById(id: string): AdminOrder | undefined {
  const cleanId = decodeURIComponent(id).replace(/^#/, "");
  const found = ordersStore.find(
    (o) => o.id.toLowerCase() === cleanId.toLowerCase()
  );
  return found ? structuredClone(found) : undefined;
}

export function getAdminOrderCounts(): Record<AdminOrderStatus, number> {
  const counts: Record<AdminOrderStatus, number> = {
    pending_review: 0,
    processing: 0,
    completed: 0,
    rejected: 0,
    failed: 0,
    cancelled: 0,
    refunded: 0,
  };
  for (const order of ordersStore) {
    counts[order.status] = (counts[order.status] || 0) + 1;
  }
  return counts;
}

export function canTransitionOrder(
  order: AdminOrder,
  next: AdminOrderStatus
): boolean {
  return ALLOWED_TRANSITIONS[order.status]?.includes(next) ?? false;
}

export async function syncAdminOrders(): Promise<AdminOrder[]> {
  // TODO(BACKEND): GET /api/admin/orders
  return structuredClone(ordersStore);
}

export function transitionAdminOrder(
  id: string,
  next: AdminOrderStatus,
  detail?: string
): boolean {
  // TODO(BACKEND): PATCH /api/admin/orders/:id/status
  const target = ordersStore.find((o) => o.id === id);
  if (!target || !canTransitionOrder(target, next)) return false;

  const now = new Date().toISOString();
  target.status = next;
  target.fulfillmentStatus = next;
  target.updatedAt = now;

  if (next === "refunded") {
    target.paymentStatus = "refunded";
  }
  if (next === "processing") {
    target.startedAt = now;
  }
  if (next === "completed") {
    target.completedAt = now;
    target.failureReason = undefined;
  }
  if (next === "failed") {
    target.failureReason = detail || "تعذر إتمام التنفيذ لدى المزود.";
  }
  if (next === "rejected") {
    target.rejectionReason = detail || "تم رفض الطلب من قبل الإدارة.";
  }

  const tone: OrderTimelineEvent["tone"] =
    next === "completed"
      ? "mint"
      : next === "failed" || next === "rejected" || next === "cancelled"
        ? "error"
        : next === "processing"
          ? "purple"
          : "gold";

  target.timeline.push(
    event(
      `${id}-${Date.now()}`,
      `تم تحديث حالة الطلب إلى (${ORDER_STATUS_LABELS[next]})`,
      now,
      detail,
      tone
    )
  );

  return true;
}

export function addAdminOrderNote(id: string, note: string): boolean {
  // TODO(BACKEND): POST /api/admin/orders/:id/notes
  const target = ordersStore.find((o) => o.id === id);
  const clean = note.trim();
  if (!target || !clean) return false;

  const now = new Date().toISOString();
  target.adminNotes.push(clean);
  target.updatedAt = now;
  target.timeline.push(
    event(`${id}-note-${Date.now()}`, "تمت إضافة ملاحظة إدارية داخلية", now, clean, "gold")
  );
  return true;
}

export async function dispatchAdminOrderViaProvider(
  id: string,
  overrideQuantity?: number
): Promise<{
  ok: boolean;
  providerOrderId: string;
  status: AdminOrderStatus;
  message: string;
}> {
  // TODO(BACKEND): POST /api/admin/orders/:id/dispatch-provider
  const target = ordersStore.find((o) => o.id === id);
  if (!target) {
    throw new Error("الطلب غير موجود في النظام.");
  }

  const now = new Date().toISOString();
  const qty = overrideQuantity && overrideQuantity > 0 ? overrideQuantity : target.providerQuantity || target.quantity;
  const providerOrderId = `API-${Math.floor(100000 + Math.random() * 900000)}`;

  target.providerQuantity = qty;
  target.providerOrderId = providerOrderId;
  target.status = "processing";
  target.fulfillmentStatus = "processing";
  target.failureReason = undefined;
  target.startedAt = now;
  target.updatedAt = now;

  target.timeline.push(
    event(
      `${id}-dispatch-${Date.now()}`,
      `تم إرسال الطلب للتنفيذ عبر ${target.providerName || "مزود الـ API"}`,
      now,
      `رقم مرجع المزود: ${providerOrderId} • الكمية: ${qty}`,
      "purple"
    )
  );

  return {
    ok: true,
    providerOrderId,
    status: target.status,
    message: `تم إرسال الطلب للمزود بنجاح (${providerOrderId}) — الكمية: ${qty}`,
  };
}

export async function syncAdminOrderStatusViaProvider(id: string): Promise<{
  ok: boolean;
  providerStatus: string;
  status: AdminOrderStatus;
  message: string;
}> {
  // TODO(BACKEND): POST /api/admin/orders/:id/sync-provider-status
  const target = ordersStore.find((o) => o.id === id);
  if (!target) {
    throw new Error("الطلب غير موجود.");
  }

  const now = new Date().toISOString();
  if (target.status === "processing") {
    target.status = "completed";
    target.fulfillmentStatus = "completed";
    target.completedAt = now;
    target.updatedAt = now;
    target.timeline.push(
      event(
        `${id}-sync-${Date.now()}`,
        `تم فحص الحالة من المزود (${target.providerName || "API"}): مكتمل بنجاح`,
        now,
        target.providerOrderId ? `المرجع: ${target.providerOrderId}` : undefined,
        "mint"
      )
    );
  }

  return {
    ok: true,
    providerStatus: ORDER_STATUS_LABELS[target.status],
    status: target.status,
    message: `تمت مزامنة حالة الطلب من المزود: ${ORDER_STATUS_LABELS[target.status]}`,
  };
}

export function getAdminFulfillmentRules(): FulfillmentRule[] {
  return structuredClone(rulesStore);
}

export function saveAdminFulfillmentRule(
  rule: Omit<FulfillmentRule, "id"> & { id?: string }
): FulfillmentRule {
  // TODO(BACKEND): POST/PUT /api/admin/orders/rules
  const saved: FulfillmentRule = {
    ...rule,
    id: rule.id?.trim() ? rule.id : `rule-${Date.now().toString(36)}`,
  };

  if (rule.id && rulesStore.some((r) => r.id === rule.id)) {
    rulesStore = rulesStore.map((r) => (r.id === saved.id ? saved : r));
  } else {
    rulesStore = [...rulesStore, saved];
  }
  return structuredClone(saved);
}

export function deleteAdminFulfillmentRule(id: string): void {
  // TODO(BACKEND): DELETE /api/admin/orders/rules/:id
  rulesStore = rulesStore.filter((r) => r.id !== id);
}
