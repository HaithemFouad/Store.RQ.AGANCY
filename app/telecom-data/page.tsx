"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import {
  DigitalCardsGridSkeleton,
  LoadMoreTrigger,
} from "@/components/store/StorefrontProductSkeletons";
import { USER_ROUTES } from "@/data/user-data";
import type { PublicStoreProduct } from "@/lib/api/storefront";
import {
  useDebouncedProductSearch,
  useInfiniteStoreProducts,
  useIntersectionLoadMore,
  useStorefrontSections,
} from "@/lib/hooks/useStorefrontCatalog";
import { isStoreProductAvailable } from "@/lib/mock/admin-store";

type TelecomFilter =
  | "all"
  | "recharge"
  | "internet"
  | "vodafone"
  | "orange"
  | "etisalat"
  | "we";

interface TelecomServiceCard {
  id: string;
  operator: "vodafone" | "orange" | "etisalat" | "we";
  type: "recharge" | "internet";
  titleAr: string;
  subtitleEn: string;
  description: string;
  topLeftBadge: string;
  topLeftTone: "gold" | "mint" | "purple" | "neutral";
  topRightBadge: string;
  accentHex: string;
  icon: string;
  bottomLeftText: string;
  bottomLeftIcon: string;
  priceRangeText: string;
  prefix: string;
  serviceLabel: string;
}

/**
 * 8 Egyptian Telecom & Data Services (Matching Stitch reference `(7)/code.html`).
 * TODO(BACKEND): Replace `TELECOM_SERVICES` with `catalogService.getTelecomServices()` API call.
 */
const TELECOM_SERVICES: TelecomServiceCard[] = [
  {
    id: "vodafone-balance",
    operator: "vodafone",
    type: "recharge",
    titleAr: "فودافون مصر",
    subtitleEn: "Vodafone Egypt",
    description:
      "شحن رصيد فوري لجميع خطوط فودافون مع كاش باك مباشر ووصول فوري خلال 10 ثوانٍ.",
    topLeftBadge: "الأكثر طلباً ⭐",
    topLeftTone: "gold",
    topRightBadge: "شحن رصيد",
    accentHex: "#E60000",
    icon: "phone_iphone",
    bottomLeftText: "دعم أرقام 010",
    bottomLeftIcon: "verified",
    priceRangeText: "10 - 500 ج.م",
    prefix: "010",
    serviceLabel: "شحن رصيد فوري",
  },
  {
    id: "vodafone-data",
    operator: "vodafone",
    type: "internet",
    titleAr: "فودافون داتا",
    subtitleEn: "Vodafone Plus & Net",
    description:
      "باقات فودافون بلس، إكسترا نت، وميجات السوشيال واليوتيوب المباشرة بدون خصم الرصيد.",
    topLeftBadge: "تفعيل تلقائي 🚀",
    topLeftTone: "mint",
    topRightBadge: "باقات إنترنت",
    accentHex: "#E60000",
    icon: "language",
    bottomLeftText: "أقصى سرعة 4G+",
    bottomLeftIcon: "speed",
    priceRangeText: "15 - 300 ج.م",
    prefix: "010",
    serviceLabel: "باقات إنترنت بلس",
  },
  {
    id: "orange-balance",
    operator: "orange",
    type: "recharge",
    titleAr: "أورنج مصر",
    subtitleEn: "Orange Egypt",
    description:
      "شحن رصيد كروت الشحن السريع وجميع خطوط أورنج مسبقة الدفع والفاتورة مباشرة.",
    topLeftBadge: "كروت سريعة",
    topLeftTone: "purple",
    topRightBadge: "شحن رصيد",
    accentHex: "#FF7900",
    icon: "sim_card",
    bottomLeftText: "دعم أرقام 012",
    bottomLeftIcon: "verified",
    priceRangeText: "10 - 450 ج.م",
    prefix: "012",
    serviceLabel: "شحن رصيد أورنج",
  },
  {
    id: "orange-data",
    operator: "orange",
    type: "internet",
    titleAr: "أورنج داتا",
    subtitleEn: "Orange GO Data",
    description:
      "باقات GO نت وباقات السوشيال والموسيقى بأفضل قيمة للميجا بايت وتجديد فوري.",
    topLeftBadge: "سوبر نت GO",
    topLeftTone: "mint",
    topRightBadge: "باقات إنترنت",
    accentHex: "#FF7900",
    icon: "cell_tower",
    bottomLeftText: "تفعيل لحظي",
    bottomLeftIcon: "rocket_launch",
    priceRangeText: "20 - 400 ج.م",
    prefix: "012",
    serviceLabel: "باقات إنترنت GO السريعة",
  },
  {
    id: "etisalat-balance",
    operator: "etisalat",
    type: "recharge",
    titleAr: "اتصالات مصر",
    subtitleEn: "Etisalat by e&",
    description:
      "شحن رصيد فوري لكافة باقات حكاية، أقوى كارت، وشحن مباشر لجميع خطوط اتصالات.",
    topLeftBadge: "أقوى كارت",
    topLeftTone: "mint",
    topRightBadge: "شحن رصيد",
    accentHex: "#78BE20",
    icon: "contactless",
    bottomLeftText: "دعم أرقام 011",
    bottomLeftIcon: "verified",
    priceRangeText: "10 - 500 ج.م",
    prefix: "011",
    serviceLabel: "شحن رصيد وحكاية",
  },
  {
    id: "etisalat-data",
    operator: "etisalat",
    type: "internet",
    titleAr: "اتصالات داتا",
    subtitleEn: "Etisalat Connect",
    description:
      "باقات كونكت إنترنت وسوشيال بلا حدود مع دعم ترحيل الميجات المتبقية تلقائياً.",
    topLeftBadge: "كونكت نت",
    topLeftTone: "neutral",
    topRightBadge: "باقات إنترنت",
    accentHex: "#78BE20",
    icon: "stream",
    bottomLeftText: "سرعات فائقة 4.5G",
    bottomLeftIcon: "speed",
    priceRangeText: "15 - 350 ج.م",
    prefix: "011",
    serviceLabel: "باقات إنترنت كونكت",
  },
  {
    id: "we-balance",
    operator: "we",
    type: "recharge",
    titleAr: "وي مصر (WE)",
    subtitleEn: "WE Telecom Egypt",
    description:
      "شحن رصيد خطوط وي مسبقة الدفع وكروت الدفع السريع بأقل عمولة وبأعلى أمان.",
    topLeftBadge: "الشركة المصرية",
    topLeftTone: "purple",
    topRightBadge: "شحن رصيد",
    accentHex: "#5C2D91",
    icon: "signal_cellular_alt",
    bottomLeftText: "دعم أرقام 015",
    bottomLeftIcon: "verified",
    priceRangeText: "10 - 500 ج.م",
    prefix: "015",
    serviceLabel: "شحن رصيد وي للمحمول",
  },
  {
    id: "we-internet",
    operator: "we",
    type: "internet",
    titleAr: "وي إنترنت منزلي",
    subtitleEn: "WE ADSL & Nitro Data",
    description:
      "تجديد باقات وي إنترنت منزلي وباقات نيترو للموبايل مع دفع فوري وتفعيل تلقائي.",
    topLeftBadge: "ADSL & نيترو 🔥",
    topLeftTone: "gold",
    topRightBadge: "إنترنت وباقات",
    accentHex: "#5C2D91",
    icon: "router",
    bottomLeftText: "تجديد فوري للراوتر",
    bottomLeftIcon: "bolt",
    priceRangeText: "140 - 800 ج.م",
    prefix: "015",
    serviceLabel: "تجديد باقات ADSL وموبايل إنترنت",
  },
];

