"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { USER_ROUTES } from "@/data/user-data";

type OrderStatusFilter = "all" | "accepted" | "pending" | "rejected" | "changed";
type OrderSourceFilter = "all" | "api" | "manual";

interface OrderRecord {
  id: string;
  orderNumber: string;
  appName: string;
  packageName: string;
  status: Exclude<OrderStatusFilter, "all" | "changed">;
  statusLabel: string;
  source: Exclude<OrderSourceFilter, "all">;
  sourceLabel: string;
  playerUid: string;
  playerName: string;
  timestamp: string;
  executionTimeText: string;
  totalPriceText: string;
  quantityText: string;
  imageUrl: string;
  serverRef: string;
  walletBefore: string;
  walletAfter: string;
  pinOrNoteLabel: string;
  pinOrNoteValue: string;
  rejectionReason?: string;
  refundTxnId?: string;
}

/**
 * Digital Purchases & Orders History (Matching Stitch reference `_7/code.html`).
 * TODO(BACKEND): Replace `ORDER_RECORDS` with `ordersService.listUserOrders()` API call.
 */
const ORDER_RECORDS: OrderRecord[] = [
  {
    id: "ord-1",
    orderNumber: "ORD-984255",
    appName: "سهرة شات (Sahra Chat)",
    packageName: "باقة كوينز ذهبية P1 - شحن مباشر",
    status: "accepted",
    statusLabel: "مقبول ومكتمل",
    source: "api",
    sourceLabel: "API آلي",
    playerUid: "88219402",
    playerName: "Roqan_King99",
    timestamp: "اليوم، 02:45 م",
    executionTimeText: "تم التنفيذ في 14 ثانية",
    totalPriceText: "109.96 ج.م",
    quantityText: "10,000 كوينز",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuDQ8w_4H2H7X6m1jP6r_wE8kU9T0x1_Q8n1vX9F3B2c6G5d4S7a2J8l0K9p3M4w6N5v1B8z2C7x9V0b3N4m5L6k7J8h9G0f1D2s3A4q5W6e7R8t9Y0u1I2o3P4",
    serverRef: "API-SAHRA-992817263",
    walletBefore: "110.86 ج.م",
    walletAfter: "0.90 ج.م",
    pinOrNoteLabel: "كود التأكيد الفوري (PIN / Token):",
    pinOrNoteValue: "PIN-SH-8841-9920-X7",
  },
  {
    id: "ord-2",
    orderNumber: "ORD-984210",
    appName: "سول ستار (Soul Star)",
    packageName: "باقة 1,500 كريستالة ملكية",
    status: "accepted",
    statusLabel: "مقبول ومكتمل",
    source: "api",
    sourceLabel: "API آلي",
    playerUid: "55109284",
    playerName: "VIP_Gamer_EG",
    timestamp: "24 أكتوبر 2024 - 09:12 م",
    executionTimeText: "تم التنفيذ في 19 ثانية",
    totalPriceText: "248.60 ج.م",
    quantityText: "1,500 كريستالة",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuB9kL2m1N4v5C8x7Z0q3W6e9R2t5Y8u1I4o7P0a3S6d9F2g5H8j1K4l7M0n3B6v9C2x5Z8q1W4e7R0t3Y6u9I2o5P8a1S4d7F0g3H6j9K2l5M8n1B4v7C0x3Z6",
    serverRef: "API-SOUL-77419283",
    walletBefore: "359.46 ج.م",
    walletAfter: "110.86 ج.م",
    pinOrNoteLabel: "مرجع الشحن المباشر:",
    pinOrNoteValue: "DIRECT-TOPUP-55109284",
  },
  {
    id: "ord-3",
    orderNumber: "ORD-984180",
    appName: "سهرة شات (Sahra Chat)",
    packageName: "شحن سيرفر P3-Auto السريع",
    status: "accepted",
    statusLabel: "مقبول ومكتمل",
    source: "api",
    sourceLabel: "API آلي",
    playerUid: "88219402",
    playerName: "Roqan_King99",
    timestamp: "23 أكتوبر 2024 - 06:15 م",
    executionTimeText: "تم التنفيذ في 11 ثانية",
    totalPriceText: "488.72 ج.م",
    quantityText: "45,000 كوينز",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuDQ8w_4H2H7X6m1jP6r_wE8kU9T0x1_Q8n1vX9F3B2c6G5d4S7a2J8l0K9p3M4w6N5v1B8z2C7x9V0b3N4m5L6k7J8h9G0f1D2s3A4q5W6e7R8t9Y0u1I2o3P4",
    serverRef: "API-SAHRA-66192837",
    walletBefore: "629.46 ج.م",
    walletAfter: "140.74 ج.م",
    pinOrNoteLabel: "كود العملية السحابية:",
    pinOrNoteValue: "CLOUD-P3-9910283",
  },
  {
    id: "ord-4",
    orderNumber: "ORD-983995",
    appName: "سهرة شات VIP (Sahra Chat VIP)",
    packageName: "ترقية شارة كبار الشخصيات VIP + كوينز",
    status: "pending",
    statusLabel: "قيد التنفيذ",
    source: "manual",
    sourceLabel: "يدوي / مباشر",
    playerUid: "88219402",
    playerName: "Roqan_King99",
    timestamp: "21 أكتوبر 2024 - 04:05 م",
    executionTimeText: "جاري المراجعة والتسليم",
    totalPriceText: "957.08 ج.م",
    quantityText: "حزمة VIP ملكية",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAJstWoFVM4nlMX4OQ2Z8QMGkZtHQAWzCGcZte940SxeGezu8QkIxH4rOb5tXWJDzns4O15MWlvLFH6HYzkAhAsjKs7mx346y66LJqNGkPB-DRJH-nCBS7Y_rf-M93r8bA1Vp3QnWm_xNTXjBcLoH-lV8bXt-1keIkmUzdX5FrEsxmx53cmyPRmk4qmpVz41KHTz3pJkJuYlaS3haxPXfSKNHMVMnkpXnrVJZ5jaokc",
    serverRef: "MAN-VIP-339182",
    walletBefore: "2,786.55 ج.م",
    walletAfter: "1,829.46 ج.م",
    pinOrNoteLabel: "حالة الترقية:",
    pinOrNoteValue: "جاري التفعيل من قسم شحن VIP (خلال دقائق)",
  },
  {
    id: "ord-5",
    orderNumber: "ORD-983112",
    appName: "لايكي (Likee Live)",
    packageName: "شحن 5,000 ماسة بث مباشر",
    status: "rejected",
    statusLabel: "مرفوض ومسترد",
    source: "api",
    sourceLabel: "API آلي",
    playerUid: "0099182",
    playerName: "غير معروف (UID خاطئ)",
    timestamp: "19 أكتوبر 2024 - 11:40 م",
    executionTimeText: "تم إرجاع الرصيد للمحفظة",
    totalPriceText: "320.00 ج.م",
    quantityText: "5,000 ماسة",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuC3v6B9n2M5l8K1j4H7g0F3d6S9a2P5o8I1u4Y7t0R3e6W9q2Z5x8C1v4B7n0M3l6K9j2H5g8F1d4S7a0P3o6I9u2Y5t8R1e4W7q0Z3x6C9v2B5n8M1l4K7j0",
    serverRef: "ERR-UID-404",
    walletBefore: "3,106.55 ج.م",
    walletAfter: "3,106.55 ج.م (مسترد)",
    pinOrNoteLabel: "حركة الاسترداد المالي:",
    pinOrNoteValue: "TXN-REFUND-902",
    rejectionReason:
      "سبب الرفض: معرف المستخدم UID غير صحيح، تم استرداد المبلغ بالكامل إلى محفظتك.",
    refundTxnId: "TXN-REFUND-902",
  },
];

