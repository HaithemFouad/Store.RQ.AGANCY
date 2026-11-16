"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { USER_ROUTES } from "@/data/user-data";

type PackageFilter = "all" | "bonus" | "economy" | "mega";

interface PubgPackage {
  id: string;
  name: string;
  totalUcLabel: string;
  priceText: string;
  priceNum: string;
  types: Array<Exclude<PackageFilter, "all">>;
  searchTerms: string;
  topLeftBadge: string;
  topLeftTone: "mint" | "purple" | "neutral";
  topRightBadge: string;
  topRightTone: "neutral" | "mint" | "gold";
  imageUrl: string;
}

const PUBG_HERO_BANNER_URL =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuAwvaT4aaazDnfWU02p2iEYqFKvRe-rSD7NQTeVymIbFiJmy8vNGDGOVf8iMMP0i5JliyVwUckd5j8U6JtpN73IYInz2PbfiITyYdDEILHJI397M_SM0hr8ZTrpC1-z57Ai_fq07ySFvZknfmYyvDkOVMJC4K45VA-Ie3rC3MnU4UvAiR5yfLaIr3P6UioLZ60gNqQpjRHWl4GopykWQoyBOVBtBu3S25EkHhbN5fKQ";

const PUBG_UC_IMAGE_URL =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuDmzscMXsTb4tN9gFDgOOOWvVDRsfet00KLYTFB3AG1evOkvZoxzsu5NU21XwQlX0wiDmKrbG_YvWgwm5P0LZXZvX3YXMHx8BOjsqQcB1kM6SnKcjo5cSIko4bHhdjSXgizFA1gVPB9mCzrqIKH5xJZ2iRCn1wYPVEAPKo-5jGugGyL30T95OmxejGZ0o5el61-LW83hEvH8-n6249fEGgtYA_-7u-w8OS-ifze5WP-";

/**
 * PUBG Mobile Global UC Packages (Matching Stitch reference `pubg_mobile_global/code.html`).
 * TODO(BACKEND): Replace `PUBG_PACKAGES` with `catalogService.getGamePackages("pubg-mobile-global")`.
 */
const PUBG_PACKAGES: PubgPackage[] = [
  {
    id: "pubg-1500-300",
    name: "1500 UC + 300 Bonus",
    totalUcLabel: "1,800 UC إجمالي الشدات",
    priceText: "1,150 ج.م",
    priceNum: "1,150",
    types: ["bonus", "mega"],
    searchTerms: "1500 300 bonus 1800",
    topLeftBadge: "+300 شدة مجانية 🔥",
    topLeftTone: "mint",
    topRightBadge: "شحن فوري بالآيدي",
    topRightTone: "neutral",
    imageUrl: PUBG_UC_IMAGE_URL,
  },
  {
    id: "pubg-600-60",
    name: "600 UC + 60 Bonus",
    totalUcLabel: "660 UC إجمالي الشدات",
    priceText: "480 ج.م",
    priceNum: "480",
    types: ["bonus"],
    searchTerms: "600 60 bonus 660 الأكثر مبيعا",
    topLeftBadge: "الأكثر مبيعاً ⭐",
    topLeftTone: "purple",
    topRightBadge: "+60 شدة مجانية",
    topRightTone: "mint",
    imageUrl: PUBG_UC_IMAGE_URL,
  },
  {
    id: "pubg-300-25",
    name: "300 UC + 25 Bonus",
    totalUcLabel: "325 UC إجمالي الشدات",
    priceText: "250 ج.م",
    priceNum: "250",
    types: ["bonus", "economy"],
    searchTerms: "300 25 bonus 325",
    topLeftBadge: "+25 شدة مجانية",
    topLeftTone: "neutral",
    topRightBadge: "شحن فوري",
    topRightTone: "gold",
    imageUrl: PUBG_UC_IMAGE_URL,
  },
  {
    id: "pubg-60",
    name: "60 UC",
    totalUcLabel: "60 UC شدة أساسية",
    priceText: "55 ج.م",
    priceNum: "55",
    types: ["economy"],
    searchTerms: "60 اقتصادية أساسية",
    topLeftBadge: "الباقة الاقتصادية",
    topLeftTone: "neutral",
    topRightBadge: "فوري",
    topRightTone: "gold",
    imageUrl: PUBG_UC_IMAGE_URL,
  },
];