const QUICK_AMOUNTS = [10, 15, 20, 25, 30, 50, 100, 200];

function mapApiProductToTelecomService(
  product: PublicStoreProduct
): TelecomServiceCard {
  const nameLower = `${product.name} ${product.nameEn || ""}`.toLowerCase();
  const operator: TelecomServiceCard["operator"] = nameLower.includes("orange") ||
    nameLower.includes("أورنج")
    ? "orange"
    : nameLower.includes("etisalat") || nameLower.includes("اتصالات")
      ? "etisalat"
      : nameLower.includes("we") || nameLower.includes("وي")
        ? "we"
        : "vodafone";
  const accentHex =
    operator === "orange"
      ? "#f97316"
      : operator === "etisalat"
        ? "#22c55e"
        : operator === "we"
          ? "#a855f7"
          : "#ef4444";
  const prefix =
    operator === "orange"
      ? "012"
      : operator === "etisalat"
        ? "011"
        : operator === "we"
          ? "015"
          : "010";
  const type: TelecomServiceCard["type"] =
    nameLower.includes("نت") || nameLower.includes("internet")
      ? "internet"
      : "recharge";
  const basePrice =
    product.singlePrice?.sellPrice ??
    product.packages?.[0]?.sellPrice ??
    product.sellPrice ??
    10;

  return {
    id: product.id,
    operator,
    type,
    titleAr: product.name,
    subtitleEn: product.nameEn || "Telecom & Data",
    description: product.description || "شحن رصيد وباقات إنترنت فورية",
    topLeftBadge: product.fulfillment === "auto" ? "تسليم فوري" : "معتمد",
    topLeftTone: product.fulfillment === "auto" ? "mint" : "gold",
    topRightBadge: type === "internet" ? "باقات إنترنت" : "شحن رصيد",
    accentHex,
    icon: type === "internet" ? "wifi" : "cell_tower",
    bottomLeftText: "تنفيذ فوري",
    bottomLeftIcon: "bolt",
    priceRangeText: `ابتداءً من ${Number(basePrice)} ${product.currency === "EGP" ? "ج.م" : product.currency || "EGP"}`,
    prefix,
    serviceLabel: product.name,
  };
}

