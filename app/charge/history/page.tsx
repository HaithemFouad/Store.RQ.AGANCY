"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { USER_ROUTES } from "@/data/user-data";

type DepositStatus = "all" | "approved" | "pending" | "rejected";

interface DepositRecord {
  id: string;
  txnCode: string;
  methodKey: "instapay" | "vodafone" | "bank" | "usdt" | "orange" | "etisalat";
  methodTitle: string;
  dateSubtitle: string;
  status: Exclude<DepositStatus, "all">;
  statusLabel: string;
  amountText: string;
  subAmountNote: string;
  icon: string;
  senderName: string;
  senderAccount: string;
  receiverAccount: string;
  refNumber: string;
  bannerText: string;
  hashOrNote: string;
  canPreviewReceipt: boolean;
}

/**
 * Deposit Logs Mock Data (Matching Stitch reference `_5/code.html`).
 * TODO(BACKEND): Replace `DEPOSIT_RECORDS` with `depositsService.listUserDeposits()` API call.
 */
const DEPOSIT_RECORDS: DepositRecord[] = [
  {
    id: "dep-1",
    txnCode: "#TXN-984218",
    methodKey: "instapay",
    methodTitle: "انستاباي (InstaPay)",
    dateSubtitle: "24 أكتوبر 2024 - 04:15 م • تحويل فوري IPN",
    status: "approved",
    statusLabel: "مقبولة",
    amountText: "+1,200 EGP",
    subAmountNote: "رسوم: 0 EGP",
    icon: "send_to_mobile",
    senderName: "أحمد روقان السويفي",
    senderAccount: "roqan@instapay",
    receiverAccount: "RawaqanStore_IPN@bank",
    refNumber: "IPN9928341772",
    bannerText:
      "تم قبول عملية الإيداع وإضافة المبلغ إلى محفظتك بنجاح • تمت المعالجة آلياً في 45 ثانية.",
    hashOrNote: "HASH: 9a8c...201b",
    canPreviewReceipt: true,
  },
  {
    id: "dep-2",
    txnCode: "#TXN-984215",
    methodKey: "vodafone",
    methodTitle: "فودافون كاش (Vodafone Cash)",
    dateSubtitle: "اليوم - 01:20 م • تحويل محفظة إلكترونية",
    status: "pending",
    statusLabel: "قيد المراجعة",
    amountText: "+1,800 EGP",
    subAmountNote: "تحت التدقيق اليدوي",
    icon: "smartphone",
    senderName: "محفظة فودافون كاش",
    senderAccount: "01098451230",
    receiverAccount: "01000229911 (محفظة المتجر)",
    refNumber: "VF-2024881920",
    bannerText:
      "العملية قيد المراجعة والتدقيق المالي، سيتم إضافة الرصيد فور مطابقة الإيصال (خلال 2 - 5 دقائق).",
    hashOrNote: "جاري التحقق الفوري",
    canPreviewReceipt: true,
  },
  {
    id: "dep-3",
    txnCode: "#TXN-984180",
    methodKey: "bank",
    methodTitle: "تحويل بنكي - البنك الأهلي المصري",
    dateSubtitle: "22 أكتوبر 2024 - 11:30 ص • إشعار تحويل مصرفي",
    status: "rejected",
    statusLabel: "مرفوضة",
    amountText: "2,610 EGP",
    subAmountNote: "تم رفض الإيداع",
    icon: "account_balance",
    senderName: "مستخدم تجريبي",
    senderAccount: "NBE-100928374",
    receiverAccount: "البنك الأهلي المصري - ركن روقان",
    refNumber: "NBE-7712390",
    bannerText:
      "سبب الرفض: صورة الإيصال المرفقة غير واضحة أو رقم المرجع غير مطابق لكشف الحساب البنكي.",
    hashOrNote: "يرجى إعادة رفع إيصال واضح",
    canPreviewReceipt: true,
  },
  {
    id: "dep-4",
    txnCode: "#TXN-984112",
    methodKey: "usdt",
    methodTitle: "USDT (Tether - TRC20)",
    dateSubtitle: "20 أكتوبر 2024 - 09:10 م • إيداع عملات رقمية آلي",
    status: "approved",
    statusLabel: "مقبولة",
    amountText: "+2,450 EGP",
    subAmountNote: "50.00 USDT (سعر: 49.0 EGP)",
    icon: "currency_bitcoin",
    senderName: "TRON Wallet (TRC20)",
    senderAccount: "TQr8...99kL",
    receiverAccount: "TX9Q7zR5kL8mN2pW4vB6cY1xH3jF9sG2dK",
    refNumber: "TRON-88492019283",
    bannerText:
      "تم تأكيد المعاملة عبر بلوكتشين TRON وإضافة الرصيد تلقائياً إلى محفظتك.",
    hashOrNote: "CONFIRMED (19/19 Blocks)",
    canPreviewReceipt: true,
  },
  {
    id: "dep-5",
    txnCode: "#TXN-984025",
    methodKey: "orange",
    methodTitle: "أورنج كاش (Orange Cash)",
    dateSubtitle: "18 أكتوبر 2024 - 03:00 م • تحويل محفظة",
    status: "approved",
    statusLabel: "مقبولة",
    amountText: "+750 EGP",
    subAmountNote: "رسوم: 0 EGP",
    icon: "contactless",
    senderName: "محفظة أورنج كاش",
    senderAccount: "01288349102",
    receiverAccount: "01200998877 (محفظة المتجر)",
    refNumber: "ORG-55401928",
    bannerText:
      "تم قبول عملية الإيداع وإضافة المبلغ إلى محفظتك بنجاح.",
    hashOrNote: "HASH: 4f1a...882c",
    canPreviewReceipt: true,
  },
  {
    id: "dep-6",
    txnCode: "#TXN-983990",
    methodKey: "etisalat",
    methodTitle: "اتصالات كاش (Etisalat Cash)",
    dateSubtitle: "15 أكتوبر 2024 - 08:45 م • تحويل محفظة",
    status: "approved",
    statusLabel: "مقبولة",
    amountText: "+2,050 EGP",
    subAmountNote: "رسوم: 0 EGP",
    icon: "phone_android",
    senderName: "محفظة اتصالات كاش",
    senderAccount: "01144928172",
    receiverAccount: "01100445566 (محفظة المتجر)",
    refNumber: "ET-33918274",
    bannerText:
      "تم قبول عملية الإيداع وإضافة المبلغ إلى محفظتك بنجاح.",
    hashOrNote: "HASH: 7d2e...119f",
    canPreviewReceipt: true,
  },
];

