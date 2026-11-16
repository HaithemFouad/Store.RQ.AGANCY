"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { USER_ROUTES } from "@/data/user-data";

type FavoriteCategory = "all" | "apps" | "games";
type SortOption = "recent" | "popular" | "alpha";

interface FavoriteProduct {
  id: number;
  category: "apps" | "games";
  popularity: number;
  titleAr: string;
  titleEn: string;
  subtitle: string;
  startingPrice: string;
  ctaLabel: string;
  ctaIcon: string;
  badgeText: string;
  badgeIcon: string;
  badgeTone: "tertiary" | "secondary" | "primary";
  imageUrl: string;
  imageAlt: string;
  hoverTextColorClass: string;
}

/**
 * Initial Mock Favorites List (Matching Stitch reference `_6/code.html` / `_8/code.html`).
 * TODO(BACKEND): Replace `INITIAL_FAVORITES` with `favoritesService.getUserFavorites()` API call.
 */
const INITIAL_FAVORITES: FavoriteProduct[] = [
  {
    id: 1,
    category: "apps",
    popularity: 98,
    titleAr: "سهرة شات (Sahra Chat)",
    titleEn: "Sahra Chat",
    subtitle: "شحن تطبيقات البث الصوتي",
    startingPrice: "109.96",
    ctaLabel: "شحن الحساب الآن",
    ctaIcon: "bolt",
    badgeText: "شحن آلي سحابي فوري",
    badgeIcon: "bolt",
    badgeTone: "tertiary",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuDQ8w_4H2H7X6m1jP6r_wE8kU9T0x1_Q8n1vX9F3B2c6G5d4S7a2J8l0K9p3M4w6N5v1B8z2C7x9V0b3N4m5L6k7J8h9G0f1D2s3A4q5W6e7R8t9Y0u1I2o3P4",
    imageAlt: "أيقونة تطبيق سهرة شات Sahra Chat الرسمية",
    hoverTextColorClass: "group-hover:text-primary-container",
  },
  {
    id: 2,
    category: "games",
    popularity: 94,
    titleAr: "سول ستار (Soul Star)",
    titleEn: "Soul Star",
    subtitle: "شحن ألعاب وتقمص أدوار",
    startingPrice: "45.00",
    ctaLabel: "شحن الباقات",
    ctaIcon: "sports_esports",
    badgeText: "كريستالات فورية",
    badgeIcon: "diamond",
    badgeTone: "secondary",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuB9kL2m1N4v5C8x7Z0q3W6e9R2t5Y8u1I4o7P0a3S6d9F2g5H8j1K4l7M0n3B6v9C2x5Z8q1W4e7R0t3Y6u9I2o5P8a1S4d7F0g3H6j9K2l5M8n1B4v7C0x3Z6",
    imageAlt: "أيقونة تطبيق سول ستار Soul Star الرسمية",
    hoverTextColorClass: "group-hover:text-secondary",
  },
  {
    id: 3,
    category: "apps",
    popularity: 91,
    titleAr: "لايكي (Likee Live)",
    titleEn: "Likee Live",
    subtitle: "ماسات وكوينز بث مباشر",
    startingPrice: "80.00",
    ctaLabel: "شحن ماسات",
    ctaIcon: "token",
    badgeText: "تسليم رسمي معتمد",
    badgeIcon: "verified",
    badgeTone: "tertiary",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuC3v6B9n2M5l8K1j4H7g0F3d6S9a2P5o8I1u4Y7t0R3e6W9q2Z5x8C1v4B7n0M3l6K9j2H5g8F1d4S7a0P3o6I9u2Y5t8R1e4W7q0Z3x6C9v2B5n8M1l4K7j0",
    imageAlt: "أيقونة تطبيق لايكي Likee الرسمية",
    hoverTextColorClass: "group-hover:text-primary-container",
  },
  {
    id: 4,
    category: "apps",
    popularity: 89,
    titleAr: "أهلاً شات (Ahlan Live)",
    titleEn: "Ahlan Live",
    subtitle: "غرف دردشة صوتية",
    startingPrice: "55.00",
    ctaLabel: "شحن كوينز",
    ctaIcon: "savings",
    badgeText: "خصم VIP 5%",
    badgeIcon: "percent",
    badgeTone: "primary",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuA7x0C3v6B9n2M5l8K1j4H7g0F3d6S9a2P5o8I1u4Y7t0R3e6W9q2Z5x8C1v4B7n0M3l6K9j2H5g8F1d4S7a0P3o6I9u2Y5t8R1e4W7q0Z3x6C9v2B5n8M1l4",
    imageAlt: "أيقونة تطبيق أهلاً شات Ahlan Chat الرسمية",
    hoverTextColorClass: "group-hover:text-primary-container",
  },
  {
    id: 5,
    category: "games",
    popularity: 85,
    titleAr: "يوهو واكا (YoHo Waka)",
    titleEn: "YoHo Waka",
    subtitle: "شحن ألعاب وتطبيقات اجتماعية",
    startingPrice: "120.00",
    ctaLabel: "شحن الرصيد",
    ctaIcon: "account_balance_wallet",
    badgeText: "سيرفرات فائقة السرعة",
    badgeIcon: "rocket_launch",
    badgeTone: "tertiary",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuD1f4G7h0J3k6L9m2N5b8V1c4X7z0Q3w6E9r2T5y8U1i4O7p0A3s6D9f2G5h8J1k4L7m0N3b6V9c2X5z8Q1w4E7r0T3y6U9i2O5p8A1s4D7f0G3h6J9k2L5m8",
    imageAlt: "أيقونة تطبيق يوهو واكا YoHo Waka الرسمية",
    hoverTextColorClass: "group-hover:text-tertiary",
  },
  {
    id: 6,
    category: "apps",
    popularity: 82,
    titleAr: "ميلو (Melo)",
    titleEn: "Melo",
    subtitle: "مكالمات فيديو وبث تفاعلي",
    startingPrice: "65.00",
    ctaLabel: "شحن كوينز",
    ctaIcon: "generating_tokens",
    badgeText: "شحن فوري بالـ ID",
    badgeIcon: "card_giftcard",
    badgeTone: "tertiary",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuE5r8T1y4U7i0O3p6A9s2D5f8G1h4J7k0L3m6N9b2V5c8X1z4Q7w0E3r6T9y2U5i8O1p4A7s0D3f6G9h2J5k8L1m4N7b0V3c6X9z2Q5w8E1r4T7y0U3i6O9p2",
    imageAlt: "أيقونة تطبيق ميلو Melo الرسمية",
    hoverTextColorClass: "group-hover:text-secondary",
  },
];