export default function PubgMobileGlobalPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<PackageFilter>("all");
  const [selectedPkg, setSelectedPkg] = useState<PubgPackage | null>(null);
  const [playerId, setPlayerId] = useState("");
  const [isPlayerVerified, setIsPlayerVerified] = useState(false);
  const [idError, setIdError] = useState<string | null>(null);
  const [isLiked, setIsLiked] = useState<boolean>(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const filteredPackages = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return PUBG_PACKAGES.filter((pkg) => {
      const matchesFilter =
        activeFilter === "all" || pkg.types.includes(activeFilter);
      const matchesQuery =
        !query ||
        pkg.name.toLowerCase().includes(query) ||
        pkg.searchTerms.toLowerCase().includes(query);
      return matchesFilter && matchesQuery;
    });
  }, [searchQuery, activeFilter]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3800);
  };

  const handleOpenModal = (pkg: PubgPackage) => {
    setSelectedPkg(pkg);
    setPlayerId("");
    setIsPlayerVerified(false);
    setIdError(null);
  };

  const handleVerifyPlayer = () => {
    if (playerId.trim().length < 5) {
      setIdError("يرجى إدخال معرّف اللاعب بشكل صحيح للمتابعة.");
      return;
    }
    setIdError(null);
    setIsPlayerVerified(true);
  };

  const handleConfirmPurchase = () => {
    if (!selectedPkg) return;
    if (playerId.trim().length < 5) {
      setIdError("يرجى إدخال معرّف اللاعب بشكل صحيح للمتابعة.");
      return;
    }
    // TODO(BACKEND): Call `ordersService.createPubgOrder({ packageId: selectedPkg.id, playerId, paymentMethod })`
    const pkgName = selectedPkg.name;
    const pid = playerId.trim();
    setSelectedPkg(null);
    showToast(
      `تم إرسال طلب شحن (${pkgName}) للمعرّف ${pid} بنجاح وجاري التسليم الفوري! ⚡`
    );
  };

  return (
    <UserPageLayout showAnnouncementBar={false}>
      {toastMessage && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-5 py-3 rounded-xl bg-tertiary-container text-on-tertiary-container shadow-[0_8px_30px_rgba(0,201,120,0.4)] font-label-lg text-xs md:text-sm font-bold"
        >
          <span className="material-symbols-outlined text-[22px]">
            check_circle
          </span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Breadcrumbs & Top Navigation Action */}
      <div className="flex flex-wrap items-center justify-between gap-space-sm">
        <nav className="flex items-center gap-2 font-label-md text-label-md text-on-surface-variant">
          <Link
            href={USER_ROUTES.homeUser}
            className="hover:text-primary-container transition-colors flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[16px]">home</span>
            <span>الرئيسية</span>
          </Link>
          <span className="text-outline text-xs">/</span>
          <Link
            href={USER_ROUTES.games}
            className="hover:text-primary-container transition-colors"
          >
            الألعاب
          </Link>
          <span className="text-outline text-xs">/</span>
          <span className="text-primary font-bold">PUBG Mobile Global</span>
        </nav>

        <Link
          href={USER_ROUTES.games}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high text-on-surface hover:bg-surface-container-highest hover:text-primary-container transition-all font-label-md text-label-md shadow-sm"
        >
          <span className="material-symbols-outlined text-[18px]">
            arrow_forward
          </span>
          <span>العودة إلى قائمة الألعاب</span>
        </Link>
      </div>

      {/* 2. Game Hero Promotional Banner */}
      <div className="relative w-full rounded-2xl overflow-hidden shadow-2xl bg-surface-container-low border border-secondary-container/30">
        <div className="relative w-full min-h-[280px] md:min-h-[340px] flex items-end">
          <Image
            src={PUBG_HERO_BANNER_URL}
            alt="PUBG Mobile Global Banner"
            fill
            priority
            className="object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/85 to-surface-container-lowest/40" />
          <div className="absolute inset-0 bg-gradient-to-r from-surface via-surface/70 to-transparent" />

          <div className="relative z-10 p-space-md md:p-space-lg w-full max-w-3xl flex flex-col gap-space-sm">
            <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm shadow-md">
              <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
              <span>شحن تلقائي ومباشر (API فوري)</span>
            </div>

            <div className="flex flex-col gap-1">
              <h1 className="font-headline-xl text-headline-xl-mobile md:text-headline-xl text-on-surface font-extrabold tracking-tight flex items-center gap-2 flex-wrap">
                <span>PUBG Mobile Global</span>
                <span className="text-primary-container font-headline-md text-headline-md font-normal">
                  (ببجي موبايل)
                </span>
              </h1>
              <p className="font-body-lg text-body-md md:text-body-lg text-on-surface-variant max-w-2xl">
                شحن شدات UC فورياً بالمعرّف (Player ID) – تسليم آلي معتمد
                بنسبة 100% بدون انتظار وبأفضل الأسعار التنافسية.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container/90 text-primary-container font-label-md text-label-md backdrop-blur-md shadow-sm">
                <span className="material-symbols-outlined text-[16px]">
                  bolt
                </span>
                <span>تسليم فوري في ثوانٍ</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container/90 text-tertiary-container font-label-md text-label-md backdrop-blur-md shadow-sm">
                <span className="material-symbols-outlined text-[16px]">
                  verified_user
                </span>
                <span>شحن رسمي ومضمون 100%</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container/90 text-secondary font-label-md text-label-md backdrop-blur-md shadow-sm">
                <span className="material-symbols-outlined text-[16px]">
                  diamond
                </span>
                <span>أسعار منافسة وباقات مميزة</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Search & Interactive Filter Bar */}
      <div className="w-full bg-surface-container p-space-md rounded-xl shadow-md flex flex-col md:flex-row items-stretch md:items-center justify-between gap-space-md border border-secondary-container/25">
        <div className="relative flex-1">
          <span className="material-symbols-outlined absolute right-3.5 top-1/2 -translate-y-1/2 text-outline">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن باقة الشدات المطلوبة (مثال: 600, 1500, Bonus)..."
            className="w-full bg-surface-container-high text-on-surface placeholder:text-on-surface-variant rounded-lg pr-11 pl-4 py-2.5 font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary-container transition-all"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: `جميع الباقات (${PUBG_PACKAGES.length})` },
              { id: "bonus", label: "باقات الـ Bonus الإضافية 🔥" },
              { id: "economy", label: "باقات صغيرة" },
              { id: "mega", label: "الباقات الكبرى" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFilter(tab.id)}
              className={`px-3.5 py-2 rounded-lg font-label-md text-label-md transition-all cursor-pointer ${
                activeFilter === tab.id
                  ? "bg-primary-container text-on-primary-container font-bold shadow"
                  : "bg-surface-container-high text-on-surface hover:bg-surface-container-highest"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Recharge Packages Grid (4 Packages) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-desktop">
        {filteredPackages.map((pkg) => {
          const leftBadgeStyle =
            pkg.topLeftTone === "mint"
              ? "bg-tertiary-container text-on-tertiary-container font-bold"
              : pkg.topLeftTone === "purple"
                ? "bg-secondary-container text-on-secondary-container font-bold"
                : "bg-surface-container text-on-surface-variant";

          const rightBadgeStyle =
            pkg.topRightTone === "mint"
              ? "bg-tertiary-container/30 text-tertiary"
              : pkg.topRightTone === "gold"
                ? "bg-surface-container text-primary-container"
                : "bg-surface-container text-on-surface-variant";

          return (
            <div
              key={pkg.id}
              className="group bg-surface-container-high rounded-2xl p-space-md flex flex-col justify-between shadow-xl transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_12px_28px_rgba(255,196,0,0.15)] relative overflow-hidden border border-secondary-container/25"
            >
              {/* Top Badges */}
              <div className="flex items-center justify-between gap-2 mb-space-sm z-10">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-label-sm text-label-sm shadow-sm ${leftBadgeStyle}`}
                >
                  {pkg.topLeftBadge}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-label-sm text-label-sm ${rightBadgeStyle}`}
                >
                  <span>{pkg.topRightBadge}</span>
                </span>
              </div>

              {/* Artwork */}
              <div className="relative w-full aspect-square rounded-xl overflow-hidden mb-space-sm bg-surface-container-lowest flex items-center justify-center p-2 group-hover:scale-105 transition-transform duration-500">
                <Image
                  src={pkg.imageUrl}
                  alt={pkg.name}
                  width={260}
                  height={260}
                  className="w-full h-full object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.4)]"
                />
              </div>

              {/* Package Details */}
              <div className="flex flex-col gap-1 mb-space-md z-10">
                <h3 className="font-headline-md text-headline-md text-on-surface font-bold">
                  {pkg.name}
                </h3>
                <span className="font-label-lg text-label-lg text-tertiary font-bold">
                  {pkg.totalUcLabel}
                </span>
                <div className="flex items-baseline gap-1 mt-2">
                  <span className="font-headline-lg text-headline-lg text-primary-container font-extrabold">
                    {pkg.priceNum}
                  </span>
                  <span className="font-label-md text-label-md text-on-surface-variant">
                    ج.م (EGP)
                  </span>
                </div>
              </div>

              {/* Buy CTA */}
              <button
                type="button"
                onClick={() => handleOpenModal(pkg)}
                className="w-full py-3 rounded-xl bg-primary-container text-on-primary-container hover:bg-primary font-headline-md text-headline-md font-bold flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95 cursor-pointer"
              >
                <span>شراء الآن</span>
                <span className="material-symbols-outlined text-[20px]">
                  bolt
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* 5. Instructions / How to Recharge PUBG Section */}
      <div className="w-full bg-surface-container rounded-2xl p-space-lg shadow-xl border border-secondary-container/25">
        <div className="flex items-center gap-2 mb-space-md">
          <div className="w-8 h-8 rounded-lg bg-surface-container-highest flex items-center justify-center text-primary-container">
            <span className="material-symbols-outlined text-[20px]">info</span>
          </div>
          <div>
            <h2 className="font-headline-md text-headline-md text-on-surface font-bold">
              طريقة شحن شدات ببجي موبايل
            </h2>
            <p className="font-body-md text-body-md text-on-surface-variant">
              خطوات سريعة وسهلة للاستلام الفوري داخل حسابك
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-desktop">
          <div className="bg-surface-container-high p-space-md rounded-xl flex items-start gap-space-sm">
            <div className="w-10 h-10 rounded-xl bg-surface-container-highest text-primary-container font-headline-md text-headline-md flex items-center justify-center shrink-0">
              1
            </div>
            <div>
              <h3 className="font-title-md text-title-md text-on-surface font-bold mb-1">
                اختر باقة الشدات
              </h3>
              <p className="font-body-md text-body-md text-on-surface-variant">
                حدد الكمية المناسبة لاحتياجك من بين باقات الشدات مع البونص
                المجاني المضاف.
              </p>
            </div>
          </div>

          <div className="bg-surface-container-high p-space-md rounded-xl flex items-start gap-space-sm">
            <div className="w-10 h-10 rounded-xl bg-surface-container-highest text-primary-container font-headline-md text-headline-md flex items-center justify-center shrink-0">
              2
            </div>
            <div>
              <h3 className="font-title-md text-title-md text-on-surface font-bold mb-1">
                أدخل معرّف اللاعب (Player ID)
              </h3>
              <p className="font-body-md text-body-md text-on-surface-variant">
                انسخ رقم الـ ID من ملفك الشخصي داخل لعبة PUBG ثم اضغط تحقق
                للتأكد من اسمك.
              </p>
            </div>
          </div>

          <div className="bg-surface-container-high p-space-md rounded-xl flex items-start gap-space-sm">
            <div className="w-10 h-10 rounded-xl bg-tertiary text-on-tertiary font-headline-md text-headline-md flex items-center justify-center shrink-0">
              3
            </div>
            <div>
              <h3 className="font-title-md text-title-md text-on-surface font-bold mb-1">
                استلم الشدات فورياً
              </h3>
              <p className="font-body-md text-body-md text-on-surface-variant">
                بمجرد إتمام الدفع يتم إرسال الشدات لحسابك مباشرة خلال ثوانٍ
                معدودة وبإشعار فوري.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 6. Interactive Purchase Modal (Sleek Store Design — Fixed Quantity, ID & Buy Only) */}
      {selectedPkg && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`شحن ${selectedPkg.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          onClick={() => setSelectedPkg(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[460px] rounded-3xl bg-surface-container border border-secondary-container/50 shadow-[0_20px_60px_rgba(0,0,0,0.75)] p-5 md:p-6 flex flex-col gap-4 overflow-hidden"
          >
            {/* Subtle Ambient Top Glow */}
            <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-80 h-32 rounded-full bg-primary-container/10 blur-3xl pointer-events-none" />

            {/* 1. Top Modal Header: Game Icon, Title, Badge, Heart & Close */}
            <div className="relative z-10 flex items-start justify-between gap-3 pb-3 border-b border-secondary-container/30">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl overflow-hidden border border-primary-container/40 bg-surface-container-lowest shrink-0 shadow-md p-1">
                  <Image
                    src={selectedPkg.imageUrl}
                    alt={selectedPkg.name}
                    width={48}
                    height={48}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-headline-md text-sm md:text-base font-extrabold text-on-surface truncate">
                      PUBG Mobile Global
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-secondary-container/60 text-secondary text-[10px] font-bold">
                      معتمد
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-tertiary mt-0.5 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-tertiary-container inline-block" />
                    <span>شحن تلقائي ومباشر بالـ Player ID</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsLiked((prev) => !prev)}
                  aria-label="إضافة إلى المفضلة"
                  className={`w-9 h-9 rounded-xl bg-surface-container-high hover:bg-surface-bright border border-secondary-container/30 flex items-center justify-center transition-all cursor-pointer ${
                    isLiked
                      ? "text-rose-500"
                      : "text-on-surface-variant hover:text-rose-400"
                  }`}
                >
                  <span
                    className="material-symbols-outlined text-[19px]"
                    style={{
                      fontVariationSettings: isLiked ? "'FILL' 1" : "'FILL' 0",
                    }}
                  >
                    favorite
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPkg(null)}
                  aria-label="إغلاق النافذة"
                  className="w-9 h-9 rounded-xl bg-surface-container-high hover:bg-surface-bright border border-secondary-container/30 text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[19px]">
                    close
                  </span>
                </button>
              </div>
            </div>

            {/* 2. Selected Package Strip */}
            <div className="relative z-10 rounded-2xl bg-surface-container-low border border-secondary-container/30 px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container shrink-0">
                  <span className="material-symbols-outlined text-[20px]">
                    bolt
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-on-surface-variant block">
                    الباقة المختارة للشحن
                  </span>
                  <span className="font-headline-md text-xs md:text-sm font-bold text-on-surface">
                    {selectedPkg.name} ={" "}
                    <strong className="text-primary-container">
                      {selectedPkg.priceText}
                    </strong>
                  </span>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold border bg-tertiary-container/15 text-tertiary border-tertiary-container/30 shrink-0">
                تسليم ID فوري
              </span>
            </div>

            {/* 3. Two Side-by-Side Fixed Boxes: `الكمية` (Read-Only) & `الإجمالي` */}
            <div className="relative z-10 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-surface-container-lowest/90 border border-secondary-container/40 px-4 py-3 flex flex-col justify-center">
                <span className="text-[11px] font-bold text-on-surface-variant mb-1 flex items-center justify-between">
                  <span>الكمية</span>
                  <span className="material-symbols-outlined text-[13px] text-outline">
                    lock
                  </span>
                </span>
                <span className="font-headline-md text-sm md:text-base font-extrabold text-on-surface">
                  {selectedPkg.totalUcLabel}
                </span>
              </div>

              <div className="rounded-2xl bg-surface-container-lowest/90 border border-secondary-container/40 px-4 py-3 flex flex-col justify-center">
                <span className="text-[11px] font-bold text-on-surface-variant mb-1">
                  الإجمالي
                </span>
                <span className="font-headline-md text-base md:text-lg font-extrabold text-primary-container">
                  {selectedPkg.priceText}
                </span>
              </div>
            </div>

            {/* 4. Player ID Input with Paste & Verify */}
            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between text-xs px-1">
                <label
                  htmlFor="pubgPlayerIdInput"
                  className="font-bold text-on-surface"
                >
                  معرّف اللاعب (Player ID){" "}
                  <span className="text-rose-400">*</span>
                </label>
                <span className="text-[11px] text-on-surface-variant">
                  تأكد من دقة المعرف
                </span>
              </div>

              <div className="rounded-2xl bg-surface-container-lowest/90 border border-secondary-container/40 focus-within:border-primary-container px-3 py-2 flex items-center justify-between gap-2 transition-colors">
                <input
                  id="pubgPlayerIdInput"
                  type="text"
                  maxLength={16}
                  value={playerId}
                  onChange={(e) => {
                    setPlayerId(e.target.value);
                    setIsPlayerVerified(false);
                    if (idError) setIdError(null);
                  }}
                  placeholder="ادخل ايدي اللاعب (مثال: 5123456789)"
                  className="w-full bg-transparent text-right font-headline-md text-sm text-on-surface placeholder-on-surface-variant/60 focus:outline-none px-1.5 py-1"
                />
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        if (navigator.clipboard) {
                          const text = await navigator.clipboard.readText();
                          if (text) {
                            setPlayerId(text);
                            setIsPlayerVerified(false);
                            setIdError(null);
                          }
                        }
                      } catch {
                        // Ignore clipboard permission errors
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-surface-container-high hover:bg-surface-bright text-on-surface-variant hover:text-on-surface text-[11px] font-bold cursor-pointer transition-colors"
                  >
                    لصق
                  </button>
                  <button
                    type="button"
                    onClick={handleVerifyPlayer}
                    className="px-3 py-1.5 rounded-xl bg-primary-container/15 hover:bg-primary-container/25 border border-primary-container/40 text-primary-container text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      verified
                    </span>
                    <span>تحقق</span>
                  </button>
                </div>
              </div>

              {idError && (
                <p className="text-xs text-rose-400 font-semibold px-1">
                  {idError}
                </p>
              )}

              {isPlayerVerified && (
                <div className="rounded-xl bg-tertiary-container/15 border border-tertiary-container/35 px-3 py-2 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 text-tertiary font-bold">
                    <span className="material-symbols-outlined text-[16px]">
                      check_circle
                    </span>
                    <span>
                      تم التحقق من الحساب: ROQAN_WARRIOR (ID: {playerId})
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-tertiary-container/20 text-tertiary text-[10px] font-bold">
                    نشط
                  </span>
                </div>
              )}
            </div>

            {/* 5. Compact Order Summary Card */}
            <div className="relative z-10 rounded-2xl bg-surface-container-low border border-secondary-container/30 p-3.5 space-y-2 text-xs">
              <div className="flex items-center gap-1.5 text-primary-container font-bold pb-1.5 border-b border-secondary-container/25">
                <span className="material-symbols-outlined text-[15px]">
                  receipt_long
                </span>
                <span>تفاصيل ملخص الطلب</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">اللعبة / الباقة:</span>
                <span className="font-bold text-on-surface">
                  PUBG Global — {selectedPkg.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">الكمية المطلوبة:</span>
                <span className="font-bold text-on-surface">
                  {selectedPkg.totalUcLabel}
                </span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-secondary-container/25">
                <span className="font-bold text-on-surface">
                  المجموع النهائي للدفع:
                </span>
                <span className="font-headline-md text-sm font-extrabold text-primary-container">
                  {selectedPkg.priceText}
                </span>
              </div>
            </div>

            {/* 6. Action Buttons */}
            <div className="relative z-10 grid grid-cols-12 gap-3 pt-1">
              <button
                type="button"
                onClick={handleConfirmPurchase}
                className="col-span-8 py-3.5 rounded-2xl bg-gradient-to-r from-primary-container via-amber-400 to-primary text-surface-container-lowest font-headline-md text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_4px_25px_rgba(255,196,0,0.3)] hover:brightness-110 active:scale-95 transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[19px]">
                  shopping_cart_checkout
                </span>
                <span>شراء الآن (تأكيد الطلب)</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPkg(null)}
                className="col-span-4 py-3.5 rounded-2xl bg-surface-container-high hover:bg-surface-bright border border-secondary-container/40 text-on-surface-variant hover:text-on-surface font-headline-md text-xs md:text-sm font-bold active:scale-95 transition-all cursor-pointer"
              >
                إلغاء
              </button>
            </div>

            {/* 7. Bottom Execution Status Footer */}
            <div className="relative z-10 pt-2.5 border-t border-secondary-container/30 text-right pr-3 border-r-2 border-primary-container">
              <p className="text-[11px] font-bold text-on-surface flex items-center justify-start gap-1.5 flex-wrap">
                <span>هذا المنتج يعمل بشكل أوتوماتيكي</span>
                <span className="text-primary-container font-extrabold">
                  24 ساعة
                </span>
                <span className="text-tertiary font-extrabold">✔</span>
              </p>
            </div>
          </div>
        </div>
      )}
    </UserPageLayout>
  );
}
