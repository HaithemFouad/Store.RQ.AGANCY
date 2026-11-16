"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { USER_ROUTES } from "@/data/user-data";

type LedgerFilterType =
  | "all"
  | "orders"
  | "refunds"
  | "deposits"
  | "manual_payments"
  | "manual_withdrawals"
  | "debt_settlement"
  | "to_clients";

interface LedgerEntry {
  id: string;
  category: Exclude<
    LedgerFilterType,
    | "all"
    | "manual_payments"
    | "manual_withdrawals"
    | "debt_settlement"
    | "to_clients"
  >;
  title: string;
  tagLabel: string;
  tagTone: "debit" | "credit" | "refund";
  referenceId: string;
  timestamp: string;
  statusText: string;
  amountFormatted: string;
  balanceAfterFormatted: string;
  details: {
    label1: string;
    value1: string;
    label2: string;
    value2: string;
    label3: string;
    value3: string;
    label4: string;
    value4: string;
  };
}

/**
 * Financial Ledger Entries (Matching Stitch reference `_6/code.html`).
 * TODO(BACKEND): Replace `LEDGER_ENTRIES` with `walletService.getLedgerTransactions()` API call.
 */
const LEDGER_ENTRIES: LedgerEntry[] = [
  {
    id: "tx-1",
    category: "orders",
    title: "سهرة شات (Sahra Chat) - باقة كوينز ذهبية P1",
    tagLabel: "خصم طلب",
    tagTone: "debit",
    referenceId: "#ORD-984255",
    timestamp: "اليوم، 02:45 م",
    statusText: "مكتمل بنجاح",
    amountFormatted: "-109.963 EGP",
    balanceAfterFormatted: "0.901 EGP",
    details: {
      label1: "الرصيد قبل العملية",
      value1: "110.864 EGP",
      label2: "قيمة العملية",
      value2: "-109.963 EGP",
      label3: "الرصيد بعد العملية",
      value3: "0.901 EGP",
      label4: "معرف اللاعب / الحساب",
      value4: "ID: 88219402",
    },
  },
  {
    id: "tx-2",
    category: "orders",
    title: "سول ستار (Soul Star) - باقة 1,500 كريستالة",
    tagLabel: "خصم طلب",
    tagTone: "debit",
    referenceId: "#ORD-984210",
    timestamp: "24 أكتوبر، 09:12 م",
    statusText: "مكتمل بنجاح",
    amountFormatted: "-248.603 EGP",
    balanceAfterFormatted: "110.864 EGP",
    details: {
      label1: "الرصيد قبل العملية",
      value1: "359.467 EGP",
      label2: "قيمة العملية",
      value2: "-248.603 EGP",
      label3: "الرصيد بعد العملية",
      value3: "110.864 EGP",
      label4: "معرف اللاعب / الحساب",
      value4: "ID: 55109284",
    },
  },
  {
    id: "tx-3",
    category: "deposits",
    title: "إيداع رصيد فوري - فودافون كاش (Vodafone Cash)",
    tagLabel: "شحن محفظة",
    tagTone: "credit",
    referenceId: "Payment ID: #83590",
    timestamp: "24 أكتوبر، 08:50 م",
    statusText: "مقبول آلياً",
    amountFormatted: "+500.000 EGP",
    balanceAfterFormatted: "359.467 EGP",
    details: {
      label1: "بوابة الدفع",
      value1: "Vodafone Cash Auto",
      label2: "رقم المرجع (Ref)",
      value2: "VF-992018432",
      label3: "العمولة المقتطعة",
      value3: "0.00 EGP (مجاناً)",
      label4: "الرصيد بعد الإيداع",
      value4: "359.467 EGP",
    },
  },
  {
    id: "tx-4",
    category: "orders",
    title: "سهرة شات (Sahra Chat) - شحن سيرفر P3-Auto",
    tagLabel: "خصم طلب",
    tagTone: "debit",
    referenceId: "#ORD-984180",
    timestamp: "23 أكتوبر، 06:15 م",
    statusText: "مكتمل بنجاح",
    amountFormatted: "-488.724 EGP",
    balanceAfterFormatted: "140.743 EGP",
    details: {
      label1: "الرصيد قبل العملية",
      value1: "629.467 EGP",
      label2: "قيمة العملية",
      value2: "-488.724 EGP",
      label3: "الرصيد بعد العملية",
      value3: "140.743 EGP",
      label4: "معرف اللاعب / الحساب",
      value4: "ID: 88219402",
    },
  },
  {
    id: "tx-5",
    category: "deposits",
    title: "إيداع رصيد بنكي فوري - انستاباي (InstaPay IPN)",
    tagLabel: "شحن بنكي",
    tagTone: "credit",
    referenceId: "Payment ID: #83512",
    timestamp: "22 أكتوبر، 11:20 ص",
    statusText: "مقبول",
    amountFormatted: "+1,200.000 EGP",
    balanceAfterFormatted: "629.467 EGP",
    details: {
      label1: "بوابة الدفع",
      value1: "InstaPay Egypt",
      label2: "عنوان الدفع (IPA)",
      value2: "roqan_vip@instapay",
      label3: "المبلغ المودع",
      value3: "+1,200.000 EGP",
      label4: "الرصيد بعد الإيداع",
      value4: "629.467 EGP",
    },
  },
  {
    id: "tx-6",
    category: "orders",
    title: "سهرة شات (Sahra Chat) - باقة كبار الشخصيات VIP",
    tagLabel: "خصم طلب",
    tagTone: "debit",
    referenceId: "#ORD-983995",
    timestamp: "21 أكتوبر، 04:05 م",
    statusText: "مكتمل بنجاح",
    amountFormatted: "-957.085 EGP",
    balanceAfterFormatted: "1,829.467 EGP",
    details: {
      label1: "الرصيد قبل العملية",
      value1: "2,786.552 EGP",
      label2: "قيمة العملية",
      value2: "-957.085 EGP",
      label3: "الرصيد بعد العملية",
      value3: "1,829.467 EGP",
      label4: "حالة التسليم",
      value4: "تم التسليم المباشر",
    },
  },
  {
    id: "tx-7",
    category: "refunds",
    title: "استرداد قيمة طلب ملغى - لودو ستار (Ludo Star)",
    tagLabel: "مسترجع للمحفظة",
    tagTone: "refund",
    referenceId: "#REF-44102",
    timestamp: "20 أكتوبر، 01:30 م",
    statusText: "تم الإرجاع الفوري",
    amountFormatted: "+85.500 EGP",
    balanceAfterFormatted: "2,786.552 EGP",
    details: {
      label1: "سبب الاسترداد",
      value1: "معرف اللاعب غير صحيح",
      label2: "رقم الطلب الأصلي",
      value2: "#ORD-983501",
      label3: "المبلغ المسترد",
      value3: "+85.500 EGP",
      label4: "الرصيد بعد الإرجاع",
      value4: "2,786.552 EGP",
    },
  },
];