export default function TelecomDataPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<TelecomFilter>("all");
  const [catalogTick, setCatalogTick] = useState(0);

  useEffect(() => {
    const sync = () => setCatalogTick((v) => v + 1);
    sync();
    window.addEventListener("rokn-store-catalog-updated", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("rokn-store-catalog-updated", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  // Modal State
  const [selectedService, setSelectedService] =
    useState<TelecomServiceCard | null>(null);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [selectedAmount, setSelectedAmount] = useState<number>(50);
  const [showCustomAmount, setShowCustomAmount] = useState(false);
  const [customAmountInput, setCustomAmountInput] = useState("");
  const [isSuccessView, setIsSuccessView] = useState(false);
  const [txnId, setTxnId] = useState("#TEL-94821");

  const { data: sections } = useStorefrontSections();
  const matchedSectionId = useMemo(() => {
    const found = sections?.find(
      (s) =>
        s.name.includes("اتصال") ||
        s.name.includes("إنترنت") ||
        s.name.toLowerCase().includes("telecom")
    );
    return found?.id;
  }, [sections]);

  const productsQuery = useInfiniteStoreProducts(matchedSectionId);
  const searchState = useDebouncedProductSearch(searchQuery, matchedSectionId);
  const sentinelRef = useIntersectionLoadMore({
    hasNextPage: Boolean(productsQuery.hasNextPage) && !searchState.isSearchActive,
    isFetchingNextPage: productsQuery.isFetchingNextPage,
    fetchNextPage: productsQuery.fetchNextPage,
  });

  const apiServices = useMemo(() => {
    const rawItems = searchState.isSearchActive
      ? (searchState.data ?? [])
      : (productsQuery.data?.pages.flatMap((p) => p.items) ?? []);
    return rawItems.map(mapApiProductToTelecomService);
  }, [searchState.isSearchActive, searchState.data, productsQuery.data]);

  const isCatalogLoading = searchState.isSearchActive
    ? searchState.isLoading
    : productsQuery.isLoading;

  const filteredServices = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return apiServices.filter((srv) => {
      const matchesFilter =
        activeFilter === "all" ||
        srv.type === activeFilter ||
        srv.operator === activeFilter;
      const matchesQuery =
        searchState.isSearchActive ||
        !query ||
        srv.titleAr.toLowerCase().includes(query) ||
        srv.subtitleEn.toLowerCase().includes(query) ||
        srv.description.toLowerCase().includes(query);
      return matchesFilter && matchesQuery;
    });
  }, [apiServices, searchQuery, activeFilter, searchState.isSearchActive]);

  const isPhoneValid = /^01[0125][0-9]{8}$/.test(phoneNumber.trim());

  const openModal = (service: TelecomServiceCard) => {
    if (!isStoreProductAvailable(service.id, "telecom-data")) {
      return;
    }
    setSelectedService(service);
    setPhoneNumber("");
    setPhoneError(null);
    setSelectedAmount(50);
    setShowCustomAmount(false);
    setCustomAmountInput("");
    setIsSuccessView(false);
  };

  const handleConfirmRecharge = () => {
    if (!selectedService) return;
    if (!isPhoneValid) {
      setPhoneError(
        "يرجى إدخال رقم هاتف مصري صحيح يبدأ بـ 01 ومكون من 11 رقماً"
      );
      return;
    }
    if (selectedAmount < 5 || selectedAmount > 1000) {
      setPhoneError("يرجى اختيار مبلغ شحن بين 5 و 1000 ج.م");
      return;
    }

    // TODO(BACKEND): Call `ordersService.createTelecomRechargeOrder({ serviceId, phoneNumber, amount: selectedAmount })`
    setTxnId(`#TEL-${Math.floor(10000 + Math.random() * 90000)}`);
    setIsSuccessView(true);
  };

  return (
    <UserPageLayout showAnnouncementBar={false}>
      {/* 1. Interactive Top Notification Banner */}
      <div className="w-full bg-surface-container-low px-space-md py-space-xs rounded-xl flex items-center justify-between shadow-sm border border-secondary-container/25">
        <div className="flex items-center gap-space-sm overflow-hidden">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label-sm text-label-sm font-bold shadow-[0_0_12px_rgba(255,196,0,0.3)] shrink-0">
            <span className="material-symbols-outlined text-[14px]">bolt</span>
            <span>عرض حصري</span>
          </span>
          <p className="font-body-md text-body-md text-on-surface truncate">
            كاش باك فوري 5% على جميع عمليات شحن رصيد وباقات{" "}
            <span className="text-primary-container font-bold">
              فودافون، أورنج، اتصالات، وي
            </span>{" "}
            طوال عطلة الأسبوع!
          </p>
        </div>
        <div className="hidden sm:flex items-center gap-space-xs font-label-md text-label-md text-tertiary shrink-0">
          <span className="material-symbols-outlined text-[16px]">
            verified
          </span>
          <span>ربط إلكتروني مباشر عبر الـ API الرسمي</span>
        </div>
      </div>

      {/* 2. Breadcrumb & Connection Status */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-space-md">
        <div className="flex items-center gap-space-xs font-label-md text-label-md text-on-surface-variant">
          <Link
            href={USER_ROUTES.homeUser}
            className="hover:text-primary-container transition-colors flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[18px]">home</span>
            <span>الرئيسية</span>
          </Link>
          <span className="material-symbols-outlined text-[14px]">
            chevron_left
          </span>
          <span className="text-on-surface font-bold">
            البيانات والاتصال (Telecom &amp; Data)
          </span>
        </div>

        <div className="flex items-center gap-2 px-space-md py-1.5 rounded-xl bg-surface-container shadow-sm border border-secondary-container/25 self-start md:self-auto">
          <span className="w-2.5 h-2.5 rounded-full bg-tertiary animate-pulse shadow-[0_0_8px_rgba(68,232,147,0.8)]" />
          <span className="font-label-md text-label-md text-on-surface font-semibold">
            بوابات الشحن الفوري: متصلة 100%
          </span>
        </div>
      </div>

      {/* 3. Hero Header with Asymmetric Glow & 3 Metric Badges */}
      <div className="relative w-full rounded-2xl bg-surface-container-low p-space-lg overflow-hidden shadow-xl border border-secondary-container/30">
        <div className="absolute -top-24 -left-20 w-80 h-80 rounded-full bg-primary-container/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-20 w-80 h-80 rounded-full bg-secondary-container/30 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-space-lg">
          <div className="flex flex-col gap-space-xs max-w-2xl">
            <div className="flex items-center gap-space-xs flex-wrap">
              <span className="px-space-sm py-1 rounded-full bg-tertiary-container/20 text-tertiary font-label-md text-label-md font-bold flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px]">
                  bolt
                </span>
                <span>تسليم آلي فوري ⚡</span>
              </span>
              <span className="px-space-sm py-1 rounded-full bg-surface-container-high text-on-surface-variant font-label-md text-label-md font-semibold">
                تحديث الأسعار مباشر
              </span>
            </div>

            <h1 className="font-headline-lg md:font-headline-xl text-2xl md:text-4xl text-on-surface font-extrabold tracking-tight mt-1">
              البيانات والاتصال{" "}
              <span className="text-primary-container">Telecom &amp; Data</span>
            </h1>
            <p className="font-body-lg text-body-md md:text-body-lg text-on-surface-variant leading-relaxed">
              شحن رصيد وباقات إنترنت فوري لجميع شبكات الاتصالات في مصر والشرق
              الأوسط بأفضل الأسعار وأمان تام 100%. بدون وسيط وبأعلى معدل اعتماد
              مالي موثوق.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-space-sm w-full lg:w-auto">
            <div className="bg-surface-container rounded-xl p-space-md flex flex-col items-center justify-center text-center shadow-md border border-secondary-container/20">
              <span className="font-headline-md text-headline-md text-primary-container font-extrabold">
                4
              </span>
              <span className="font-label-sm text-label-sm text-on-surface-variant mt-1">
                شبكات مصرية رئيسية
              </span>
              <span className="font-label-sm text-label-sm text-tertiary font-semibold">
                تغطية شاملة 100%
              </span>
            </div>

            <div className="bg-surface-container rounded-xl p-space-md flex flex-col items-center justify-center text-center shadow-md border border-secondary-container/20">
              <span
                dir="ltr"
                className="font-headline-md text-headline-md text-tertiary font-extrabold"
              >
                &lt; 15s
              </span>
              <span className="font-label-sm text-label-sm text-on-surface-variant mt-1">
                سرعة المعالجة
              </span>
              <span className="font-label-sm text-label-sm text-on-surface font-semibold">
                إيداع فوري بالخط
              </span>
            </div>

            <div className="bg-surface-container rounded-xl p-space-md flex flex-col items-center justify-center text-center shadow-md border border-secondary-container/20">
              <span className="font-headline-md text-headline-md text-secondary font-extrabold">
                0%
              </span>
              <span className="font-label-sm text-label-sm text-on-surface-variant mt-1">
                رسوم إضافية
              </span>
              <span className="font-label-sm text-label-sm text-primary-container font-semibold">
                سعر المحفظة الرسمي
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Search & Quick Filter Controls */}
      <div className="flex flex-col gap-space-md">
        <div className="relative w-full">
          <div className="absolute inset-y-0 right-0 flex items-center pr-space-md pointer-events-none text-primary-container">
            <span className="material-symbols-outlined text-[24px]">
              search
            </span>
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن شركة الاتصالات أو نوع الباقة (فودافون، أورنج، اتصالات، WE، إنترنت، رصيد...)"
            className="w-full bg-surface-container rounded-xl py-3.5 pr-14 pl-10 text-on-surface placeholder:text-on-surface-variant/70 font-body-md text-body-md focus:outline-none focus:bg-surface-container-high transition-all shadow-md border border-secondary-container/25"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="مسح البحث"
              className="absolute inset-y-0 left-2 flex items-center text-on-surface-variant hover:text-on-surface p-2 rounded-lg transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                close
              </span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-space-xs overflow-x-auto pb-1">
          {(
            [
              {
                id: "all",
                label: `الكل (${TELECOM_SERVICES.length})`,
                icon: "grid_view",
              },
              { id: "recharge", label: "رصيد مكالمات", icon: "call" },
              { id: "internet", label: "باقات الإنترنت", icon: "wifi" },
              { id: "vodafone", label: "فودافون", dotColor: "#E60000" },
              { id: "orange", label: "أورنج", dotColor: "#FF7900" },
              { id: "etisalat", label: "اتصالات", dotColor: "#78BE20" },
              { id: "we", label: "WE", dotColor: "#5C2D91" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFilter(tab.id)}
              className={`px-space-md py-2 rounded-xl font-label-md text-label-md transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeFilter === tab.id
                  ? "bg-primary-container text-on-primary-container font-bold shadow-[0_0_12px_rgba(255,196,0,0.25)]"
                  : "bg-surface-container text-on-surface-variant font-semibold hover:text-on-surface hover:bg-surface-container-high"
              }`}
            >
              {"icon" in tab && (
                <span className="material-symbols-outlined text-[16px]">
                  {tab.icon}
                </span>
              )}
              {"dotColor" in tab && (
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: tab.dotColor }}
                />
              )}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 5. Telecom Cards Grid (4 Desktop, 3 Tablet, 2 Mobile) */}
      {isCatalogLoading ? (
        <DigitalCardsGridSkeleton count={8} />
      ) : filteredServices.length > 0 ? (
        <>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-gutter-desktop">
          {filteredServices.map((srv) => {
            const leftBadgeStyle =
              srv.topLeftTone === "gold"
                ? "bg-primary-container text-on-primary-container font-bold shadow-[0_0_10px_rgba(255,196,0,0.3)]"
                : srv.topLeftTone === "mint"
                  ? "bg-tertiary-container/20 text-tertiary font-semibold"
                  : srv.topLeftTone === "purple"
                    ? "bg-surface-container-highest text-secondary font-semibold"
                    : "bg-surface-container-highest text-primary font-semibold";

            const isAvailable =
              catalogTick > 0
                ? isStoreProductAvailable(srv.id, "telecom-data")
                : true;

            return (
              <div
                key={srv.id}
                className={`group flex flex-col justify-between bg-surface-container rounded-2xl p-space-md shadow-lg transition-all duration-300 relative overflow-hidden border border-secondary-container/25 ${
                  isAvailable
                    ? "hover:-translate-y-1"
                    : "opacity-70 grayscale-[35%]"
                }`}
              >
                <div
                  className="absolute top-0 right-0 left-0 h-1"
                  style={{ backgroundColor: srv.accentHex }}
                />

                <div className="flex flex-col gap-space-sm">
                  <div className="flex items-center justify-between gap-1 flex-wrap">
                    {isAvailable ? (
                      <span
                        className={`px-2 py-0.5 rounded-full font-label-sm text-label-sm ${leftBadgeStyle}`}
                      >
                        {srv.topLeftBadge}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full font-label-sm text-label-sm font-bold bg-error-container text-on-error-container flex items-center gap-1">
                        <span className="material-symbols-outlined text-[12px]">
                          block
                        </span>
                        <span>غير متاح</span>
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md bg-surface-container-highest text-on-surface-variant font-label-sm text-label-sm">
                      {srv.topRightBadge}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 my-1">
                    <div
                      className="w-12 h-12 rounded-xl flex items-center justify-center shadow-sm shrink-0"
                      style={{
                        backgroundColor: `${srv.accentHex}24`,
                        color: srv.accentHex,
                      }}
                    >
                      <span className="material-symbols-outlined text-[28px]">
                        {srv.icon}
                      </span>
                    </div>
                    <div className="flex flex-col min-w-0">
                      <h3 className="font-title-md text-sm md:text-title-md text-on-surface font-bold group-hover:text-primary-container transition-colors truncate">
                        {srv.titleAr}
                      </h3>
                      <span className="font-label-sm text-label-sm text-on-surface-variant truncate">
                        {srv.subtitleEn}
                      </span>
                    </div>
                  </div>

                  <p className="font-body-md text-body-md text-on-surface-variant line-clamp-2">
                    {srv.description}
                  </p>

                  <div className="flex items-center justify-between pt-2 gap-1 flex-wrap">
                    <span className="font-label-sm text-label-sm text-tertiary flex items-center gap-1">
                      <span className="material-symbols-outlined text-[16px]">
                        {srv.bottomLeftIcon}
                      </span>
                      <span>{srv.bottomLeftText}</span>
                    </span>
                    <span className="font-label-md text-label-md text-primary-container font-bold">
                      {srv.priceRangeText}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!isAvailable}
                  onClick={() => openModal(srv)}
                  className={`w-full mt-space-md py-2.5 px-space-md rounded-xl font-label-lg text-label-lg font-bold flex items-center justify-center gap-1.5 transition-all ${
                    !isAvailable
                      ? "bg-surface-container-highest text-on-surface-variant cursor-not-allowed opacity-80"
                      : "bg-primary-container hover:bg-primary-fixed-dim text-on-primary-container shadow-[0_0_14px_rgba(255,196,0,0.2)] cursor-pointer"
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {isAvailable ? "bolt" : "block"}
                  </span>
                  <span>{isAvailable ? "اشحن الآن ⚡" : "غير متاح"}</span>
                </button>
              </div>
            );
          })}
        </div>
        {!searchState.isSearchActive && (
          <LoadMoreTrigger
            sentinelRef={sentinelRef}
            hasNextPage={Boolean(productsQuery.hasNextPage)}
            isFetchingNextPage={productsQuery.isFetchingNextPage}
            onLoadMore={() => void productsQuery.fetchNextPage()}
          />
        )}
        </>
      ) : (
        <div className="flex flex-col items-center justify-center py-16 text-center bg-surface-container rounded-2xl border border-secondary-container/25">
          <div className="w-16 h-16 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant mb-4">
            <span className="material-symbols-outlined text-[32px]">
              search_off
            </span>
          </div>
          <h3 className="font-title-md text-title-md text-on-surface font-bold">
            لم نتمكن من العثور على أي نتائج
          </h3>
          <p className="font-body-md text-body-md text-on-surface-variant mt-1">
            تأكد من كتابة اسم الشبكة أو نوع الباقة بشكل صحيح
          </p>
        </div>
      )}

      {/* 6. Trust & Quality Assurance Bento Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-space-md pt-space-md">
        <div className="bg-surface-container-low rounded-2xl p-space-lg flex items-start gap-space-md shadow-md border border-secondary-container/20">
          <div className="w-12 h-12 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(255,196,0,0.25)]">
            <span className="material-symbols-outlined text-[24px]">
              flash_on
            </span>
          </div>
          <div className="flex flex-col">
            <h4 className="font-title-md text-title-md text-on-surface font-bold">
              شحن فوري بالثواني
            </h4>
            <p className="font-body-md text-body-md text-on-surface-variant mt-1">
              اتصال مباشر مع خوادم شركات الاتصالات الأربعة لضمان إيداع الرصيد
              في حساب المستلم خلال ثوانٍ معدودة.
            </p>
          </div>
        </div>

        <div className="bg-surface-container-low rounded-2xl p-space-lg flex items-start gap-space-md shadow-md border border-secondary-container/20">
          <div className="w-12 h-12 rounded-xl bg-tertiary-container text-on-tertiary-container flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(68,232,147,0.25)]">
            <span className="material-symbols-outlined text-[24px]">
              verified_user
            </span>
          </div>
          <div className="flex flex-col">
            <h4 className="font-title-md text-title-md text-on-surface font-bold">
              موزع رسمي معتمد
            </h4>
            <p className="font-body-md text-body-md text-on-surface-variant mt-1">
              معتمدون ومصرحون رسمياً لتقديم خدمات كروت الشحن والفواتير وباقات
              الإنترنت مع ضمان الاسترجاع الفوري.
            </p>
          </div>
        </div>

        <div className="bg-surface-container-low rounded-2xl p-space-lg flex items-start gap-space-md shadow-md border border-secondary-container/20">
          <div className="w-12 h-12 rounded-xl bg-secondary-container text-secondary flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(81,61,109,0.5)]">
            <span className="material-symbols-outlined text-[24px]">
              support_agent
            </span>
          </div>
          <div className="flex flex-col">
            <h4 className="font-title-md text-title-md text-on-surface font-bold">
              دعم فني مستمر 24/7
            </h4>
            <p className="font-body-md text-body-md text-on-surface-variant mt-1">
              فريق متخصص لمتابعة استفساراتك وحل أي مشكلة تخص عمليات الشحن عبر
              الشات المباشر أو الواتساب في أي وقت.
            </p>
          </div>
        </div>
      </div>

      {/* =====================================================================
          INTERACTIVE TELECOM RECHARGE MODAL
         ===================================================================== */}
      {selectedService && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-container-lowest/80 backdrop-blur-md"
          onClick={() => setSelectedService(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xl bg-surface-container-low rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] border border-secondary-container/40"
          >
            {/* Accent Top Bar */}
            <div
              className="h-1.5 w-full"
              style={{ backgroundColor: selectedService.accentHex }}
            />

            {/* Header */}
            <div className="p-space-md sm:p-space-lg bg-surface-container flex items-center justify-between shadow-sm">
              <div className="flex items-center gap-space-sm">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center"
                  style={{
                    backgroundColor: `${selectedService.accentHex}24`,
                    color: selectedService.accentHex,
                  }}
                >
                  <span className="material-symbols-outlined text-[24px]">
                    {selectedService.icon}
                  </span>
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <h3 className="font-title-md text-title-md text-on-surface font-bold">
                      {selectedService.titleAr}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-surface-container-high text-primary-container font-label-sm text-label-sm font-bold">
                      {selectedService.topRightBadge}
                    </span>
                  </div>
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    {selectedService.subtitleEn}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-bright transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            {/* Body */}
            <div className="p-space-md sm:p-space-lg overflow-y-auto flex flex-col gap-space-md flex-1">
              {isSuccessView ? (
                <div className="flex flex-col items-center justify-center text-center py-6 gap-space-md">
                  <div className="w-16 h-16 rounded-full bg-tertiary-container/20 text-tertiary flex items-center justify-center shadow-[0_0_20px_rgba(68,232,147,0.4)]">
                    <span className="material-symbols-outlined text-[36px]">
                      check_circle
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <h4 className="font-headline-md text-headline-md text-on-surface font-extrabold">
                      تم استلام طلب الشحن بنجاح!
                    </h4>
                    <p className="font-body-md text-body-md text-on-surface-variant max-w-sm">
                      جاري تنفيذ العملية وإرسال إشعار بحالة الطلب إلى حسابك
                      فوراً.
                    </p>
                  </div>

                  <div className="w-full bg-surface-container rounded-xl p-space-md flex flex-col gap-space-xs text-right shadow-sm mt-2">
                    <div className="flex items-center justify-between text-on-surface-variant font-label-md text-label-md">
                      <span>رقم المعاملة:</span>
                      <span dir="ltr" className="text-primary-container font-bold">
                        {txnId}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-on-surface-variant font-label-md text-label-md">
                      <span>الشبكة والخدمة:</span>
                      <span className="text-on-surface font-semibold">
                        {selectedService.titleAr} -{" "}
                        {selectedService.serviceLabel}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-on-surface-variant font-label-md text-label-md">
                      <span>رقم الهاتف:</span>
                      <span
                        dir="ltr"
                        className="text-on-surface font-semibold font-mono"
                      >
                        {phoneNumber}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-on-surface font-title-md text-title-md font-bold pt-2 border-t border-secondary-container/25">
                      <span>المبلغ المدفوع:</span>
                      <span className="text-primary-container font-extrabold">
                        {selectedAmount.toFixed(2)} ج.م
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedService(null)}
                    className="w-full mt-2 py-3 rounded-xl bg-tertiary-container text-on-tertiary-container font-label-lg text-label-lg font-bold shadow-[0_0_15px_rgba(68,232,147,0.3)] hover:brightness-110 transition-all cursor-pointer"
                  >
                    تم، إغلاق ومتابعة المعاملة
                  </button>
                </div>
              ) : (
                <>
                  {/* Phone Number Input */}
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="telecomPhoneInput"
                      className="flex items-center justify-between font-label-md text-label-md text-on-surface font-bold"
                    >
                      <span>
                        رقم الهاتف المحمول <span className="text-error">*</span>
                      </span>
                      <span className="text-on-surface-variant font-normal">
                        أدخل 11 رقماً (مثال: {selectedService.prefix}xxxxxxxx)
                      </span>
                    </label>
                    <div className="relative flex items-center">
                      <span className="absolute right-3.5 text-on-surface-variant flex items-center pointer-events-none">
                        <span className="material-symbols-outlined text-[20px]">
                          dialpad
                        </span>
                      </span>
                      <input
                        id="telecomPhoneInput"
                        type="tel"
                        maxLength={11}
                        dir="ltr"
                        value={phoneNumber}
                        onChange={(e) => {
                          setPhoneNumber(e.target.value.replace(/[^0-9]/g, ""));
                          if (phoneError) setPhoneError(null);
                        }}
                        placeholder={`${selectedService.prefix}12345678`}
                        className="w-full bg-surface-container rounded-xl py-3 pr-11 pl-12 text-on-surface text-right font-body-md text-body-md placeholder:text-on-surface-variant/60 focus:outline-none focus:bg-surface-container-high transition-all shadow-sm font-mono tracking-wider"
                      />
                      {isPhoneValid && (
                        <div className="absolute left-3 text-tertiary">
                          <span className="material-symbols-outlined text-[22px]">
                            check_circle
                          </span>
                        </div>
                      )}
                    </div>
                    {phoneError && (
                      <p className="font-label-sm text-label-sm text-error mt-0.5">
                        {phoneError}
                      </p>
                    )}
                  </div>

                  {/* Quick Amount Selection Grid */}
                  <div className="flex flex-col gap-2">
                    <div className="font-label-md text-label-md text-on-surface font-bold flex items-center justify-between">
                      <span>اختر مبلغ الشحن (ج.م)</span>
                      <span className="text-on-surface-variant font-normal">
                        متاح مبالغ مخصصة
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {QUICK_AMOUNTS.map((val) => {
                        const isActive =
                          !showCustomAmount && selectedAmount === val;
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => {
                              setSelectedAmount(val);
                              setShowCustomAmount(false);
                              setCustomAmountInput("");
                            }}
                            className={`py-2.5 rounded-xl font-title-md text-title-md font-bold transition-all text-center flex flex-col items-center justify-center cursor-pointer ${
                              isActive
                                ? "bg-surface-container-high text-primary-container ring-2 ring-primary-container shadow-[0_0_12px_rgba(255,196,0,0.25)]"
                                : "bg-surface-container hover:bg-surface-container-high text-on-surface"
                            }`}
                          >
                            <span>{val}</span>
                            <span
                              className={`font-label-sm text-label-sm ${
                                isActive
                                  ? "text-primary-container"
                                  : "text-on-surface-variant"
                              }`}
                            >
                              ج.م
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-1 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowCustomAmount((prev) => !prev)}
                        className="text-primary-container hover:underline font-label-md text-label-md flex items-center gap-1 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          edit
                        </span>
                        <span>إدخال مبلغ مخصص آخر</span>
                      </button>
                    </div>

                    {showCustomAmount && (
                      <div className="relative flex items-center mt-1">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={customAmountInput}
                          onChange={(e) => {
                            const digits = e.target.value.replace(
                              /[^0-9]/g,
                              ""
                            );
                            setCustomAmountInput(digits);
                            const num = parseInt(digits, 10);
                            if (num > 0) setSelectedAmount(num);
                          }}
                          placeholder="أدخل المبلغ بالجنيه (مثلاً: 75)"
                          className="w-full bg-surface-container rounded-xl py-2.5 pr-4 pl-12 text-on-surface font-body-md text-body-md focus:outline-none focus:bg-surface-container-high transition-all shadow-sm"
                        />
                        <span className="absolute left-3 text-on-surface-variant font-label-sm text-label-sm">
                          ج.م
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Live Order Summary Card */}
                  <div className="bg-surface-container rounded-xl p-space-md flex flex-col gap-2 shadow-sm">
                    <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
                      ملخص العملية المالي:
                    </span>
                    <div className="flex items-center justify-between text-body-md">
                      <span className="text-on-surface-variant">
                        الشركة والخدمة:
                      </span>
                      <span className="text-on-surface font-semibold">
                        {selectedService.titleAr} -{" "}
                        {selectedService.serviceLabel}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-body-md">
                      <span className="text-on-surface-variant">
                        رقم المستلم:
                      </span>
                      <span
                        dir="ltr"
                        className="text-on-surface font-mono font-semibold"
                      >
                        {phoneNumber || "لم يُحدد بعد"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-body-md">
                      <span className="text-on-surface-variant">
                        رسوم العملية والخدمة:
                      </span>
                      <span className="text-tertiary font-bold">
                        0.00 ج.م (مجاناً)
                      </span>
                    </div>
                    <div className="pt-2 border-t border-secondary-container/25 flex items-center justify-between">
                      <span className="font-title-md text-title-md text-on-surface font-bold">
                        إجمالي الخصم من المحفظة:
                      </span>
                      <span className="font-headline-md text-headline-md text-primary-container font-extrabold">
                        {selectedAmount.toFixed(2)} ج.م
                      </span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-col sm:flex-row items-center gap-space-sm pt-2">
                    <button
                      type="button"
                      onClick={handleConfirmRecharge}
                      className="w-full sm:flex-1 py-3.5 px-space-md rounded-xl bg-primary-container hover:bg-primary-fixed-dim text-on-primary-container font-label-lg text-label-lg font-bold flex items-center justify-center gap-2 transition-all shadow-[0_0_16px_rgba(255,196,0,0.3)] cursor-pointer"
                    >
                      <span>تأكيد الشحن الفوري ⚡</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedService(null)}
                      className="w-full sm:w-auto py-3.5 px-space-lg rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md text-label-md font-semibold transition-all cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </UserPageLayout>
  );
}