export default function ChargeHistoryPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<DepositStatus>("all");
  const [methodFilter, setMethodFilter] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>("dep-1");
  const [receiptModalRecord, setReceiptModalRecord] =
    useState<DepositRecord | null>(null);

  const filteredRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return DEPOSIT_RECORDS.filter((record) => {
      const matchesStatus =
        statusFilter === "all" || record.status === statusFilter;
      const matchesMethod =
        methodFilter === "all" || record.methodKey === methodFilter;
      const matchesQuery =
        !query ||
        record.txnCode.toLowerCase().includes(query) ||
        record.methodTitle.toLowerCase().includes(query) ||
        record.refNumber.toLowerCase().includes(query) ||
        record.senderAccount.toLowerCase().includes(query);
      return matchesStatus && matchesMethod && matchesQuery;
    });
  }, [searchQuery, statusFilter, methodFilter]);

  const handleResetFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setMethodFilter("all");
  };

  return (
    <UserPageLayout>
      {/* Breadcrumb & Page Header */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs text-on-surface-variant">
          <Link
            href={USER_ROUTES.homeUser}
            className="hover:text-on-surface transition-colors"
          >
            الرئيسية
          </Link>
          <span className="material-symbols-outlined text-[14px]">
            chevron_left
          </span>
          <Link
            href={USER_ROUTES.profile}
            className="hover:text-on-surface transition-colors"
          >
            حسابي
          </Link>
          <span className="material-symbols-outlined text-[14px]">
            chevron_left
          </span>
          <span className="text-primary-container font-semibold">
            سجل الإيداعات ودفعاتي المالية
          </span>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-secondary-container to-surface-container border border-primary-container/40 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(255,196,0,0.2)]">
              <span className="material-symbols-outlined text-primary-container text-[26px]">
                account_balance_wallet
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="font-headline-lg text-2xl md:text-3xl font-extrabold text-on-surface tracking-tight">
                  سجل الإيداعات
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-secondary-container/50 text-secondary border border-secondary-container">
                  VIP 3
                </span>
              </div>
              <p className="text-xs md:text-sm text-on-surface-variant mt-1">
                تابع جميع عمليات إضافة الرصيد إلى محفظتك الرقمية وحالات التدقيق
                والتحقق أولاً بأول.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start md:self-auto">
            <button
              type="button"
              onClick={handleResetFilters}
              title="تحديث السجل"
              className="p-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high border border-secondary-container/40 text-on-surface-variant hover:text-on-surface transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">
                refresh
              </span>
            </button>
            <Link
              href={USER_ROUTES.charge}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-l from-primary-container to-amber-400 hover:brightness-110 text-surface-container-lowest font-headline-md font-extrabold text-xs md:text-sm shadow-[0_0_20px_rgba(255,196,0,0.3)] transition-all"
            >
              <span className="material-symbols-outlined text-[20px]">
                add_card
              </span>
              <span>إضافة رصيد جديد +</span>
            </Link>
          </div>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-container/90 border border-secondary-container/30 rounded-2xl p-4 flex items-center justify-between relative overflow-hidden">
          <div>
            <p className="text-xs text-on-surface-variant font-medium">
              إجمالي الإيداعات
            </p>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-2xl font-extrabold text-on-surface">
                24
              </span>
              <span className="text-xs text-on-surface-variant">عملية</span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] text-tertiary mt-1.5 font-medium">
              <span className="material-symbols-outlined text-[13px]">
                trending_up
              </span>
              100% تسوية رقمية
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-secondary-container/30 border border-secondary-container/40 flex items-center justify-center text-secondary">
            <span className="material-symbols-outlined text-[26px]">
              layers
            </span>
          </div>
        </div>

        <div className="bg-surface-container/90 border border-primary-container/30 rounded-2xl p-4 flex items-center justify-between relative overflow-hidden">
          <div>
            <p className="text-xs text-on-surface-variant font-medium">
              إجمالي المبالغ المضافة
            </p>
            <div className="flex items-baseline gap-1.5 mt-1" dir="ltr">
              <span className="text-2xl font-extrabold text-primary-container">
                15,500
              </span>
              <span className="text-xs font-bold text-primary-container/80">
                EGP
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] text-on-surface-variant mt-1.5">
              <span className="material-symbols-outlined text-[13px] text-primary-container">
                verified
              </span>
              رصيد متاح ومعتمد
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container">
            <span className="material-symbols-outlined text-[26px]">
              account_balance
            </span>
          </div>
        </div>

        <div className="bg-surface-container/90 border border-amber-500/25 rounded-2xl p-4 flex items-center justify-between relative overflow-hidden">
          <div>
            <p className="text-xs text-on-surface-variant font-medium">
              عمليات قيد المراجعة
            </p>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-2xl font-extrabold text-amber-400">2</span>
              <span className="text-xs text-on-surface-variant">طلبات</span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] text-amber-300/90 mt-1.5">
              <span className="material-symbols-outlined text-[13px]">
                schedule
              </span>
              جاري التحقق الفوري
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <span className="material-symbols-outlined text-[26px]">
              hourglass_top
            </span>
          </div>
        </div>

        <div className="bg-surface-container/90 border border-rose-500/25 rounded-2xl p-4 flex items-center justify-between relative overflow-hidden">
          <div>
            <p className="text-xs text-on-surface-variant font-medium">
              عمليات مرفوضة
            </p>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-2xl font-extrabold text-rose-400">1</span>
              <span className="text-xs text-on-surface-variant">طلب</span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] text-rose-300/90 mt-1.5">
              <span className="material-symbols-outlined text-[13px]">
                info
              </span>
              إيصال غير مطابق
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <span className="material-symbols-outlined text-[26px]">
              cancel
            </span>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-surface-container/95 border border-secondary-container/35 rounded-2xl p-4 space-y-3.5 shadow-xl">
        <div className="relative">
          <span className="material-symbols-outlined text-on-surface-variant absolute right-3.5 top-1/2 -translate-y-1/2 text-[20px] pointer-events-none">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث برقم العملية (TXN)، المحفظة، المرجع، أو اسم وسيلة الدفع..."
            className="w-full bg-surface border border-secondary-container/40 focus:border-primary-container rounded-xl py-2.5 pr-11 pl-4 text-xs md:text-sm text-on-surface placeholder-on-surface-variant/70 focus:outline-none transition-all"
          />
        </div>

        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {(
              [
                { id: "all", label: "جميع العمليات (24)" },
                { id: "approved", label: "مقبولة (21)" },
                { id: "pending", label: "قيد المراجعة (2)" },
                { id: "rejected", label: "مرفوضة (1)" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                  statusFilter === tab.id
                    ? "bg-primary-container text-surface-container-lowest shadow"
                    : "bg-surface text-on-surface-variant hover:text-on-surface border border-secondary-container/30"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <select
                aria-label="تصفية حسب وسيلة الدفع"
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
                className="w-full appearance-none bg-surface border border-secondary-container/40 rounded-xl py-1.5 pr-3.5 pl-8 text-xs text-on-surface focus:outline-none focus:border-primary-container cursor-pointer"
              >
                <option value="all">جميع وسائل الدفع</option>
                <option value="vodafone">فودافون كاش (Vodafone Cash)</option>
                <option value="instapay">انستاباي (InstaPay)</option>
                <option value="usdt">عملات رقمية (USDT TRC20)</option>
                <option value="bank">تحويل بنكي محلي</option>
                <option value="orange">أورنج كاش (Orange Cash)</option>
                <option value="etisalat">اتصالات كاش (Etisalat Cash)</option>
              </select>
              <span className="material-symbols-outlined text-[16px] text-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                expand_more
              </span>
            </div>

            <button
              type="button"
              onClick={handleResetFilters}
              title="إعادة تعيين الفلاتر"
              className="p-1.5 rounded-xl bg-surface hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface border border-secondary-container/30 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                restart_alt
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between px-1 text-xs text-on-surface-variant">
        <span>
          عرض النتائج:{" "}
          <strong className="text-primary-container font-bold">
            {filteredRecords.length} عمليات ظاهرة
          </strong>{" "}
          - مرتبة حسب الأحدث
        </span>
        <span className="flex items-center gap-1 text-tertiary">
          <span className="w-2 h-2 rounded-full bg-tertiary animate-ping" />
          سيرفر الإيداعات الآلي متصل 100%
        </span>
      </div>

      {/* Expandable Accordion Deposit List */}
      <div className="space-y-3">
        {filteredRecords.map((record) => {
          const isExpanded = expandedId === record.id;
          const statusBadge =
            record.status === "approved"
              ? "bg-tertiary-container/15 text-tertiary border-tertiary-container/30"
              : record.status === "pending"
                ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
                : "bg-rose-500/15 text-rose-400 border-rose-500/30";

          const statusIcon =
            record.status === "approved"
              ? "check_circle"
              : record.status === "pending"
                ? "sync"
                : "cancel";

          const amountColor =
            record.status === "approved"
              ? "text-tertiary"
              : record.status === "pending"
                ? "text-amber-400"
                : "text-rose-400 line-through";

          return (
            <div
              key={record.id}
              className="bg-surface-container/95 border border-secondary-container/40 rounded-2xl overflow-hidden transition-all"
            >
              <div
                role="button"
                tabIndex={0}
                onClick={() =>
                  setExpandedId((prev) =>
                    prev === record.id ? null : record.id
                  )
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setExpandedId((prev) =>
                      prev === record.id ? null : record.id
                    );
                  }
                }}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer select-none hover:bg-surface-container-high/50 transition-colors"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-secondary-container/40 border border-secondary-container flex items-center justify-center shrink-0 text-secondary">
                    <span className="material-symbols-outlined text-[24px]">
                      {record.icon}
                    </span>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-headline-md font-bold text-sm text-on-surface">
                        {record.methodTitle}
                      </h3>
                      <span
                        dir="ltr"
                        className="text-[11px] text-primary-container bg-primary-container/10 px-2 py-0.5 rounded border border-primary-container/25 font-bold"
                      >
                        {record.txnCode}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusBadge}`}
                      >
                        <span className="material-symbols-outlined text-[13px]">
                          {statusIcon}
                        </span>
                        {record.statusLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-on-surface-variant mt-1">
                      {record.dateSubtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 border-t sm:border-t-0 border-secondary-container/30 pt-2.5 sm:pt-0">
                  <div className="text-right sm:text-left">
                    <div
                      dir="ltr"
                      className={`text-base font-extrabold ${amountColor}`}
                    >
                      {record.amountText}
                    </div>
                    <div className="text-[10px] text-on-surface-variant">
                      {record.subAmountNote}
                    </div>
                  </div>
                  <div className="w-8 h-8 rounded-lg bg-surface border border-secondary-container/40 flex items-center justify-center text-on-surface-variant">
                    <span
                      className={`material-symbols-outlined text-[20px] transition-transform duration-200 ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                    >
                      expand_more
                    </span>
                  </div>
                </div>
              </div>

              {isExpanded && (
                <div className="px-4 pb-4 pt-2 border-t border-secondary-container/30 bg-surface/60">
                  <div className="p-3 rounded-xl bg-surface-container/60 border border-secondary-container/30 mb-3 flex items-center gap-2 text-xs text-on-surface">
                    <span className="material-symbols-outlined text-[18px] text-primary-container">
                      verified
                    </span>
                    <span>{record.bannerText}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div className="bg-surface-container/70 p-2.5 rounded-xl border border-secondary-container/25">
                      <span className="text-on-surface-variant block text-[11px]">
                        اسم المحول
                      </span>
                      <span className="font-bold text-on-surface mt-0.5 block">
                        {record.senderName}
                      </span>
                    </div>
                    <div className="bg-surface-container/70 p-2.5 rounded-xl border border-secondary-container/25">
                      <span className="text-on-surface-variant block text-[11px]">
                        معرف حساب المرسل
                      </span>
                      <span
                        dir="ltr"
                        className="font-bold text-on-surface mt-0.5 block"
                      >
                        {record.senderAccount}
                      </span>
                    </div>
                    <div className="bg-surface-container/70 p-2.5 rounded-xl border border-secondary-container/25">
                      <span className="text-on-surface-variant block text-[11px]">
                        حساب المتجر المستلم
                      </span>
                      <span
                        dir="ltr"
                        className="font-bold text-primary-container mt-0.5 block"
                      >
                        {record.receiverAccount}
                      </span>
                    </div>
                    <div className="bg-surface-container/70 p-2.5 rounded-xl border border-secondary-container/25">
                      <span className="text-on-surface-variant block text-[11px]">
                        الرقم المرجعي (Ref No)
                      </span>
                      <span
                        dir="ltr"
                        className="font-bold text-on-surface mt-0.5 block"
                      >
                        {record.refNumber}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-secondary-container/25">
                    <div className="flex items-center gap-2">
                      {record.canPreviewReceipt && (
                        <button
                          type="button"
                          onClick={() => setReceiptModalRecord(record)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-secondary-container/40 hover:bg-secondary-container/60 text-on-surface border border-secondary-container text-xs font-semibold transition-all cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            receipt_long
                          </span>
                          <span>معاينة إيصال الدفع</span>
                        </button>
                      )}
                      <span
                        dir="ltr"
                        className="text-[11px] text-on-surface-variant"
                      >
                        {record.hashOrNote}
                      </span>
                    </div>
                    <span className="text-[11px] text-tertiary flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">
                        bolt
                      </span>
                      إيداع فوري معتمد
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Receipt Preview Modal */}
      {receiptModalRecord && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-surface-container border border-secondary-container rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-secondary-container/40 pb-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary-container">
                  receipt_long
                </span>
                <h3 className="font-headline-md font-bold text-sm text-on-surface">
                  إيصال العملية{" "}
                  <span dir="ltr" className="text-primary-container">
                    {receiptModalRecord.txnCode}
                  </span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModalRecord(null)}
                className="text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="bg-surface p-4 rounded-2xl border border-secondary-container/30 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">وسيلة الدفع:</span>
                <strong className="text-on-surface">
                  {receiptModalRecord.methodTitle}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">المبلغ:</span>
                <strong dir="ltr" className="text-tertiary">
                  {receiptModalRecord.amountText}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">المرسل:</span>
                <strong className="text-on-surface">
                  {receiptModalRecord.senderName}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">الرقم المرجعي:</span>
                <strong dir="ltr" className="text-primary-container">
                  {receiptModalRecord.refNumber}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">التاريخ:</span>
                <span className="text-on-surface">
                  {receiptModalRecord.dateSubtitle}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setReceiptModalRecord(null)}
              className="w-full py-2.5 rounded-xl bg-primary-container text-surface-container-lowest font-headline-md font-bold text-xs cursor-pointer"
            >
              إغلاق المعاينة
            </button>
          </div>
        </div>
      )}
    </UserPageLayout>
  );
}