export default function TransferPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("2024-01-01");
  const [dateTo, setDateTo] = useState("2024-10-25");
  const [activePreset, setActivePreset] = useState<string>("all");
  const [activeType, setActiveType] = useState<LedgerFilterType>("all");
  const [expandedId, setExpandedId] = useState<string | null>("tx-1");
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  const triggerNotice = (msg: string) => {
    setFeedbackNotice(msg);
    setTimeout(() => {
      setFeedbackNotice((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const filteredEntries = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return LEDGER_ENTRIES.filter((entry) => {
      const matchesType =
        activeType === "all" || entry.category === activeType;
      const matchesQuery =
        !query ||
        entry.title.toLowerCase().includes(query) ||
        entry.referenceId.toLowerCase().includes(query);
      return matchesType && matchesQuery;
    });
  }, [searchQuery, activeType]);

  return (
    <UserPageLayout>
      {feedbackNotice && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-surface-container-high border border-primary-container/40 text-on-surface text-xs font-headline-md shadow-2xl flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-primary-container text-[18px]">
            check_circle
          </span>
          <span>{feedbackNotice}</span>
        </div>
      )}

      {/* 1. Page Title & Quick Wallet Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-l from-surface-container via-surface-container/90 to-on-secondary-fixed/50 p-5 md:p-6 rounded-2xl border border-secondary-container/40 shadow-xl relative overflow-hidden">
        <div className="relative z-10 space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary-container text-surface-container-lowest">
              دفتر الأستاذ المالي
            </span>
            <span className="text-xs text-on-surface-variant">
              • كشف حساب رسمي معتمد
            </span>
          </div>
          <h1 className="font-headline-lg text-2xl md:text-3xl font-extrabold text-on-surface">
            محفظتي وسجل الحركات المالية
          </h1>
          <p className="text-xs md:text-sm text-on-surface-variant max-w-2xl">
            كشف حساب تفصيلي وفوري لجميع الحركات المالية، الإيداعات عبر المحافظ
            الإلكترونية، مشتريات الألعاب والخدمات الرقمية، والمبالغ المستردة.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2.5">
          <Link
            href={USER_ROUTES.charge}
            className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container hover:brightness-110 text-surface-container-lowest font-headline-md font-extrabold text-xs md:text-sm transition-all shadow-[0_0_20px_rgba(255,196,0,0.3)]"
          >
            <span className="material-symbols-outlined text-[19px]">
              add_card
            </span>
            <span>إضافة رصيد +</span>
          </Link>
          <button
            type="button"
            onClick={() =>
              // TODO(BACKEND): Call `walletService.exportPdfStatement()`
              triggerNotice("جاري تجهيز كشف الحساب الرسمي بصيغة PDF...")
            }
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-bright text-on-surface border border-secondary-container/50 font-headline-md font-semibold text-xs transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px] text-primary-container">
              picture_as_pdf
            </span>
            <span>طلب كشف حساب PDF</span>
          </button>
        </div>
      </div>

      {/* 2. Four Financial Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-surface-container/90 border border-secondary-container/30 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">
              رصيد مدين (الديون)
            </span>
            <span className="px-2 py-0.5 rounded-md bg-surface text-[10px] text-on-surface-variant border border-secondary-container/30">
              لا يوجد مديونيات
            </span>
          </div>
          <div className="my-3 flex items-baseline gap-1.5" dir="ltr">
            <span className="text-2xl font-extrabold text-on-surface">
              0.00
            </span>
            <span className="text-xs font-bold text-on-surface-variant">
              EGP
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-tertiary">
            <span className="material-symbols-outlined text-[15px]">
              verified
            </span>
            <span>سجل ائتماني نظيف</span>
          </div>
        </div>

        <div className="bg-surface-container/90 border border-tertiary-container/30 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">
              إجمالي الوارد (الإيداعات)
            </span>
            <span className="px-2 py-0.5 rounded-md bg-tertiary-container/15 text-[10px] text-tertiary font-bold border border-tertiary-container/30">
              +100% مسوى
            </span>
          </div>
          <div className="my-3 flex items-baseline gap-1.5" dir="ltr">
            <span className="text-2xl font-extrabold text-tertiary">
              359,355.00
            </span>
            <span className="text-xs font-bold text-tertiary/80">EGP</span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
            <span>إجمالي مبالغ الشحن المعتمدة</span>
            <span className="text-tertiary font-bold">205 عملية</span>
          </div>
        </div>

        <div className="bg-surface-container/90 border border-rose-500/25 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">
              إجمالي المشتريات والمدفوعات
            </span>
            <span
              dir="ltr"
              className="px-2 py-0.5 rounded-md bg-rose-500/15 text-[10px] text-rose-400 font-bold border border-rose-500/25"
            >
              -359.3K EGP
            </span>
          </div>
          <div className="my-3 flex items-baseline gap-1.5" dir="ltr">
            <span className="text-2xl font-extrabold text-rose-400">
              359,354.099
            </span>
            <span className="text-xs font-bold text-rose-400/80">EGP</span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
            <span>437 طلباً رقمياً منفذاً</span>
            <span className="text-rose-300 font-semibold">فوري</span>
          </div>
        </div>

        <div className="bg-gradient-to-bl from-on-secondary-fixed via-surface-container to-surface-container border-2 border-primary-container/60 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden shadow-[0_0_25px_rgba(255,196,0,0.12)]">
          <div className="flex items-center justify-between relative z-10">
            <span className="text-xs font-bold text-primary">
              رصيدك الحالي المتاح
            </span>
            <span className="px-2 py-0.5 rounded-full bg-primary-container text-surface-container-lowest text-[10px] font-extrabold">
              جاهز للاستخدام
            </span>
          </div>
          <div
            className="my-3 flex items-baseline gap-1.5 relative z-10"
            dir="ltr"
          >
            <span className="text-2xl md:text-3xl font-extrabold text-primary-container">
              0.901
            </span>
            <span className="text-xs font-bold text-primary">EGP</span>
          </div>
          <div className="flex items-center justify-between text-[11px] relative z-10">
            <span className="text-on-surface-variant">حساب VIP 3 معتمد</span>
            <Link
              href={USER_ROUTES.charge}
              className="text-primary-container hover:underline font-bold flex items-center gap-0.5"
            >
              <span>شحن الآن</span>
              <span className="material-symbols-outlined text-[13px]">
                arrow_back
              </span>
            </Link>
          </div>
        </div>
      </div>

      {/* 3. Date & Search Filter Bar */}
      <div className="bg-surface-container/90 border border-secondary-container/35 rounded-2xl p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 relative">
            <span className="material-symbols-outlined text-on-surface-variant absolute right-3.5 top-1/2 -translate-y-1/2 text-[19px]">
              search
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم التطبيق، المعرف، أو رقم العملية..."
              className="w-full bg-surface border border-secondary-container/40 focus:border-primary-container rounded-xl pr-10 pl-4 py-2 text-xs text-on-surface placeholder-on-surface-variant/70 focus:outline-none transition-colors"
            />
          </div>

          <div className="md:col-span-4 flex items-center gap-2">
            <div className="flex-1 flex items-center bg-surface border border-secondary-container/40 rounded-xl px-2.5 py-1.5">
              <span className="text-[10px] text-on-surface-variant ml-1.5">
                من:
              </span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="bg-transparent text-[11px] text-on-surface w-full focus:outline-none"
              />
            </div>
            <div className="flex-1 flex items-center bg-surface border border-secondary-container/40 rounded-xl px-2.5 py-1.5">
              <span className="text-[10px] text-on-surface-variant ml-1.5">
                إلى:
              </span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="bg-transparent text-[11px] text-on-surface w-full focus:outline-none"
              />
            </div>
          </div>

          <div className="md:col-span-3 flex items-center justify-end gap-1.5">
            {(
              [
                { id: "today", label: "اليوم" },
                { id: "week", label: "هذا الأسبوع" },
                { id: "month", label: "هذا الشهر" },
                { id: "all", label: "الكل" },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setActivePreset(preset.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] transition-colors cursor-pointer ${
                  activePreset === preset.id
                    ? "bg-primary-container/20 text-primary-container border border-primary-container/40 font-bold"
                    : "bg-surface hover:bg-surface-container-high text-on-surface-variant border border-secondary-container/30"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* 8 Transaction Type Filter Pills */}
        <div className="pt-2 border-t border-secondary-container/25 flex items-center gap-2 overflow-x-auto pb-1">
          {(
            [
              { id: "all", label: "الكل (647)" },
              { id: "orders", label: "طلبات (437)" },
              { id: "refunds", label: "مسترجع الطلبات (5)" },
              { id: "deposits", label: "طلبات شحن (205)" },
              { id: "manual_payments", label: "دفعات يدوية (0)" },
              { id: "manual_withdrawals", label: "سحب يدوي (0)" },
              { id: "debt_settlement", label: "تسديد دين (0)" },
              { id: "to_clients", label: "إلى عملائي (0)" },
            ] as const
          ).map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setActiveType(pill.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                activeType === pill.id
                  ? "bg-primary-container text-surface-container-lowest shadow"
                  : "bg-surface text-on-surface-variant hover:text-on-surface border border-secondary-container/30"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Financial Transactions Ledger List */}
      <div className="space-y-2.5">
        {filteredEntries.length > 0 ? (
          filteredEntries.map((entry) => {
            const isExpanded = expandedId === entry.id;
            const isCredit = entry.tagTone === "credit";
            const isRefund = entry.tagTone === "refund";

            const borderStyle = isCredit
              ? "border-r-4 border-r-tertiary border-secondary-container/35"
              : isRefund
                ? "border-r-4 border-r-secondary border-secondary-container/35"
                : "border-secondary-container/35";

            const iconBoxClasses = isCredit
              ? "bg-tertiary-container/15 border-tertiary-container/40 text-tertiary"
              : isRefund
                ? "bg-secondary-container/40 border-secondary-container text-secondary"
                : "bg-rose-500/10 border-rose-500/30 text-rose-400";

            const iconName = isCredit
              ? "north_east"
              : isRefund
                ? "replay"
                : "south_west";

            const amountColor = isCredit
              ? "text-tertiary"
              : isRefund
                ? "text-secondary"
                : "text-rose-400";

            return (
              <div
                key={entry.id}
                className={`bg-surface-container/95 border rounded-2xl overflow-hidden transition-all ${borderStyle}`}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setExpandedId((prev) =>
                      prev === entry.id ? null : entry.id
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setExpandedId((prev) =>
                        prev === entry.id ? null : entry.id
                      );
                    }
                  }}
                  className="p-3.5 md:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-surface-container-high/40 transition-colors"
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${iconBoxClasses}`}
                    >
                      <span className="material-symbols-outlined text-[20px]">
                        {iconName}
                      </span>
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-headline-md font-bold text-xs md:text-sm text-on-surface">
                          {entry.title}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${iconBoxClasses}`}
                        >
                          {entry.tagLabel}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-on-surface-variant mt-1">
                        <span dir="ltr">{entry.referenceId}</span>
                        <span>•</span>
                        <span>{entry.timestamp}</span>
                        <span>•</span>
                        <span className="text-tertiary">
                          ● {entry.statusText}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-secondary-container/25">
                    <div className="text-right sm:text-left">
                      <div
                        dir="ltr"
                        className={`text-sm md:text-base font-extrabold ${amountColor}`}
                      >
                        {entry.amountFormatted}
                      </div>
                      <div className="text-[10px] text-on-surface-variant">
                        الرصيد بعد العملية:{" "}
                        <span
                          dir="ltr"
                          className="font-bold text-on-surface"
                        >
                          {entry.balanceAfterFormatted}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`material-symbols-outlined text-on-surface-variant transition-transform duration-200 ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                    >
                      expand_more
                    </span>
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-4 pb-4 pt-2 border-t border-secondary-container/30 bg-surface/60 text-xs">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-2.5 rounded-xl bg-surface-container/60 border border-secondary-container/25">
                        <span className="text-on-surface-variant block text-[10px]">
                          {entry.details.label1}
                        </span>
                        <span
                          dir="ltr"
                          className="font-bold text-on-surface mt-0.5 block"
                        >
                          {entry.details.value1}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-surface-container/60 border border-secondary-container/25">
                        <span className="text-on-surface-variant block text-[10px]">
                          {entry.details.label2}
                        </span>
                        <span
                          dir="ltr"
                          className={`font-bold mt-0.5 block ${amountColor}`}
                        >
                          {entry.details.value2}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-surface-container/60 border border-secondary-container/25">
                        <span className="text-on-surface-variant block text-[10px]">
                          {entry.details.label3}
                        </span>
                        <span
                          dir="ltr"
                          className="font-bold text-primary-container mt-0.5 block"
                        >
                          {entry.details.value3}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-surface-container/60 border border-secondary-container/25">
                        <span className="text-on-surface-variant block text-[10px]">
                          {entry.details.label4}
                        </span>
                        <span
                          dir="ltr"
                          className="font-bold text-on-surface mt-0.5 block"
                        >
                          {entry.details.value4}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="bg-surface-container/80 border border-secondary-container/30 rounded-2xl p-8 text-center space-y-2">
            <span className="material-symbols-outlined text-[40px] text-on-surface-variant">
              receipt_long
            </span>
            <h3 className="font-headline-md text-sm font-bold text-on-surface">
              لا توجد حركات مالية مطابقة لهذا الفلتر
            </h3>
            <button
              type="button"
              onClick={() => {
                setActiveType("all");
                setSearchQuery("");
              }}
              className="mt-2 px-4 py-2 rounded-xl bg-primary-container text-surface-container-lowest text-xs font-bold cursor-pointer"
            >
              عرض كل الحركات المالية
            </button>
          </div>
        )}
      </div>

      {/* 5. Pagination & CSV Export Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
        <div className="flex items-center gap-2 text-xs text-on-surface-variant">
          <span className="material-symbols-outlined text-[18px] text-primary-container">
            receipt_long
          </span>
          <span>
            عرض{" "}
            <strong className="text-on-surface">
              {filteredEntries.length}
            </strong>{" "}
            من أصل <strong className="text-on-surface">647</strong> معاملة
            مالية مسجلة
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              triggerNotice("تم عرض أحدث المعاملات المسجلة في دفتر الأستاذ")
            }
            className="px-5 py-2 rounded-xl bg-surface-container hover:bg-surface-container-high border border-secondary-container/40 text-xs font-headline-md font-bold text-on-surface transition-all flex items-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px] text-primary-container">
              sync
            </span>
            <span>تحميل المزيد من العمليات</span>
          </button>
          <button
            type="button"
            onClick={() =>
              // TODO(BACKEND): Call `walletService.exportCsvLedger()`
              triggerNotice("تم تصدير سجل الحركات المالية بصيغة CSV بنجاح")
            }
            className="px-3.5 py-2 rounded-xl bg-surface hover:bg-surface-container text-xs text-on-surface-variant hover:text-on-surface border border-secondary-container/30 transition-all flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">
              download
            </span>
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* 6. Financial Assurance Banner */}
      <div className="rounded-2xl bg-gradient-to-l from-on-secondary-fixed/60 via-surface-container to-surface-container border border-secondary-container/35 p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-tertiary-container/15 border border-tertiary-container/30 flex items-center justify-center text-tertiary shrink-0">
            <span className="material-symbols-outlined text-[24px]">
              shield_lock
            </span>
          </div>
          <div>
            <h3 className="font-headline-md font-bold text-xs md:text-sm text-on-surface">
              حسابات مالية موثقة ومحمية
            </h3>
            <p className="text-[11px] text-on-surface-variant mt-0.5">
              جميع الأرصدة والعمليات المالية في ركن روقان خاضعة للمطابقة الآلية
              الفورية مع سجلات المحافظ البنكية المعتمدة.
            </p>
          </div>
        </div>
        <Link
          href={USER_ROUTES.chargeHistory}
          className="text-xs font-bold text-primary-container hover:underline shrink-0 flex items-center gap-1"
        >
          <span>مراجعة سجل الإيداعات</span>
          <span className="material-symbols-outlined text-[16px]">
            support_agent
          </span>
        </Link>
      </div>
    </UserPageLayout>
  );
}
