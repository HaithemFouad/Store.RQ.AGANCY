"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { USER_ROUTES } from "@/data/user-data";

type TierKey = "SILVER" | "GOLD" | "VIP";

interface TierConfig {
  key: TierKey;
  nameAr: string;
  nameEn: string;
  minUsd: number;
  nextThresholdUsd: number;
  discountLabel: string;
  discountPercentOnly: string;
  cashbackRate: number;
  cashbackLabel: string;
  speedLabel: string;
  supportLabel: string;
  icon: string;
  romanLabel: string;
  tagText: string;
  colorClass: string;
  glowRgba: string;
  badgeGradientClass: string;
  isMax: boolean;
}

const TIERS: Record<TierKey, TierConfig> = {
  SILVER: {
    key: "SILVER",
    nameAr: "العضوية الفضية",
    nameEn: "SILVER LEVEL",
    minUsd: 100,
    nextThresholdUsd: 600,
    discountLabel: "1.0% إضافي",
    discountPercentOnly: "1.0%",
    cashbackRate: 0.005,
    cashbackLabel: "0.5% لمحفظتك",
    speedLabel: "فائقة (<10 ثوانٍ)",
    supportLabel: "الدعم المباشر الفضي",
    icon: "shield",
    romanLabel: "SILVER I",
    tagText: "المستوى الفضي النشط",
    colorClass: "text-secondary",
    glowRgba: "rgba(212, 188, 245, 0.4)",
    badgeGradientClass: "from-secondary-container to-surface-variant",
    isMax: false,
  },
  GOLD: {
    key: "GOLD",
    nameAr: "العضوية الذهبية",
    nameEn: "GOLD LEVEL",
    minUsd: 600,
    nextThresholdUsd: 1000,
    discountLabel: "2.5% إضافي",
    discountPercentOnly: "2.5%",
    cashbackRate: 0.015,
    cashbackLabel: "1.5% لمحفظتك",
    speedLabel: "أولوية VIP (<5 ثوانٍ)",
    supportLabel: "الدعم الذهبي السريع",
    icon: "military_tech",
    romanLabel: "GOLD ELITE",
    tagText: "المستوى الذهبي النشط",
    colorClass: "text-primary-container",
    glowRgba: "rgba(255, 196, 0, 0.5)",
    badgeGradientClass: "from-primary-container/40 to-surface-variant",
    isMax: false,
  },
  VIP: {
    key: "VIP",
    nameAr: "العضوية الملكية VIP",
    nameEn: "VIP ELITE MEMBER",
    minUsd: 1000,
    nextThresholdUsd: 1000,
    discountLabel: "5.0% إضافي",
    discountPercentOnly: "5.0%",
    cashbackRate: 0.03,
    cashbackLabel: "3.0% لمحفظتك",
    speedLabel: "فورية ملكية (Instant)",
    supportLabel: "مدير حساب خاص 24/7",
    icon: "crown",
    romanLabel: "ROYAL VIP",
    tagText: "التاج الملكي VIP 👑",
    colorClass: "text-primary",
    glowRgba: "rgba(255, 196, 0, 0.8)",
    badgeGradientClass: "from-primary-container to-secondary-container",
    isMax: true,
  },
};

interface QualifyingOrderRow {
  orderId: string;
  productName: string;
  icon: string;
  iconToneClass: string;
  dateText: string;
  amountUsd: string;
  cashbackUsd: string;
}

/**
 * Qualifying Loyalty Orders Mock Data (Matching Stitch reference `(8)/code.html`).
 * TODO(BACKEND): Replace with `loyaltyService.getQualifyingOrders()` API call.
 */
const QUALIFYING_ORDERS: QualifyingOrderRow[] = [
  {
    orderId: "#ORD-98421",
    productName: "ببجي موبايل 1800+300 UC شدات",
    icon: "sports_esports",
    iconToneClass: "text-primary-container",
    dateText: "14 أكتوبر 2025 - 18:24",
    amountUsd: "$24.99 USD",
    cashbackUsd: "+$0.12",
  },
  {
    orderId: "#ORD-98114",
    productName: "بطاقة Google Play أمريكي $50",
    icon: "redeem",
    iconToneClass: "text-secondary",
    dateText: "02 أكتوبر 2025 - 14:10",
    amountUsd: "$50.00 USD",
    cashbackUsd: "+$0.25",
  },
  {
    orderId: "#ORD-97520",
    productName: "فري فاير 2180+218 جوهرة",
    icon: "diamond",
    iconToneClass: "text-primary-container",
    dateText: "25 سبتمبر 2025 - 21:05",
    amountUsd: "$19.99 USD",
    cashbackUsd: "+$0.10",
  },
  {
    orderId: "#ORD-96942",
    productName: "شحن جواهر بيجو لايف Bigo Live 5000",
    icon: "videogame_asset",
    iconToneClass: "text-secondary",
    dateText: "10 سبتمبر 2025 - 11:30",
    amountUsd: "$105.00 USD",
    cashbackUsd: "+$0.52",
  },
];