export default function OrderHistoryPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("2024-10-01");
  const [dateTo, setDateTo] = useState("2024-10-25");
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<OrderSourceFilter>("all");
  const [expandedId, setExpandedId] = useState<string | null>("ord-1");
  const [toastText, setToastText] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastText(msg);
    setTimeout(() => {
      setToastText((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const handleCopyText = async (value: string) => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(value);
        showToast(`تم نسخ ${value} بنجاح إلى الحافظة ✨`);
      }
    } catch {
      showToast(`تم تحديد ${value}`);
    }
  };

  const filteredOrders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return ORDER_RECORDS.filter((order) => {
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "changed"
          ? order.status === "rejected"
          : order.status === statusFilter);
      const matchesSource =
        sourceFilter === "all" || order.source === sourceFilter;
      const matchesQuery =
        !query ||
        order.orderNumber.toLowerCase().includes(query) ||
        order.appName.toLowerCase().includes(query) ||
        order.packageName.toLowerCase().includes(query) ||
        order.playerUid.toLowerCase().includes(query) ||
        order.playerName.toLowerCase().includes(query);
      return matchesStatus && matchesSource && matchesQuery;
    });
  }, [searchQuery, statusFilter, sourceFilter]);

  return (
    <UserPageLayout>
      {toastText && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-surface-container-high border border-primary-container/40 text-on-surface text-xs font-headline-md shadow-2xl flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-primary-container text-[18px]">
            check_circle
          </span>
          <span>{toastText}</span>
        </div>
      )}

      {/* 1. Fast Sync Alert Strip */}
      <div className="bg-gradient-to-l from-secondary-container/40 via-surface-container to-surface-container border border-secondary-container/40 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-xs md:text-sm">
          <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-surface-container-lowest font-headline-md font-bold text-[11px] flex items-center gap-1 shrink-0">
            <span className="material-symbols-outlined text-[14px]">bolt</span>
            <span>تحديث مباشر</span>
          </span>
          <p className="text-on-surface/90 truncate">
            يتم تحديث حالات الطلبات والأكواد الرقمية آلياً كل 5 ثوانٍ عبر الربط
            المباشر (API) مع السيرفرات العالمية.
          </p>
        </div>
        <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-tertiary font-medium shrink-0">
          <span className="w-2 h-2 rounded-full bg-tertiary animate-ping" />
          <span>مزامنة فورية مفعلة</span>
        </span>
      </div>

      {/* 2. Page Header Banner */}
      <div className="relative rounded-3xl overflow-hidden border border-secondary-container/40 bg-gradient-to-l from-on-secondary-fixed via-surface-container to-surface p-6 md:p-7 shadow-2xl">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary-container/50 border border-secondary-container text-primary-container text-xs font-semibold">
              <span className="material-symbols-outlined text-[16px]">
                receipt_long
              </span>
              <span>الأرشيف الرقمي الكامل للعمليات</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-headline-lg font-extrabold text-on-surface tracking-tight">
              طلباتي وسجل المشتريات
            </h1>
            <p className="text-xs md:text-sm text-on-surface-variant max-w-xl leading-relaxed">
              تتبع حالة شحن تطبيقاتك، استعرض أكواد البطاقات الرقمية المستلمة،
              وتحقق من تفاصيل التنفيذ المباشر عبر الـ API أو الشحن اليدوي.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={USER_ROUTES.homeUser}
              className="inline-flex items-center gap-2 bg-primary-container hover:brightness-110 text-surface-container-lowest font-headline-md font-extrabold text-xs md:text-sm px-5 py-3 rounded-2xl shadow-[0_0_20px_rgba(255,196,0,0.3)] transition-all"
            >
              <span className="material-symbols-outlined text-[19px]">
                add_shopping_cart
              </span>
              <span>طلب شحن جديد</span>
            </Link>
            <button
              type="button"
              onClick={() => showToast("تم تحديث حالات الطلبات من السيرفر ✨")}
              className="inline-flex items-center gap-2 bg-surface-container-high hover:bg-surface-bright text-on-surface border border-secondary-container/50 font-headline-md font-semibold text-xs md:text-sm px-4 py-3 rounded-2xl transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-primary-container">
                refresh
              </span>
              <span>تحديث السجل</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Advanced Filter & Search Panel */}
      <div className="bg-surface-container border border-secondary-container/35 rounded-3xl p-5 shadow-xl space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          {/* Search Input */}
          <div className="lg:col-span-6 relative">
            <span className="material-symbols-outlined text-on-surface-variant absolute right-4 top-1/2 -translate-y-1/2 text-[20px]">
              manage_search
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث برقم الطلب (#ORD-984255)، معرف اللاعب (UID)، أو اسم التطبيق..."
              className="w-full bg-surface border border-secondary-container/40 focus:border-primary-container rounded-2xl py-3 pr-11 pl-4 text-xs md:text-sm text-on-surface placeholder-on-surface-variant/70 focus:outline-none transition-all"
            />
          </div>

          {/* Date From */}
          <div className="lg:col-span-3 relative">
            <div className="flex items-center bg-surface border border-secondary-container/40 rounded-2xl px-3.5 py-2.5 h-full">
              <span className="material-symbols-outlined text-primary-container text-[18px] ml-2">
                calendar_month
              </span>
              <div className="flex flex-col flex-1">
                <span className="text-[10px] text-on-surface-variant leading-none mb-0.5">
                  من تاريخ
                </span>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="bg-transparent text-xs text-on-surface focus:outline-none w-full"
                />
              </div>
            </div>
          </div>

          {/* Date To + Filter Action */}
          <div className="lg:col-span-3 flex items-center gap-2">
            <div className="flex-1 flex items-center bg-surface border border-secondary-container/40 rounded-2xl px-3.5 py-2.5 h-full">
              <span className="material-symbols-outlined text-primary-container text-[18px] ml-2">
                event_available
              </span>
              <div className="flex flex-col flex-1">
                <span className="text-[10px] text-on-surface-variant leading-none mb-0.5">
                  إلى تاريخ
                </span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="bg-transparent text-xs text-on-surface focus:outline-none w-full"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("all");
                setSourceFilter("all");
              }}
              title="إعادة تعيين الفلاتر"
              className="h-full px-4 rounded-2xl bg-secondary-container/50 hover:bg-secondary-container border border-secondary-container text-primary-container flex items-center justify-center transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">
                restart_alt
              </span>
            </button>
          </div>
        </div>

        <div className="border-t border-secondary-container/25" />

        {/* Status Pills & Source Pills */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-on-surface-variant ml-1 flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px] text-primary-container">
                filter_alt
              </span>
              <span>حالة الطلب:</span>
            </span>

            {(
              [
                { id: "all", label: "الكل", count: "437" },
                { id: "accepted", label: "مقبول", count: "412" },
                { id: "pending", label: "انتظار", count: "18" },
                { id: "rejected", label: "مرفوض", count: "5" },
                { id: "changed", label: "تغيير حالتها", count: "2" },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  statusFilter === pill.id
                    ? "bg-primary-container text-surface-container-lowest shadow"
                    : "bg-surface text-on-surface-variant hover:text-on-surface border border-secondary-container/30"
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] ${
                    statusFilter === pill.id
                      ? "bg-surface-container-lowest/20 text-surface-container-lowest"
                      : "bg-surface-container text-on-surface-variant"
                  }`}
                >
                  {pill.count}
                </span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-on-surface-variant ml-1 flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px] text-secondary">
                hub
              </span>
              <span>مصدر التنفيذ:</span>
            </span>
            <div className="inline-flex p-1 rounded-xl bg-surface border border-secondary-container/35">
              {(
                [
                  { id: "all", label: "الكل" },
                  { id: "api", label: "API آلي فوري" },
                  { id: "manual", label: "يدوي" },
                ] as const
              ).map((src) => (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => setSourceFilter(src.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    sourceFilter === src.id
                      ? "bg-secondary-container text-primary-container shadow"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {src.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Summary & Export Bar */}
      <div className="bg-gradient-to-l from-on-secondary-fixed/80 via-surface-container to-surface-container border border-secondary-container/35 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
        <div className="flex flex-wrap items-center gap-4 md:gap-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container">
              <span className="material-symbols-outlined text-[22px]">
                inventory_2
              </span>
            </div>
            <div>
              <span className="text-[11px] text-on-surface-variant block">
                إجمالي الطلبات المطابقة
              </span>
              <span className="text-sm md:text-base font-extrabold text-on-surface">
                437 طلباً
              </span>
            </div>
          </div>

          <div className="h-8 w-px bg-secondary-container/40 hidden sm:block" />

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-tertiary-container/15 border border-tertiary-container/30 flex items-center justify-center text-tertiary">
              <span className="material-symbols-outlined text-[22px]">
                payments
              </span>
            </div>
            <div>
              <span className="text-[11px] text-on-surface-variant block">
                إجمالي قيمة المشتريات
              </span>
              <span className="text-sm md:text-base font-extrabold text-tertiary">
                342,056.69 <span className="text-xs">ج.م</span>
              </span>
            </div>
          </div>

          <div className="h-8 w-px bg-secondary-container/40 hidden md:block" />

          <div className="hidden md:flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-secondary-container/40 border border-secondary-container flex items-center justify-center text-secondary">
              <span className="material-symbols-outlined text-[22px]">
                speed
              </span>
            </div>
            <div>
              <span className="text-[11px] text-on-surface-variant block">
                متوسط سرعة التسليم
              </span>
              <span className="text-sm font-bold text-secondary">
                18 ثانية فقط
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 bg-surface hover:bg-surface-container-high text-on-surface border border-secondary-container/40 px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px] text-primary-container">
              print
            </span>
            <span>طباعة السجل</span>
          </button>
          <button
            type="button"
            onClick={() =>
              // TODO(BACKEND): Call `ordersService.exportOrdersExcel()`
              showToast("تم تصدير سجل الطلبات بصيغة Excel بنجاح ✨")
            }
            className="inline-flex items-center gap-1.5 bg-tertiary-container/15 hover:bg-tertiary-container/25 text-tertiary border border-tertiary-container/30 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">
              download
            </span>
            <span>تصدير Excel</span>
          </button>
        </div>
      </div>

      {/* 5. Expandable Orders List */}
      <div className="space-y-3.5">
        {filteredOrders.map((order) => {
          const isExpanded = expandedId === order.id;
          const isAccepted = order.status === "accepted";
          const isPending = order.status === "pending";

          const statusBadgeClasses = isAccepted
            ? "bg-tertiary-container/15 text-tertiary border-tertiary-container/35"
            : isPending
              ? "bg-amber-500/15 text-amber-400 border-amber-500/35"
              : "bg-rose-500/15 text-rose-400 border-rose-500/35";

          const priceColorClasses = isAccepted
            ? "text-primary-container"
            : isPending
              ? "text-amber-400"
              : "text-rose-400 line-through";

          return (
            <div
              key={order.id}
              className="bg-surface-container/95 border border-secondary-container/40 rounded-3xl p-4 md:p-5 transition-all shadow-lg"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                {/* Right: App Artwork + Metadata */}
                <div className="flex items-start sm:items-center gap-3.5">
                  <div className="relative shrink-0">
                    <Image
                      src={order.imageUrl}
                      alt={order.appName}
                      width={56}
                      height={56}
                      className="w-14 h-14 rounded-2xl object-cover border border-secondary-container/50 shadow-md"
                    />
                    <span
                      className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-surface border flex items-center justify-center ${
                        isAccepted
                          ? "border-tertiary text-tertiary"
                          : isPending
                            ? "border-amber-400 text-amber-400"
                            : "border-rose-500 text-rose-400"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[13px] font-bold">
                        {isAccepted
                          ? "check"
                          : isPending
                            ? "schedule"
                            : "close"}
                      </span>
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyText(order.orderNumber)}
                        title="انسخ رقم الطلب"
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-secondary-container/40 border border-secondary-container text-primary-container text-xs font-bold hover:bg-secondary-container/60 transition-colors cursor-pointer"
                      >
                        <span dir="ltr">#{order.orderNumber}</span>
                        <span className="material-symbols-outlined text-[13px]">
                          content_copy
                        </span>
                      </button>

                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${statusBadgeClasses}`}
                      >
                        <span>{order.statusLabel}</span>
                      </span>

                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-surface border border-secondary-container/40 text-secondary text-[10px] font-semibold">
                        <span className="material-symbols-outlined text-[12px]">
                          {order.source === "api" ? "api" : "support_agent"}
                        </span>
                        <span>{order.sourceLabel}</span>
                      </span>
                    </div>

                    <h3 className="font-headline-md font-bold text-sm md:text-base text-on-surface">
                      {order.appName} —{" "}
                      <span className="text-primary">{order.packageName}</span>
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-on-surface-variant">
                      <span className="inline-flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px] text-secondary">
                          person_pin
                        </span>
                        <span>معرف اللاعب (UID):</span>
                        <strong
                          dir="ltr"
                          className="text-on-surface bg-surface px-1.5 py-0.5 rounded"
                        >
                          {order.playerUid}
                        </strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px] text-primary-container">
                          badge
                        </span>
                        <span>الاسم:</span>
                        <strong className="text-on-surface">
                          {order.playerName}
                        </strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px]">
                          schedule
                        </span>
                        <span>{order.timestamp}</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Left: Quantity, Total Price & Expand Toggle */}
                <div className="flex items-center justify-between lg:justify-end gap-4 pt-3 lg:pt-0 border-t lg:border-t-0 border-secondary-container/25">
                  <div className="text-right lg:text-left">
                    <div className="flex items-center lg:justify-end gap-1.5">
                      <span className="text-xs text-on-surface-variant">
                        الإجمالي:
                      </span>
                      <span
                        className={`text-base md:text-lg font-extrabold ${priceColorClasses}`}
                      >
                        {order.totalPriceText}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-tertiary block mt-0.5">
                      {order.quantityText}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId((prev) =>
                        prev === order.id ? null : order.id
                      )
                    }
                    aria-label="عرض تفاصيل الطلب"
                    className="w-9 h-9 rounded-xl bg-surface border border-secondary-container/40 flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
                  >
                    <span
                      className={`material-symbols-outlined text-[20px] transition-transform duration-200 ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                    >
                      expand_more
                    </span>
                  </button>
                </div>
              </div>

              {/* Explicit Rejection Notice Box (For Rejected Orders) */}
              {order.rejectionReason && (
                <div className="mt-3.5 bg-rose-950/30 border border-rose-500/30 rounded-2xl p-3 px-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-rose-300">
                    <span className="material-symbols-outlined text-rose-400 text-[18px]">
                      error
                    </span>
                    <span className="font-medium">{order.rejectionReason}</span>
                  </div>
                  <Link
                    href={USER_ROUTES.homeUser}
                    className="text-primary-container font-headline-md font-bold hover:underline shrink-0 text-xs"
                  >
                    تعديل الـ UID وإعادة المحاولة
                  </Link>
                </div>
              )}

              {/* Expandable Details Drawer */}
              {isExpanded && (
                <div className="mt-4 pt-4 border-t border-secondary-container/30 space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-surface p-3 rounded-xl border border-secondary-container/25">
                      <span className="text-on-surface-variant block text-[11px]">
                        مرجع السيرفر (Server Ref)
                      </span>
                      <strong
                        dir="ltr"
                        className="text-on-surface mt-0.5 block"
                      >
                        {order.serverRef}
                      </strong>
                    </div>
                    <div className="bg-surface p-3 rounded-xl border border-secondary-container/25">
                      <span className="text-on-surface-variant block text-[11px]">
                        الرصيد قبل الشراء
                      </span>
                      <strong className="text-on-surface mt-0.5 block">
                        {order.walletBefore}
                      </strong>
                    </div>
                    <div className="bg-surface p-3 rounded-xl border border-secondary-container/25">
                      <span className="text-on-surface-variant block text-[11px]">
                        الرصيد بعد الشراء
                      </span>
                      <strong className="text-primary-container mt-0.5 block">
                        {order.walletAfter}
                      </strong>
                    </div>
                    <div className="bg-surface p-3 rounded-xl border border-secondary-container/25">
                      <span className="text-on-surface-variant block text-[11px]">
                        زمن التنفيذ الفعلي
                      </span>
                      <strong className="text-tertiary mt-0.5 block">
                        {order.executionTimeText}
                      </strong>
                    </div>
                  </div>

                  <div className="bg-surface p-3 rounded-xl border border-secondary-container/30 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-on-surface-variant">
                        {order.pinOrNoteLabel}
                      </span>
                      <code
                        dir="ltr"
                        className="font-bold text-primary-container bg-surface-container px-2.5 py-1 rounded"
                      >
                        {order.pinOrNoteValue}
                      </code>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleCopyText(order.pinOrNoteValue)}
                        className="text-xs font-bold text-primary-container hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[15px]">
                          content_copy
                        </span>
                        <span>نسخ الكود</span>
                      </button>
                      <Link
                        href={USER_ROUTES.transfer}
                        className="text-tertiary hover:underline font-medium"
                      >
                        عرض في المعاملات المالية ←
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 6. Pagination & Footer Info */}
      <div className="bg-surface-container border border-secondary-container/35 rounded-3xl p-4 md:p-5 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xl">
        <div className="text-xs text-on-surface-variant font-medium flex items-center gap-1">
          <span>عرض</span>
          <span className="font-bold text-on-surface">
            {filteredOrders.length}
          </span>
          <span>من أصل</span>
          <span className="font-bold text-primary-container">437</span>
          <span>طلباً مسجلاً ومؤرشفاً</span>
        </div>

        <div className="flex items-center gap-1.5 select-none text-xs">
          <button
            type="button"
            className="w-9 h-9 rounded-xl bg-on-secondary-fixed hover:bg-secondary-container text-on-surface-variant hover:text-on-surface border border-secondary-container/40 flex items-center justify-center transition-colors cursor-pointer"
            title="السابق"
          >
            <span className="material-symbols-outlined text-[18px]">
              chevron_right
            </span>
          </button>
          <button
            type="button"
            className="w-9 h-9 rounded-xl bg-primary-container text-surface-container-lowest font-bold shadow-[0_0_15px_rgba(255,196,0,0.3)] cursor-pointer"
          >
            1
          </button>
          <button
            type="button"
            onClick={() => showToast("جاري عرض الصفحة 2 من سجل الطلبات")}
            className="w-9 h-9 rounded-xl bg-on-secondary-fixed hover:bg-secondary-container text-on-surface-variant hover:text-on-surface border border-secondary-container/40 font-medium transition-colors cursor-pointer"
          >
            2
          </button>
          <button
            type="button"
            onClick={() => showToast("جاري عرض الصفحة 3 من سجل الطلبات")}
            className="w-9 h-9 rounded-xl bg-on-secondary-fixed hover:bg-secondary-container text-on-surface-variant hover:text-on-surface border border-secondary-container/40 font-medium transition-colors cursor-pointer"
          >
            3
          </button>
          <span className="text-secondary px-1 font-bold">...</span>
          <button
            type="button"
            onClick={() => showToast("جاري عرض الصفحة 44 من سجل الطلبات")}
            className="w-9 h-9 rounded-xl bg-on-secondary-fixed hover:bg-secondary-container text-on-surface-variant hover:text-on-surface border border-secondary-container/40 font-medium transition-colors cursor-pointer"
          >
            44
          </button>
          <button
            type="button"
            className="w-9 h-9 rounded-xl bg-on-secondary-fixed hover:bg-secondary-container text-on-surface-variant hover:text-on-surface border border-secondary-container/40 flex items-center justify-center transition-colors cursor-pointer"
            title="التالي"
          >
            <span className="material-symbols-outlined text-[18px]">
              chevron_left
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => showToast("تم تحميل أحدث الطلبات المسجلة")}
          className="w-full md:w-auto bg-on-secondary-fixed hover:bg-secondary-container text-primary-container border border-secondary-container/50 px-5 py-2.5 rounded-2xl text-xs font-headline-md font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">
            keyboard_double_arrow_down
          </span>
          <span>تحميل المزيد من الطلبات (20)</span>
        </button>
      </div>
    </UserPageLayout>
  );
}