export default function FavoritesPage() {
  const [favorites, setFavorites] = useState<FavoriteProduct[]>(INITIAL_FAVORITES);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<FavoriteCategory>("all");
  const [sortBy, setSortBy] = useState<SortOption>("recent");
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: "info" | "remove";
  } | null>(null);

  const triggerToast = (text: string, type: "info" | "remove" = "info") => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  const appsCount = useMemo(
    () => favorites.filter((item) => item.category === "apps").length,
    [favorites]
  );

  const gamesCount = useMemo(
    () => favorites.filter((item) => item.category === "games").length,
    [favorites]
  );

  const filteredAndSortedFavorites = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = favorites.filter((item) => {
      const matchesCat =
        activeCategory === "all" || item.category === activeCategory;
      const matchesQuery =
        !query ||
        item.titleAr.toLowerCase().includes(query) ||
        item.titleEn.toLowerCase().includes(query) ||
        item.subtitle.toLowerCase().includes(query);
      return matchesCat && matchesQuery;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "popular") {
        return b.popularity - a.popularity;
      }
      if (sortBy === "alpha") {
        return a.titleAr.localeCompare(b.titleAr, "ar");
      }
      return a.id - b.id;
    });
  }, [favorites, activeCategory, searchQuery, sortBy]);

  const handleRemoveFavorite = (product: FavoriteProduct) => {
    // TODO(BACKEND): Call `favoritesService.removeFavorite(product.id)`
    setFavorites((prev) => prev.filter((item) => item.id !== product.id));
    triggerToast(`تمت إزالة "${product.titleAr}" من المفضلة بنجاح`, "remove");
  };

  const handleClearAll = () => {
    if (favorites.length === 0) return;
    // TODO(BACKEND): Call `favoritesService.clearAllFavorites()`
    setFavorites([]);
    triggerToast("تم تفريغ قائمة المفضلة بالكامل", "remove");
  };

  const handleRestoreDefaults = () => {
    setFavorites(INITIAL_FAVORITES);
    setSearchQuery("");
    setActiveCategory("all");
    setSortBy("recent");
    triggerToast("تمت استعادة المنتجات المفضلة الافتراضية ✨", "info");
  };

  const handleShareList = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
        triggerToast("تم نسخ رابط المفضلة إلى الحافظة بنجاح ✨", "info");
      } else {
        triggerToast("رابط القائمة جاهز للمشاركة!", "info");
      }
    } catch {
      triggerToast("رابط القائمة جاهز للمشاركة!", "info");
    }
  };

  return (
    <UserPageLayout>
      {/* Floating Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 pointer-events-none"
        >
          <div
            className={`px-4 py-2.5 rounded-xl text-xs font-headline-md flex items-center gap-2 shadow-2xl backdrop-blur-md pointer-events-auto transition-all ${
              toastMessage.type === "remove"
                ? "bg-error-container text-on-error-container shadow-[0_4px_20px_rgba(255,180,171,0.25)]"
                : "bg-surface-container-high text-on-surface border border-primary-container/30 shadow-xl"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              {toastMessage.type === "remove" ? "delete_outline" : "check_circle"}
            </span>
            <span>{toastMessage.text}</span>
          </div>
        </div>
      )}

      {/* Breadcrumbs & Page Hero Header */}
      <section className="relative rounded-2xl bg-gradient-to-l from-on-secondary-fixed via-surface-container-low to-surface-container p-space-lg overflow-hidden shadow-2xl border border-secondary-container/30">
        <div className="absolute -left-16 -top-16 w-64 h-64 rounded-full bg-secondary-container/20 blur-3xl pointer-events-none" />
        <div className="absolute right-1/3 -bottom-20 w-72 h-72 rounded-full bg-primary-container/10 blur-3xl pointer-events-none" />

        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-space-xs font-label-md text-label-md text-on-surface-variant mb-space-sm relative z-10"
        >
          <Link
            href={USER_ROUTES.homeUser}
            className="hover:text-on-surface transition-colors flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[16px]">home</span>
            <span>الرئيسية</span>
          </Link>
          <span className="material-symbols-outlined text-[14px] text-outline">
            chevron_left
          </span>
          <Link
            href={USER_ROUTES.profile}
            className="hover:text-on-surface transition-colors"
          >
            حسابي
          </Link>
          <span className="material-symbols-outlined text-[14px] text-outline">
            chevron_left
          </span>
          <span className="text-primary-container font-semibold flex items-center gap-1">
            <span className="material-symbols-outlined text-[15px]">
              favorite
            </span>
            <span>المفضلة</span>
          </span>
        </nav>

        {/* Main Header Row */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md relative z-10">
          <div className="space-y-1.5">
            <div className="flex items-center gap-space-sm flex-wrap">
              <h1 className="font-headline-lg text-headline-md md:text-headline-lg text-on-surface font-bold tracking-tight">
                منتجاتي المفضلة
              </h1>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-container/15 text-primary-container font-label-md text-label-md font-bold shadow-[0_0_20px_rgba(255,196,0,0.15)]">
                <span className="w-2 h-2 rounded-full bg-primary-container animate-pulse" />
                <span>{favorites.length} منتجات مميزة</span>
              </span>
            </div>
            <p className="font-body-md text-body-md text-on-surface-variant max-w-2xl">
              تصفح وأدر تطبيقاتك وألعابك المفضلة للوصول السريع وإتمام الشحن
              التلقائي الفوري بضغطة زر واحدة.
            </p>
          </div>

          {/* Quick Page Actions */}
          <div className="flex items-center gap-space-xs flex-wrap">
            <button
              type="button"
              onClick={handleShareList}
              className="px-4 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-bright text-on-surface font-headline-md text-xs font-bold flex items-center gap-2 transition-all cursor-pointer active:scale-95"
            >
              <span className="material-symbols-outlined text-[18px] text-secondary">
                share
              </span>
              <span>مشاركة القائمة</span>
            </button>
            {favorites.length > 0 ? (
              <button
                type="button"
                onClick={handleClearAll}
                className="px-4 py-2.5 rounded-xl bg-error-container/30 hover:bg-error-container/50 text-error font-headline-md text-xs font-bold flex items-center gap-2 transition-all cursor-pointer active:scale-95"
              >
                <span className="material-symbols-outlined text-[18px]">
                  delete_sweep
                </span>
                <span>حذف الكل</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRestoreDefaults}
                className="px-4 py-2.5 rounded-xl bg-tertiary-container/20 hover:bg-tertiary-container/30 text-tertiary font-headline-md text-xs font-bold flex items-center gap-2 transition-all cursor-pointer active:scale-95"
              >
                <span className="material-symbols-outlined text-[18px]">
                  restore
                </span>
                <span>استعادة القائمة</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Filter & Search Control Bar */}
      <section className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-space-md bg-surface-container-low p-space-sm rounded-2xl shadow-lg border border-secondary-container/25">
        {/* Local Favorites Search Input */}
        <div className="relative flex-1 min-w-[240px]">
          <span className="material-symbols-outlined absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px] pointer-events-none">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن منتج، تطبيق، أو لعبة في المفضلة..."
            className="w-full bg-surface-container-lowest/90 text-on-surface placeholder-on-surface-variant/70 font-body-md text-body-md rounded-xl pr-11 pl-9 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-container transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="مسح البحث"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface transition-opacity cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                close
              </span>
            </button>
          )}
        </div>

        {/* Category Filter Pills & Sort Dropdown */}
        <div className="flex items-center justify-between md:justify-end gap-space-xs flex-wrap">
          <div className="flex items-center gap-1 bg-surface-container-lowest/70 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              className={`px-3.5 py-1.5 rounded-lg font-headline-md text-xs font-bold transition-all cursor-pointer ${
                activeCategory === "all"
                  ? "bg-gradient-to-r from-primary-container to-primary text-surface-container-lowest shadow-md"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              الكل ({favorites.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveCategory("apps")}
              className={`px-3.5 py-1.5 rounded-lg font-headline-md text-xs font-bold transition-all cursor-pointer ${
                activeCategory === "apps"
                  ? "bg-gradient-to-r from-primary-container to-primary text-surface-container-lowest shadow-md"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              شحن التطبيقات ({appsCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveCategory("games")}
              className={`px-3.5 py-1.5 rounded-lg font-headline-md text-xs font-bold transition-all cursor-pointer ${
                activeCategory === "games"
                  ? "bg-gradient-to-r from-primary-container to-primary text-surface-container-lowest shadow-md"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              ألعاب وبطاقات ({gamesCount})
            </button>
          </div>

          <div className="relative">
            <select
              aria-label="ترتيب المنتجات"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="appearance-none bg-surface-container-high hover:bg-surface-bright text-on-surface font-label-md text-label-md rounded-xl pr-3.5 pl-8 py-2 cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary-container transition-colors"
            >
              <option value="recent">الأحدث إضافة</option>
              <option value="popular">الأكثر طلباً</option>
              <option value="alpha">الاسم (أبجدياً)</option>
            </select>
            <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px] pointer-events-none">
              expand_more
            </span>
          </div>
        </div>
      </section>

      {/* Favorites Product Grid (4 Columns on Desktop) */}
      {filteredAndSortedFavorites.length > 0 ? (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-space-md">
          {filteredAndSortedFavorites.map((product) => {
            const badgeStyle =
              product.badgeTone === "tertiary"
                ? "bg-tertiary-container/15 text-tertiary-container"
                : product.badgeTone === "secondary"
                  ? "bg-secondary-container/40 text-secondary"
                  : "bg-primary-container/20 text-primary-container";

            return (
              <article
                key={product.id}
                className="group relative rounded-2xl bg-surface-container hover:bg-surface-container-high p-space-md flex flex-col justify-between gap-space-sm transition-all duration-300 hover:-translate-y-1.5 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.5)] hover:shadow-[0_14px_34px_-8px_rgba(81,61,109,0.45)] overflow-hidden border border-secondary-container/25"
              >
                <div className="absolute -top-12 -right-12 w-28 h-28 rounded-full bg-primary-container/5 group-hover:bg-primary-container/15 blur-2xl transition-all pointer-events-none" />

                {/* Top Bar: Heart Action & Delivery Speed Badge */}
                <div className="flex items-center justify-between gap-2 relative z-10">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-label-sm text-label-sm font-semibold ${badgeStyle}`}
                  >
                    <span className="material-symbols-outlined text-[13px]">
                      {product.badgeIcon}
                    </span>
                    <span>{product.badgeText}</span>
                  </span>

                  <button
                    type="button"
                    onClick={() => handleRemoveFavorite(product)}
                    title="إزالة من المفضلة"
                    aria-label={`إزالة ${product.titleAr} من المفضلة`}
                    className="w-9 h-9 rounded-full bg-surface-container-lowest/80 hover:bg-error-container/40 text-rose-500 hover:text-error flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer"
                  >
                    <span
                      className="material-symbols-outlined text-[20px]"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      favorite
                    </span>
                  </button>
                </div>

                {/* App Artwork */}
                <div className="block relative mx-auto my-2">
                  <div className="w-28 h-28 rounded-2xl p-1 bg-gradient-to-b from-secondary/30 to-surface-container-lowest shadow-lg group-hover:scale-105 transition-transform duration-300">
                    <div className="w-full h-full rounded-[14px] overflow-hidden bg-surface-container-lowest relative flex items-center justify-center">
                      <Image
                        src={product.imageUrl}
                        alt={product.imageAlt}
                        width={112}
                        height={112}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest/60 via-transparent to-transparent" />
                    </div>
                  </div>
                </div>

                {/* Title & Pricing */}
                <div className="text-center space-y-1 relative z-10">
                  <span className="font-label-sm text-label-sm text-on-surface-variant block">
                    {product.subtitle}
                  </span>
                  <h2
                    className={`font-headline-md text-base text-on-surface font-bold transition-colors ${product.hoverTextColorClass}`}
                  >
                    {product.titleAr}
                  </h2>
                  <div className="pt-1 flex items-center justify-center gap-1.5">
                    <span className="font-label-sm text-label-sm text-on-surface-variant">
                      يبدأ من
                    </span>
                    <span className="font-headline-md text-sm text-primary-container font-bold">
                      {product.startingPrice}
                    </span>
                    <span className="font-label-sm text-label-sm text-on-surface-variant">
                      ج.م
                    </span>
                  </div>
                </div>

                {/* Action Button */}
                <div className="relative z-10 pt-space-xs">
                  <button
                    type="button"
                    onClick={() =>
                      triggerToast(
                        `جاري تجهيز بوابة الشحن السريع لـ ${product.titleAr}...`,
                        "info"
                      )
                    }
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-primary-container to-primary hover:from-surface-tint hover:to-primary-container text-surface-container-lowest font-headline-md text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-200 shadow-md shadow-primary-container/20 active:scale-95 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[17px]">
                      {product.ctaIcon}
                    </span>
                    <span>{product.ctaLabel}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        /* Empty State */
        <section className="flex flex-col items-center justify-center text-center p-space-xl my-space-md rounded-2xl bg-surface-container-low shadow-xl border border-secondary-container/25">
          <div className="relative w-24 h-24 rounded-full bg-surface-container flex items-center justify-center mb-space-md shadow-inner">
            <div className="absolute inset-0 rounded-full bg-secondary-container/20 animate-ping pointer-events-none" />
            <span className="material-symbols-outlined text-[48px] text-on-surface-variant">
              favorite_border
            </span>
          </div>
          <h3 className="font-headline-lg text-headline-md text-on-surface font-bold mb-2">
            قائمة المفضلة فارغة
          </h3>
          <p className="font-body-md text-body-md text-on-surface-variant max-w-md mb-space-lg">
            لم تقم بإضافة أي منتجات إلى المفضلة حتى الآن، أو لا توجد نتائج
            مطابقة لبحثك الحالي.
          </p>
          <div className="flex items-center gap-space-sm flex-wrap justify-center">
            <button
              type="button"
              onClick={handleRestoreDefaults}
              className="px-5 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-bright text-on-surface font-headline-md text-xs font-bold transition-colors cursor-pointer"
            >
              إعادة تعيين القائمة والبحث
            </button>
            <Link
              href={USER_ROUTES.homeUser}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-primary-container to-primary text-surface-container-lowest font-headline-md text-xs font-bold flex items-center gap-2 shadow-lg shadow-primary-container/25 hover:brightness-110 active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined text-[18px]">
                storefront
              </span>
              <span>تصفح كل الألعاب والتطبيقات</span>
            </Link>
          </div>
        </section>
      )}

      {/* VIP Perks & Cloud Auto-Topup Feature Ribbon */}
      <section className="p-space-md rounded-2xl bg-gradient-to-r from-surface-container-low via-surface-container-high to-surface-container-low shadow-lg flex flex-col md:flex-row items-center justify-between gap-space-md border border-secondary-container/25">
        <div className="flex items-center gap-space-md">
          <div className="w-12 h-12 rounded-xl bg-primary-container/20 flex items-center justify-center text-primary-container shrink-0">
            <span className="material-symbols-outlined text-[28px]">speed</span>
          </div>
          <div>
            <h4 className="font-headline-md text-sm text-on-surface font-bold flex items-center gap-2 flex-wrap">
              <span>شحن فوري مباشر لمفضلتك</span>
              <span className="px-2 py-0.5 rounded bg-tertiary-container/20 text-tertiary-container font-label-sm text-label-sm">
                ميزة ذكية
              </span>
            </h4>
            <p className="font-body-md text-xs text-on-surface-variant mt-0.5">
              يتم حفظ بيانات حساباتك ومعرفات الـ ID لمنتجاتك المفضلة تلقائياً
              لتسريع عمليات الشراء المستقبلية.
            </p>
          </div>
        </div>
        <div className="shrink-0 flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              triggerToast(
                "الشحن السحابي يحفظ معرف اللاعب ID الخاص بك لتعبئة الرصيد بضغطة واحدة",
                "info"
              )
            }
            className="px-4 py-2 rounded-xl bg-on-secondary-fixed hover:bg-secondary-container text-on-surface font-label-md text-label-md transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px] text-primary-container">
              info
            </span>
            <span>كيف يعمل الشحن السحابي؟</span>
          </button>
        </div>
      </section>
    </UserPageLayout>
  );
}