export default function VipLevelsPage() {
  const [simulatedSpendUsd, setSimulatedSpendUsd] = useState<number>(350);
  const [refreshNotice, setRefreshNotice] = useState<string | null>(null);

  const currentTier = useMemo<TierConfig>(() => {
    if (simulatedSpendUsd >= 1000) return TIERS.VIP;
    if (simulatedSpendUsd >= 600) return TIERS.GOLD;
    return TIERS.SILVER;
  }, [simulatedSpendUsd]);

  const progressMetrics = useMemo(() => {
    if (currentTier.isMax) {
      return {
        pct: 100,
        progressInTier: 1000,
        neededTotal: 1000,
        remainingUsd: 0,
        nextTargetNameAr: "القمة الملكية المحققة",
        nextTargetMarker: "القمة ($1,000+)",
      };
    }

    const neededTotal = currentTier.nextThresholdUsd - currentTier.minUsd;
    const progressInTier = Math.max(0, simulatedSpendUsd - currentTier.minUsd);
    const remainingUsd = Math.max(
      0,
      currentTier.nextThresholdUsd - simulatedSpendUsd
    );
    const pct = Math.min(
      100,
      Math.round((progressInTier / neededTotal) * 100)
    );

    return {
      pct,
      progressInTier,
      neededTotal,
      remainingUsd,
      nextTargetNameAr:
        currentTier.key === "SILVER" ? "الذهبية (GOLD)" : "الملكية (VIP)",
      nextTargetMarker:
        currentTier.key === "SILVER"
          ? "المستوى التالي ($600)"
          : "المستوى الملكي ($1,000)",
    };
  }, [currentTier, simulatedSpendUsd]);

  const egpEquivalent = (simulatedSpendUsd * 50.5).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const handleRefreshLedger = () => {
    setRefreshNotice("تم تحديث سجل نقاط الولاء بنجاح ✨");
    setTimeout(() => setRefreshNotice(null), 2800);
  };

  return (
    <UserPageLayout showAnnouncementBar={false}>
      {refreshNotice && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-surface-container-high border border-primary-container/40 text-on-surface text-xs font-headline-md shadow-2xl flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-primary-container text-[18px]">
            check_circle
          </span>
          <span>{refreshNotice}</span>
        </div>
      )}

      {/* Header Breadcrumb & Quick Tier Preview Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div className="flex flex-col gap-space-xs">
          <div className="flex items-center gap-space-xs text-on-surface-variant font-label-md text-label-md">
            <Link
              href={USER_ROUTES.homeUser}
              className="hover:text-primary transition-colors"
            >
              لوحة التحكم
            </Link>
            <span className="material-symbols-outlined text-[14px]">
              chevron_left
            </span>
            <span className="text-primary-container font-semibold">
              برنامج الولاء ومستويات VIP
            </span>
          </div>

          <div className="flex items-center gap-space-sm">
            <div className="w-2.5 h-7 bg-primary-container rounded-full shadow-[0_0_12px_rgba(255,196,0,0.8)]" />
            <h1 className="font-headline-lg text-2xl md:text-headline-lg text-on-surface font-extrabold tracking-tight">
              نظام رتب الولاء وامتيازات VIP الملكية
            </h1>
          </div>
          <p className="font-body-md text-body-md text-on-surface-variant">
            استمتع بنسب استرداد نقدي كاش باك متزايدة، وخصومات استثنائية فورية
            مع كل طلب مؤهل داخل ركن روقان.
          </p>
        </div>

        {/* Quick Tier Preview Bar */}
        <div className="flex items-center gap-1.5 bg-surface-container p-1.5 rounded-xl border border-secondary-container/30 self-start lg:self-auto">
          <span className="text-[11px] text-on-surface-variant px-2 hidden sm:inline">
            معاينة سريعة:
          </span>
          <button
            type="button"
            onClick={() => setSimulatedSpendUsd(350)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              currentTier.key === "SILVER"
                ? "bg-primary-container text-on-primary-container shadow-md"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            الفضية ($350)
          </button>
          <button
            type="button"
            onClick={() => setSimulatedSpendUsd(750)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              currentTier.key === "GOLD"
                ? "bg-primary-container text-on-primary-container shadow-md"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            الذهبية ($750)
          </button>
          <button
            type="button"
            onClick={() => setSimulatedSpendUsd(1250)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              currentTier.key === "VIP"
                ? "bg-primary-container text-on-primary-container shadow-md"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            VIP الملكية ($1,250)
          </button>
        </div>
      </div>

      {/* 1. TOP HERO SECTION: Current User Status Card */}
      <div className="relative rounded-2xl p-space-lg md:p-space-xl overflow-hidden transition-all duration-500 shadow-2xl bg-surface-container-high/90 border border-secondary-container/35">
        <div className="absolute inset-0 bg-gradient-to-br from-transparent via-primary-container/5 to-transparent pointer-events-none" />

        {/* VIP Congratulatory Banner (Shown when VIP is reached) */}
        {currentTier.isMax && (
          <div className="mb-space-lg p-space-md rounded-xl bg-gradient-to-r from-primary-container/20 via-surface-container to-primary-container/20 shadow-md border border-primary-container/30 relative z-10">
            <div className="flex items-center justify-between flex-wrap gap-space-sm">
              <div className="flex items-center gap-space-sm">
                <div className="w-10 h-10 rounded-full bg-primary-container flex items-center justify-center text-on-primary-container shadow-[0_0_15px_rgba(255,196,0,0.6)] animate-pulse shrink-0">
                  <span className="material-symbols-outlined text-[24px]">
                    workspace_premium
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="font-title-md text-title-md font-bold text-primary">
                    تهانينا! لقد وصلت إلى أعلى رتبة (VIP LEVEL) الملكية
                  </span>
                  <span className="font-body-md text-body-md text-on-surface-variant">
                    تم تفعيل كافة الامتيازات الاستثنائية ودعم الواتساب المخصص
                    لحسابك مدى الحياة.
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-space-xs px-space-sm py-1 rounded-full bg-primary-container/20 text-primary-container font-label-sm text-label-sm font-bold">
                <span className="material-symbols-outlined text-[16px]">
                  verified
                </span>
                <span>عضوية نشطة دائمة</span>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-xl items-center relative z-10">
          {/* Tier Emblem & ID */}
          <div className="lg:col-span-4 flex flex-col items-center justify-center text-center">
            <div className="relative group">
              <div
                className="absolute -inset-4 rounded-full blur-2xl transition-all duration-700"
                style={{ backgroundColor: currentTier.glowRgba }}
              />
              <div className="relative w-44 h-44 rounded-full bg-surface-container-lowest flex items-center justify-center shadow-2xl transition-transform duration-500 hover:scale-105">
                <div
                  className={`w-36 h-36 rounded-full bg-gradient-to-tr ${currentTier.badgeGradientClass} flex flex-col items-center justify-center text-on-surface p-space-xs transition-all`}
                >
                  <span
                    className={`material-symbols-outlined text-[64px] ${currentTier.colorClass} transition-all`}
                  >
                    {currentTier.icon}
                  </span>
                  <span className="font-label-md text-label-md tracking-widest uppercase font-extrabold text-on-surface-variant mt-1">
                    {currentTier.romanLabel}
                  </span>
                </div>
              </div>

              <div
                className={`absolute -bottom-3 left-1/2 -translate-x-1/2 px-space-md py-1 rounded-full bg-surface-container font-label-sm text-label-sm font-bold shadow-lg flex items-center gap-1 whitespace-nowrap ${currentTier.colorClass}`}
              >
                <span className="material-symbols-outlined text-[14px]">
                  stars
                </span>
                <span>{currentTier.tagText}</span>
              </div>
            </div>

            <div className="mt-space-lg flex flex-col items-center">
              <span className="font-label-sm text-label-sm text-on-surface-variant">
                رقم الهوية الرقمية للمشترك
              </span>
              <span
                dir="ltr"
                className="font-title-md text-title-md font-bold text-on-surface tracking-wider"
              >
                RQAGENCY#94821
              </span>
            </div>
          </div>

          {/* Tier Info, Spend & Progress */}
          <div className="lg:col-span-8 flex flex-col gap-space-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md">
              <div>
                <div className="flex items-center gap-space-xs mb-1">
                  <span className="px-space-xs py-0.5 rounded-full bg-surface-container text-primary-container font-label-sm text-label-sm font-bold">
                    الحساب الحالي
                  </span>
                  <span className="font-label-sm text-label-sm text-on-surface-variant tracking-wider">
                    {currentTier.nameEn}
                  </span>
                </div>
                <h2 className="font-headline-lg text-2xl md:text-headline-lg font-black text-on-surface">
                  {currentTier.nameAr}
                </h2>
              </div>

              <div className="bg-surface-container rounded-xl p-space-md flex flex-col sm:items-end shadow-inner border border-secondary-container/25">
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  إجمالي المشتريات المؤهلة المحتسبة
                </span>
                <div className="flex items-baseline gap-space-xs mt-0.5" dir="ltr">
                  <span className="font-headline-lg text-2xl md:text-headline-lg font-black text-primary">
                    ${simulatedSpendUsd.toFixed(2)}
                  </span>
                  <span className="font-label-md text-label-md text-on-surface-variant font-bold">
                    USD
                  </span>
                </div>
                <span className="font-label-sm text-label-sm text-on-surface-variant/80">
                  ≈ {egpEquivalent} جنيه مصري (بسعر الصرف المعتمد)
                </span>
              </div>
            </div>

            {/* Progress Bar & Next Level Metrics */}
            <div className="bg-surface-container-low rounded-xl p-space-md flex flex-col gap-space-sm border border-secondary-container/25">
              <div className="flex items-center justify-between flex-wrap gap-space-xs">
                <div className="flex items-center gap-space-xs">
                  <span className="material-symbols-outlined text-primary-container text-[18px]">
                    trending_up
                  </span>
                  <span className="font-label-lg text-label-lg font-bold text-on-surface">
                    {currentTier.isMax
                      ? "لقد حققت أعلى رتبة ملكية في ركن روقان 👑"
                      : currentTier.key === "SILVER"
                        ? "التقدم نحو الرتبة الذهبية (GOLD LEVEL)"
                        : "التقدم نحو رتبة كبار العملاء (VIP LEVEL)"}
                  </span>
                </div>
                <div className="flex items-center gap-space-sm">
                  <span className="font-label-md text-label-md text-on-surface-variant">
                    {currentTier.isMax
                      ? "عضوية دائمة مدى الحياة مع أفضل نسبة كاش باك"
                      : `$${progressMetrics.progressInTier.toFixed(2)} من أصل $${progressMetrics.neededTotal.toFixed(2)} مطلوبة للترقية`}
                  </span>
                  <span className="px-space-xs py-0.5 rounded-md bg-primary-container/20 text-primary-container font-label-sm text-label-sm font-extrabold">
                    {currentTier.isMax
                      ? "100% مكتمل"
                      : `${progressMetrics.pct}%`}
                  </span>
                </div>
              </div>

              <div className="w-full h-3.5 bg-surface-container-highest rounded-full overflow-hidden relative shadow-inner p-0.5">
                <div
                  className="h-full bg-gradient-to-l from-primary-container via-primary-fixed to-secondary rounded-full transition-all duration-700 shadow-[0_0_12px_rgba(255,196,0,0.6)]"
                  style={{ width: `${progressMetrics.pct}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-on-surface-variant font-label-sm text-label-sm pt-1 flex-wrap gap-2">
                <span>المستوى الحالي (${currentTier.minUsd})</span>
                <div className="flex items-center gap-1 text-primary font-bold">
                  <span className="material-symbols-outlined text-[16px]">
                    bolt
                  </span>
                  <span>
                    {currentTier.isMax
                      ? "أنت في القمة! جميع المزايا مفعلة إلى الأبد"
                      : `متبقي $${progressMetrics.remainingUsd.toFixed(2)} فقط للوصول إلى ${progressMetrics.nextTargetNameAr}`}
                  </span>
                </div>
                <span>{progressMetrics.nextTargetMarker}</span>
              </div>
            </div>

            {/* Quick Tier Perks Snapshot */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-space-sm">
              <div className="bg-surface-container rounded-xl p-space-sm flex flex-col gap-0.5 border border-secondary-container/20">
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  الخصم الفوري الحالي
                </span>
                <span className="font-title-md text-title-md font-bold text-primary">
                  {currentTier.discountLabel}
                </span>
              </div>
              <div className="bg-surface-container rounded-xl p-space-sm flex flex-col gap-0.5 border border-secondary-container/20">
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  الكاش باك المباشر
                </span>
                <span className="font-title-md text-title-md font-bold text-tertiary">
                  {currentTier.cashbackLabel}
                </span>
              </div>
              <div className="bg-surface-container rounded-xl p-space-sm flex flex-col gap-0.5 border border-secondary-container/20">
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  أولوية الشحن والتنفيذ
                </span>
                <span className="font-title-md text-title-md font-bold text-on-surface">
                  {currentTier.speedLabel}
                </span>
              </div>
              <div className="bg-surface-container rounded-xl p-space-sm flex flex-col gap-0.5 border border-secondary-container/20">
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  الدعم المخصص
                </span>
                <span className="font-title-md text-title-md font-bold text-on-surface">
                  {currentTier.supportLabel}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. THE 3 TIER COMPARISON CARDS */}
      <div className="flex flex-col gap-space-md">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex flex-col">
            <h2 className="font-headline-md text-headline-md font-bold text-on-surface">
              مقارنة المستويات والمزايا الحصرية
            </h2>
            <span className="font-body-md text-body-md text-on-surface-variant">
              اختر المستوى المناسب وتعرّف على الفوارق الجوهرية لكل فئة
            </span>
          </div>
          <span className="inline-flex items-center gap-1 font-label-md text-label-md text-on-surface-variant bg-surface-container px-space-sm py-1 rounded-lg border border-secondary-container/25">
            <span className="material-symbols-outlined text-[16px]">
              verified_user
            </span>
            <span>ترقية تراكمية تلقائية</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-space-lg">
          {/* TIER 1: SILVER */}
          <div
            className={`group relative rounded-2xl p-space-lg flex flex-col justify-between transition-all duration-300 shadow-xl overflow-hidden border ${
              currentTier.key === "SILVER"
                ? "bg-surface-container-high border-primary-container/60 md:scale-[1.02] shadow-[0_0_25px_rgba(255,196,0,0.2)]"
                : "bg-surface-container border-secondary-container/30"
            }`}
          >
            <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-secondary-fixed via-secondary to-secondary-fixed-dim" />
            <div className="flex flex-col gap-space-md">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-space-sm">
                  <div className="w-12 h-12 rounded-xl bg-surface-container-high flex items-center justify-center text-secondary shadow-md">
                    <span className="material-symbols-outlined text-[28px]">
                      shield
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-headline-md text-headline-md font-extrabold text-on-surface">
                      العضوية الفضية
                    </span>
                    <span className="font-label-sm text-label-sm text-secondary tracking-widest font-semibold uppercase">
                      SILVER LEVEL
                    </span>
                  </div>
                </div>
                <span className="px-space-xs py-1 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm font-bold flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px]">
                    check_circle
                  </span>
                  <span>
                    {currentTier.key === "SILVER" ? "مستواك الحالي" : "مكتمل"}
                  </span>
                </span>
              </div>

              <div className="bg-surface-container-low rounded-xl p-space-sm flex items-baseline justify-between">
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  الحد الأدنى للإنفاق المؤهل:
                </span>
                <span className="font-title-md text-title-md font-bold text-on-surface">
                  $100{" "}
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    USD
                  </span>
                </span>
              </div>

              <div className="flex flex-col gap-space-sm pt-space-xs">
                <span className="font-label-md text-label-md font-bold text-primary">
                  المزايا والحوافز الفضية:
                </span>
                <div className="flex items-start gap-space-xs">
                  <span className="material-symbols-outlined text-secondary text-[18px] shrink-0 mt-0.5">
                    percent
                  </span>
                  <span className="font-body-md text-body-md text-on-surface">
                    خصم <strong className="font-bold">1% إضافي</strong> على
                    جميع بطاقات الألعاب الرقمية.
                  </span>
                </div>
                <div className="flex items-start gap-space-xs">
                  <span className="material-symbols-outlined text-tertiary-container text-[18px] shrink-0 mt-0.5">
                    savings
                  </span>
                  <span className="font-body-md text-body-md text-on-surface">
                    استرداد نقدي (Cashback) فوري بنسبة{" "}
                    <strong className="text-tertiary font-bold">0.5%</strong>{" "}
                    بالمحفظة.
                  </span>
                </div>
                <div className="flex items-start gap-space-xs">
                  <span className="material-symbols-outlined text-secondary text-[18px] shrink-0 mt-0.5">
                    speed
                  </span>
                  <span className="font-body-md text-body-md text-on-surface">
                    أولوية معالجة الطلبات بالخوادم الفورية خلال 10 ثوانٍ.
                  </span>
                </div>
                <div className="flex items-start gap-space-xs">
                  <span className="material-symbols-outlined text-secondary text-[18px] shrink-0 mt-0.5">
                    badge
                  </span>
                  <span className="font-body-md text-body-md text-on-surface">
                    شارة فضية مميزة بجوار اسم المستخدم في المحادثات والدعم.
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-space-lg pt-space-md">
              <button
                type="button"
                onClick={() => setSimulatedSpendUsd(350)}
                className="w-full py-space-sm px-space-md rounded-xl bg-surface-container-high hover:bg-surface-variant text-on-surface font-label-lg text-label-lg font-bold transition-all text-center cursor-pointer"
              >
                عرض معاينة المستوى
              </button>
            </div>
          </div>

          {/* TIER 2: GOLD */}
          <div
            className={`group relative rounded-2xl p-space-lg flex flex-col justify-between transition-all duration-300 shadow-xl overflow-hidden border ${
              currentTier.key === "GOLD"
                ? "bg-surface-container-high border-primary-container/60 md:scale-[1.02] shadow-[0_0_25px_rgba(255,196,0,0.25)]"
                : "bg-surface-container border-secondary-container/30"
            }`}
          >
            <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-primary via-primary-container to-surface-tint" />
            <div className="flex flex-col gap-space-md">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-space-sm">
                  <div className="w-12 h-12 rounded-xl bg-primary-container/20 flex items-center justify-center text-primary-container shadow-[0_0_15px_rgba(255,196,0,0.3)]">
                    <span className="material-symbols-outlined text-[28px]">
                      military_tech
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-headline-md text-headline-md font-extrabold text-on-surface">
                      العضوية الذهبية
                    </span>
                    <span className="font-label-sm text-label-sm text-primary-container tracking-widest font-semibold uppercase">
                      GOLD LEVEL
                    </span>
                  </div>
                </div>
                <span className="px-space-xs py-1 rounded-full bg-surface-container-high text-on-surface-variant font-label-sm text-label-sm font-bold">
                  {currentTier.key === "GOLD"
                    ? "مستواك الحالي"
                    : simulatedSpendUsd >= 600
                      ? "مكتمل"
                      : `تحتاج $${Math.max(0, 600 - simulatedSpendUsd).toFixed(0)}`}
                </span>
              </div>

              <div className="bg-surface-container-low rounded-xl p-space-sm flex items-baseline justify-between">
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  الحد الأدنى للإنفاق المؤهل:
                </span>
                <span className="font-title-md text-title-md font-bold text-primary-container">
                  $600{" "}
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    USD
                  </span>
                </span>
              </div>

              <div className="flex flex-col gap-space-sm pt-space-xs">
                <span className="font-label-md text-label-md font-bold text-primary-container">
                  المزايا والحوافز الذهبية:
                </span>
                <div className="flex items-start gap-space-xs">
                  <span className="material-symbols-outlined text-primary-container text-[18px] shrink-0 mt-0.5">
                    percent
                  </span>
                  <span className="font-body-md text-body-md text-on-surface">
                    خصم <strong className="text-primary font-bold">2.5%</strong>{" "}
                    على شحن شدات وجواهر الألعاب والبطاقات.
                  </span>
                </div>
                <div className="flex items-start gap-space-xs">
                  <span className="material-symbols-outlined text-tertiary-container text-[18px] shrink-0 mt-0.5">
                    savings
                  </span>
                  <span className="font-body-md text-body-md text-on-surface">
                    كاش باك فوري{" "}
                    <strong className="text-tertiary font-bold">1.5%</strong>{" "}
                    يُضاف تلقائياً مع كل طلب مكتمل.
                  </span>
                </div>
                <div className="flex items-start gap-space-xs">
                  <span className="material-symbols-outlined text-primary-container text-[18px] shrink-0 mt-0.5">
                    bolt
                  </span>
                  <span className="font-body-md text-body-md text-on-surface">
                    معالجة فائقة السرعة VIP في خوادم الشحن الآلي المباشر.
                  </span>
                </div>
                <div className="flex items-start gap-space-xs">
                  <span className="material-symbols-outlined text-primary-container text-[18px] shrink-0 mt-0.5">
                    support_agent
                  </span>
                  <span className="font-body-md text-body-md text-on-surface">
                    دعم فني ذو أولوية وتنبيهات مبكرة للصفقات الحصرية قبل
                    الجميع.
                  </span>
                </div>
                <div className="flex items-start gap-space-xs">
                  <span className="material-symbols-outlined text-primary-container text-[18px] shrink-0 mt-0.5">
                    star
                  </span>
                  <span className="font-body-md text-body-md text-on-surface">
                    شارة ذهبية متوهجة بالحساب وحزمة هدايا رمزية بالمناسبات.
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-space-lg pt-space-md">
              <button
                type="button"
                onClick={() => setSimulatedSpendUsd(750)}
                className="w-full py-space-sm px-space-md rounded-xl bg-surface-container-high hover:bg-primary-container hover:text-on-primary-container text-on-surface font-label-lg text-label-lg font-bold transition-all text-center cursor-pointer"
              >
                معاينة الامتيازات الذهبية
              </button>
            </div>
          </div>

          {/* TIER 3: VIP ELITE */}
          <div
            className={`group relative rounded-2xl p-space-lg flex flex-col justify-between transition-all duration-300 shadow-2xl overflow-hidden border ${
              currentTier.key === "VIP"
                ? "bg-surface-container-high border-primary-container md:scale-[1.02] shadow-[0_0_30px_rgba(255,196,0,0.3)]"
                : "bg-surface-container border-secondary-container/30"
            }`}
          >
            <div className="absolute top-0 right-0 left-0 h-1.5 bg-gradient-to-r from-primary-container via-tertiary to-primary-fixed shadow-[0_0_15px_rgba(255,196,0,0.8)]" />
            <div className="flex flex-col gap-space-md">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-space-sm">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-primary-container to-primary flex items-center justify-center text-on-primary-container shadow-[0_0_20px_rgba(255,196,0,0.5)]">
                    <span className="material-symbols-outlined text-[28px]">
                      crown
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-headline-md text-headline-md font-extrabold text-primary">
                      العضوية الملكية VIP
                    </span>
                    <span className="font-label-sm text-label-sm text-primary-fixed-dim tracking-widest font-semibold uppercase">
                      VIP ELITE LEVEL
                    </span>
                  </div>
                </div>
                <span className="px-space-xs py-1 rounded-full bg-primary-container/20 text-primary-container font-label-sm text-label-sm font-bold flex items-center gap-1 shadow-[0_0_10px_rgba(255,196,0,0.2)]">
                  {currentTier.key === "VIP"
                    ? "مستواك الحالي 👑"
                    : "القمة الملكية 👑"}
                </span>
              </div>

              <div className="bg-surface-container-low rounded-xl p-space-sm flex items-baseline justify-between">
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  الحد الأدنى للإنفاق المؤهل:
                </span>
                <span className="font-title-md text-title-md font-bold text-primary">
                  $1,000+{" "}
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    USD
                  </span>
                </span>
              </div>

              <div className="flex flex-col gap-space-sm pt-space-xs">
                <span className="font-label-md text-label-md font-bold text-primary">
                  امتيازات النخبة VIP الحصرية:
                </span>
                <div className="flex items-start gap-space-xs">
                  <span className="material-symbols-outlined text-primary-container text-[18px] shrink-0 mt-0.5">
                    diamond
                  </span>
                  <span className="font-body-md text-body-md text-on-surface">
                    خصم استثنائي{" "}
                    <strong className="text-primary font-bold">
                      يصل إلى 5%
                    </strong>{" "}
                    على كافة المنتجات وباقات الشحن.
                  </span>
                </div>
                <div className="flex items-start gap-space-xs">
                  <span className="material-symbols-outlined text-tertiary-container text-[18px] shrink-0 mt-0.5">
                    account_balance_wallet
                  </span>
                  <span className="font-body-md text-body-md text-on-surface">
                    كاش باك{" "}
                    <strong className="text-tertiary font-bold">
                      3% رصيد مجاني فوري
                    </strong>{" "}
                    يُودع مباشرة في المحفظة.
                  </span>
                </div>
                <div className="flex items-start gap-space-xs">
                  <span className="material-symbols-outlined text-tertiary text-[18px] shrink-0 mt-0.5">
                    chat
                  </span>
                  <span className="font-body-md text-body-md text-on-surface">
                    مدير حساب خاص وقناة دعم VIP عبر واتساب على مدار 24/7.
                  </span>
                </div>
                <div className="flex items-start gap-space-xs">
                  <span className="material-symbols-outlined text-primary-container text-[18px] shrink-0 mt-0.5">
                    inventory_2
                  </span>
                  <span className="font-body-md text-body-md text-on-surface">
                    إمكانية طلب بطاقات وشحنات ضخمة بأسعار جملة مخصصة.
                  </span>
                </div>
                <div className="flex items-start gap-space-xs">
                  <span className="material-symbols-outlined text-primary-container text-[18px] shrink-0 mt-0.5">
                    workspace_premium
                  </span>
                  <span className="font-body-md text-body-md text-on-surface">
                    تاج نيون ملكي مميز وإطار ذهبي مضيء في كل أنحاء المتجر.
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-space-lg pt-space-md">
              <button
                type="button"
                onClick={() => setSimulatedSpendUsd(1250)}
                className="w-full py-space-sm px-space-md rounded-xl bg-primary-container text-on-primary-container font-label-lg text-label-lg font-bold shadow-[0_0_16px_rgba(255,196,0,0.3)] hover:scale-[1.02] transition-all text-center cursor-pointer"
              >
                معاينة قمة VIP الملكية
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3. INTERACTIVE TIER SIMULATOR / PROGRESS CALCULATOR */}
      <div className="bg-surface-container rounded-2xl p-space-lg flex flex-col gap-space-md shadow-xl border border-secondary-container/30">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-space-sm">
            <div className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center text-primary-container">
              <span className="material-symbols-outlined text-[22px]">
                calculate
              </span>
            </div>
            <div className="flex flex-col">
              <h3 className="font-title-md text-title-md font-bold text-on-surface">
                حاسبة ومحاكاة ترقية المشتريات
              </h3>
              <span className="font-body-md text-body-md text-on-surface-variant">
                حرّك المؤشر لمعرفة المستوى المتوقع، قيمة الوفر الفوري، والكاش
                باك لحسابك
              </span>
            </div>
          </div>
          <span className="text-xs text-on-surface-variant">
            العملة المحسوبة:{" "}
            <strong className="text-primary-container">
              الدولار الأمريكي ($)
            </strong>
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-center">
          {/* Slider Column */}
          <div className="lg:col-span-6 space-y-3 bg-surface-container-low p-space-md rounded-2xl border border-secondary-container/25">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-on-surface">
                قيمة مشترياتك الإجمالية المستهدفة:
              </span>
              <span
                dir="ltr"
                className="font-headline-md text-lg font-extrabold text-primary-container"
              >
                ${simulatedSpendUsd} USD
              </span>
            </div>

            <input
              type="range"
              min={100}
              max={1500}
              step={25}
              value={simulatedSpendUsd}
              onChange={(e) => setSimulatedSpendUsd(Number(e.target.value))}
              aria-label="محاكي قيمة المشتريات بالدولار"
              className="w-full accent-primary-container cursor-pointer"
            />

            <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
              <span>$100 (فضية)</span>
              <span>$600 (ذهبية)</span>
              <span>$1,000+ (VIP)</span>
              <span>$1,500</span>
            </div>

            <div className="p-3 rounded-xl bg-surface-container text-xs text-on-surface-variant flex items-start gap-2">
              <span className="material-symbols-outlined text-primary-container text-[18px] shrink-0 mt-0.5">
                info
              </span>
              <span>
                {currentTier.isMax
                  ? `رائع! بإنفاق $${simulatedSpendUsd}، أصبحت ضمن النخبة الملكية (VIP ELITE) ولديك أعلى كاش باك 3% وخصومات تصل 5%.`
                  : `بإنفاق $${simulatedSpendUsd}، أنت الآن في رتبة (${currentTier.nameAr}) وتحتاج $${progressMetrics.remainingUsd.toFixed(2)} للوصول للمستوى التالي والاستمتاع بمزايا أضخم.`}
              </span>
            </div>
          </div>

          {/* 4 Live Result Boxes */}
          <div className="lg:col-span-6 grid grid-cols-2 gap-3">
            <div className="bg-surface-container-low p-4 rounded-2xl border border-secondary-container/25">
              <span className="text-[11px] text-on-surface-variant block">
                الرتبة المكتسبة
              </span>
              <strong className="font-headline-md text-base font-extrabold text-secondary block mt-1">
                {currentTier.nameEn}
              </strong>
              <span className="text-[10px] text-on-surface-variant">
                تأهّل تلقائي
              </span>
            </div>

            <div className="bg-surface-container-low p-4 rounded-2xl border border-secondary-container/25">
              <span className="text-[11px] text-on-surface-variant block">
                نسبة الخصم الدائم
              </span>
              <strong className="font-headline-md text-base font-extrabold text-primary-container block mt-1">
                {currentTier.discountPercentOnly}
              </strong>
              <span className="text-[10px] text-on-surface-variant">
                وفر فوري مع كل طلب
              </span>
            </div>

            <div className="bg-surface-container-low p-4 rounded-2xl border border-secondary-container/25">
              <span className="text-[11px] text-on-surface-variant block">
                كاش باك محفظتك
              </span>
              <strong
                dir="ltr"
                className="font-headline-md text-base font-extrabold text-tertiary block mt-1 text-right"
              >
                ${(simulatedSpendUsd * currentTier.cashbackRate).toFixed(2)}
              </strong>
              <span className="text-[10px] text-on-surface-variant">
                يُرد لمحفظتك
              </span>
            </div>

            <div className="bg-surface-container-low p-4 rounded-2xl border border-secondary-container/25">
              <span className="text-[11px] text-on-surface-variant block">
                متبقي للرتبة التالية
              </span>
              <strong
                dir="ltr"
                className="font-headline-md text-base font-extrabold text-on-surface block mt-1 text-right"
              >
                ${progressMetrics.remainingUsd.toFixed(2)}
              </strong>
              <span className="text-[10px] text-on-surface-variant">
                {progressMetrics.nextTargetNameAr}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. RULES OF CALCULATION & TRANSPARENCY PANEL */}
      <div className="bg-surface-container rounded-2xl p-space-lg flex flex-col gap-space-md shadow-xl border border-secondary-container/25">
        <div className="flex items-center gap-space-sm">
          <div className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center text-primary-container">
            <span className="material-symbols-outlined text-[22px]">
              policy
            </span>
          </div>
          <div className="flex flex-col">
            <h3 className="font-title-md text-title-md font-bold text-on-surface">
              شروط وقواعد احتساب مستوى الولاء والتصنيف
            </h3>
            <span className="font-body-md text-body-md text-on-surface-variant">
              نلتزم بالشفافية الكاملة لضمان حقوق كافة المستخدمين في نظام النقاط
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-space-md pt-space-xs">
          <div className="bg-surface-container-low rounded-xl p-space-md flex items-start gap-space-sm">
            <div className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-tertiary shrink-0">
              <span className="material-symbols-outlined text-[18px]">
                check_circle
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-title-md text-title-md font-bold text-on-surface">
                الطلبات المكتملة فقط
              </span>
              <p className="font-body-md text-body-md text-on-surface-variant">
                يتم احتساب المبالغ بمجرد تسليم الطلب بنجاح واعتماده في السجل
                المالي للنظام.
              </p>
            </div>
          </div>

          <div className="bg-surface-container-low rounded-xl p-space-md flex items-start gap-space-sm">
            <div className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-error shrink-0">
              <span className="material-symbols-outlined text-[18px]">
                cancel
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-title-md text-title-md font-bold text-on-surface">
                استبعاد إيداع المحفظة
              </span>
              <p className="font-body-md text-body-md text-on-surface-variant">
                إيداع الرصيد الخام لا يُحتسب كنقاط، إنما تُحتسب عمليات الشراء
                الفعلية للبطاقات والشحن.
              </p>
            </div>
          </div>

          <div className="bg-surface-container-low rounded-xl p-space-md flex items-start gap-space-sm">
            <div className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-error shrink-0">
              <span className="material-symbols-outlined text-[18px]">
                published_with_changes
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-title-md text-title-md font-bold text-on-surface">
                استبعاد المرتجعات تلقائياً
              </span>
              <p className="font-body-md text-body-md text-on-surface-variant">
                أي طلب يتم استرداد قيمته لخلل فني يُخصم مبلغه المالي تلقائياً من
                إجمالي نقاط الرتبة.
              </p>
            </div>
          </div>

          <div className="bg-surface-container-low rounded-xl p-space-md flex items-start gap-space-sm">
            <div className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-primary-container shrink-0">
              <span className="material-symbols-outlined text-[18px]">
                lock
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-title-md text-title-md font-bold text-on-surface">
                حماية المستوى الدائم
              </span>
              <p className="font-body-md text-body-md text-on-surface-variant">
                لا تنخفض رتبتك عند استهلاك الرصيد في المحفظة، فالترقية مبنية على
                التراكم الإيجابي التاريخي.
              </p>
            </div>
          </div>

          <div className="bg-surface-container-low rounded-xl p-space-md flex items-start gap-space-sm">
            <div className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-primary-container shrink-0">
              <span className="material-symbols-outlined text-[18px]">
                currency_exchange
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-title-md text-title-md font-bold text-on-surface">
                دعم العملات المتعددة
              </span>
              <p className="font-body-md text-body-md text-on-surface-variant">
                تتحول كافة المشتريات بالجنيه المصري (EGP) أو العملات الخليجية
                إلى المعادل بالدولار فوراً.
              </p>
            </div>
          </div>

          <div className="bg-surface-container-low rounded-xl p-space-md flex items-start gap-space-sm">
            <div className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-secondary shrink-0">
              <span className="material-symbols-outlined text-[18px]">
                verified
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-title-md text-title-md font-bold text-on-surface">
                صلاحية العضوية
              </span>
              <p className="font-body-md text-body-md text-on-surface-variant">
                تبقى مستويات الولاء صالحة ونشطة طوال مدة نشاط الحساب وإجرائه
                طلباً واحداً كل 6 أشهر.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 5. RECENT QUALIFYING ORDERS LEDGER */}
      <div className="bg-surface-container rounded-2xl p-space-lg flex flex-col gap-space-md shadow-xl border border-secondary-container/25">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
          <div className="flex items-center gap-space-sm">
            <div className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center text-primary-container">
              <span className="material-symbols-outlined text-[22px]">
                receipt_long
              </span>
            </div>
            <div className="flex flex-col">
              <h3 className="font-title-md text-title-md font-bold text-on-surface">
                سجل آخر المشتريات المحتسبة في الولاء
              </h3>
              <span className="font-body-md text-body-md text-on-surface-variant">
                الطلبات المسلمة التي ساهمت فعلياً في زيادة رصيد تقدمك الحالي
              </span>
            </div>
          </div>

          <Link
            href={USER_ROUTES.transfer}
            className="font-label-md text-label-md text-primary-container hover:text-primary transition-colors flex items-center gap-1"
          >
            <span>عرض كامل المعاملات المالية</span>
            <span className="material-symbols-outlined text-[16px]">
              chevron_left
            </span>
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-surface-container-high text-on-surface-variant font-label-md text-label-md">
                <th className="p-space-sm rounded-r-lg">رقم الطلب</th>
                <th className="p-space-sm">الخدمة / المنتج</th>
                <th className="p-space-sm">تاريخ الشراء</th>
                <th className="p-space-sm">المبلغ بالدولار ($)</th>
                <th className="p-space-sm">الكاش باك المضاف</th>
                <th className="p-space-sm rounded-l-lg">حالة الاحتساب</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-high font-body-md text-body-md text-on-surface">
              {QUALIFYING_ORDERS.map((row) => (
                <tr
                  key={row.orderId}
                  className="hover:bg-surface-container-high/40 transition-colors"
                >
                  <td
                    dir="ltr"
                    className="p-space-sm font-label-md text-label-md font-mono text-primary font-bold text-right"
                  >
                    {row.orderId}
                  </td>
                  <td className="p-space-sm flex items-center gap-space-xs">
                    <span
                      className={`w-7 h-7 rounded-lg bg-surface-container-high flex items-center justify-center shrink-0 ${row.iconToneClass}`}
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        {row.icon}
                      </span>
                    </span>
                    <span>{row.productName}</span>
                  </td>
                  <td className="p-space-sm text-on-surface-variant">
                    {row.dateText}
                  </td>
                  <td dir="ltr" className="p-space-sm font-bold text-right">
                    {row.amountUsd}
                  </td>
                  <td
                    dir="ltr"
                    className="p-space-sm font-bold text-tertiary text-right"
                  >
                    {row.cashbackUsd}
                  </td>
                  <td className="p-space-sm">
                    <span className="inline-flex items-center gap-1 px-space-xs py-0.5 rounded-full bg-tertiary-container/20 text-tertiary-container font-label-sm text-label-sm font-bold">
                      <span className="material-symbols-outlined text-[14px]">
                        verified
                      </span>
                      <span>مكتسب في الولاء</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-on-surface-variant font-label-sm text-label-sm pt-space-xs">
          <span className="flex items-center gap-1">
            <span className="material-symbols-outlined text-primary-container text-[16px]">
              sync
            </span>
            <span>
              يتم تحديث إجمالي نقاط الولاء تلقائياً وبشكل فوري بعد كل معاملة
              شراء ناجحة.
            </span>
          </span>
          <button
            type="button"
            onClick={handleRefreshLedger}
            className="text-primary hover:underline font-bold cursor-pointer"
          >
            تحديث السجل
          </button>
        </div>
      </div>
    </UserPageLayout>
  );
}
