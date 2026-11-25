"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AppFooter, InPageFooterNote } from "@/components/layout/AppFooter";
import { AppHeader } from "@/components/layout/AppHeader";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { WhatsAppFloatingButton } from "@/components/layout/WhatsAppFloatingButton";
import { PurchaseModal } from "@/components/store/PurchaseModal";
import { SafeImage } from "@/components/store/SafeImage";
import {
  GamesGridSkeleton,
  LoadMoreTrigger,
} from "@/components/store/StorefrontProductSkeletons";
import {
  getCustomerMeApi,
  resolveCustomerAssetUrl,
  type CustomerProfile,
} from "@/lib/api/customer-auth";
import {
  resolveMaterialIconName,
  resolveStoreAssetUrl,
  type PublicStoreProduct,
  type PublicStoreSection,
} from "@/lib/api/storefront";
import {
  useActiveDisplayCurrency,
  useDebouncedProductSearch,
  useInfiniteStoreProducts,
  useIntersectionLoadMore,
  useStorefrontSections,
} from "@/lib/hooks/useStorefrontCatalog";
import {
  convertStoreAmountToCurrency,
  multiplyStoreAmountCeil2,
} from "@/lib/utils/currency-conversion";
import type { DemoUser } from "@/types/store";

function formatWalletBalance(balance: number, currency: string): string {
  const formatted = Number(balance || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const unit = currency === "EGP" ? "ج.م" : currency || "USD";
  return `${formatted} ${unit}`;
}

function mapCustomerToSidebarUser(customer: CustomerProfile): DemoUser {
  return {
    id: customer.id,
    customerCode: customer.customerCode,
    name:
      customer.displayName ||
      `${customer.firstName} ${customer.lastName}`.trim() ||
      customer.username,
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email,
    username: customer.username,
    walletBalance: formatWalletBalance(
      customer.walletBalance ?? 0,
      customer.currency
    ),
    accountStatusLabel: "نشط",
    accountStatus: "Active",
    identityVerification: customer.kycVerified ? "Verified" : "Not verified",
    identityVerificationLabel: customer.kycVerified ? "موثّق" : "غير موثّق",
    apiEnabled: customer.apiEnabled,
    avatarUrl: resolveCustomerAssetUrl(customer.avatarUrl),
  };
}

function computeProductCardPricing(product: PublicStoreProduct): {
  price: number;
  isStartingFrom: boolean;
  modeBadge: string;
  ctaLabel: string;
} {
  if (
    product.openingType === "server_first" &&
    Array.isArray(product.servers) &&
    product.servers.length > 0
  ) {
    const serverPrices = product.servers
      .flatMap((s) => s.packages || [])
      .filter((p) => p.isActive !== false && typeof p.sellPrice === "number")
      .map((p) => p.sellPrice);
    const minPrice =
      serverPrices.length > 0
        ? Math.min(...serverPrices)
        : (product.sellPrice ?? 0);
    return {
      price: minPrice,
      isStartingFrom: true,
      modeBadge: "متعدد السيرفرات",
      ctaLabel: "اختر السيرفر والباقة",
    };
  }

  if (
    product.pricingType === "packages" &&
    Array.isArray(product.packages) &&
    product.packages.length > 0
  ) {
    const pkgPrices = product.packages
      .filter((p) => p.isActive !== false && typeof p.sellPrice === "number")
      .map((p) => p.sellPrice);
    const minPrice =
      pkgPrices.length > 0 ? Math.min(...pkgPrices) : (product.sellPrice ?? 0);
    return {
      price: minPrice,
      isStartingFrom: true,
      modeBadge: "باقات متعددة",
      ctaLabel: "اختر الباقة واشحن",
    };
  }

  const unitPrice = product.singlePrice?.sellPrice ?? product.sellPrice ?? 0;
  const qtyField = (product.fields || []).find((f) => f.kind === "quantity");
  const minQty =
    typeof qtyField?.min === "number" && qtyField.min > 1 ? qtyField.min : 1;
  const effectivePrice =
    minQty > 1
      ? Number(multiplyStoreAmountCeil2(String(unitPrice), minQty))
      : unitPrice;

  return {
    price: effectivePrice,
    isStartingFrom: false,
    modeBadge:
      product.openingType === "custom" ? "خانات مخصصة" : "شحن مباشر",
    ctaLabel: "شحن المنتج الآن",
  };
}

function ProductCard({
  product,
  index,
  sectionIsActive,
  storeRatePerUsd,
  customerPrimaryCurrency,
  activeCurrencies,
  onSelect,
}: {
  product: PublicStoreProduct;
  index: number;
  sectionIsActive: boolean;
  storeRatePerUsd: string | null | undefined;
  customerPrimaryCurrency: string;
  activeCurrencies: ReturnType<
    typeof useActiveDisplayCurrency
  >["activeCurrencies"];
  onSelect: (product: PublicStoreProduct) => void;
}) {
  const imageUrl =
    resolveStoreAssetUrl(product.banner) || resolveStoreAssetUrl(product.logo);
  const { price, isStartingFrom, modeBadge, ctaLabel } =
    computeProductCardPricing(product);
  const targetCurrency =
    customerPrimaryCurrency && customerPrimaryCurrency !== "EGP"
      ? activeCurrencies.find(
          (c) => c.code.toUpperCase() === customerPrimaryCurrency.toUpperCase()
        ) ?? null
      : null;
  const converted = targetCurrency
    ? convertStoreAmountToCurrency(
        String(price),
        storeRatePerUsd,
        targetCurrency
      )
    : null;
  const currencyLabel =
    product.currency === "EGP" ? "ج.م" : product.currency || "EGP";
  const displayPriceText = converted
    ? converted.displayLine.replace(/^≈\s*/, "").replace(/\s*تقريبي$/, "")
    : `${Number(price).toLocaleString("en-US")} ${currencyLabel}`;
  const isAvailable =
    sectionIsActive &&
    (product.isPurchasable !== undefined
      ? product.isPurchasable
      : product.isActive !== false &&
        product.isAvailableForPurchase &&
        product.availability !== "unavailable");
  const isManual = product.fulfillment === "manual";

  return (
    <div
      role="button"
      tabIndex={isAvailable ? 0 : -1}
      aria-disabled={!isAvailable}
      onClick={() => {
        if (isAvailable) onSelect(product);
      }}
      onKeyDown={(e) => {
        if (isAvailable && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onSelect(product);
        }
      }}
      className={`group relative bg-surface-container rounded-2xl overflow-hidden flex flex-col justify-between shadow-xl transition-all duration-300 border border-secondary-container/25 ${
        isAvailable
          ? "hover:-translate-y-1.5 cursor-pointer"
          : "opacity-70 grayscale-[35%] cursor-not-allowed"
      }`}
    >
      <div>
        <div className="relative w-full h-44 overflow-hidden bg-surface-container-highest flex items-center justify-center">
          <SafeImage
            src={imageUrl}
            alt={product.name}
            width={400}
            height={176}
            priority={index < 4}
            fallbackIcon={resolveMaterialIconName(product.logo, "inventory_2")}
            iconClassName="material-symbols-outlined text-[48px] text-primary-container"
            className={`w-full h-full object-cover transition-transform duration-500 ${
              isAvailable ? "group-hover:scale-105" : ""
            }`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-surface-container via-surface-container/35 to-transparent" />

          <div className="absolute top-2.5 right-2.5 flex flex-col gap-1 items-end">
            {isAvailable ? (
              <span
                className={`px-2.5 py-1 rounded-lg font-label-sm text-label-sm font-bold flex items-center gap-1 shadow-md ${
                  !isManual
                    ? "bg-tertiary-container text-on-tertiary-container"
                    : "bg-primary-container text-on-primary-container"
                }`}
              >
                <span className="material-symbols-outlined text-[14px]">
                  {!isManual ? "bolt" : "verified"}
                </span>
                <span>{isManual ? "تسليم يدوي" : "تسليم فوري"}</span>
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-lg font-label-sm text-label-sm font-bold flex items-center gap-1 shadow-md bg-error-container text-on-error-container">
                <span className="material-symbols-outlined text-[14px]">
                  block
                </span>
                <span>غير متاح حالياً</span>
              </span>
            )}
          </div>

          <div className="absolute bottom-2.5 right-2.5">
            <span className="px-2 py-0.5 rounded-md bg-surface-container-lowest/80 backdrop-blur-sm text-tertiary-container font-label-sm text-label-sm flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-tertiary-container" />
              <span>{modeBadge}</span>
            </span>
          </div>
        </div>

        <div className="p-4 flex flex-col gap-2">
          <h2 className="font-headline-md text-base md:text-headline-md font-bold text-on-surface group-hover:text-primary-container transition-colors truncate">
            {product.name}
          </h2>
          <p className="font-body-md text-body-md text-on-surface-variant line-clamp-1">
            {product.nameEn || product.description || "منتج رقمي معتمد"}
          </p>
          <div className="mt-1 flex items-center gap-2 text-on-surface font-label-md text-label-md">
            <span className="material-symbols-outlined text-[18px] text-primary-container">
              monetization_on
            </span>
            <span>
              {isStartingFrom ? "تبدأ من: " : "السعر: "}
              <strong className="text-primary-container">
                {displayPriceText}
              </strong>
            </span>
          </div>
        </div>
      </div>

      <div className="p-4 pt-0">
        <div
          className={`w-full py-2.5 px-4 rounded-xl font-headline-md text-sm font-bold flex items-center justify-center gap-2 transition-all ${
            isAvailable
              ? "bg-surface-container-high group-hover:bg-primary-container text-on-surface group-hover:text-on-primary-container"
              : "bg-surface-container-highest text-on-surface-variant opacity-80"
          }`}
        >
          <span>{isAvailable ? ctaLabel : "غير متاح حالياً"}</span>
          <span className="material-symbols-outlined text-[18px]">
            {isAvailable ? "arrow_back" : "block"}
          </span>
        </div>
      </div>
    </div>
  );
}

interface StoreSectionClientProps {
  initialSection: PublicStoreSection;
}

export function StoreSectionClient({
  initialSection,
}: StoreSectionClientProps) {
  const sectionId = initialSection.id;

  const [sidebarUser, setSidebarUser] = useState<DemoUser | null>(null);
  const [customerPrimaryCurrency, setCustomerPrimaryCurrency] =
    useState<string>("EGP");
  const { storeRatePerUsd, activeCurrencies } = useActiveDisplayCurrency({
    isLoggedIn: Boolean(sidebarUser),
  });
  const [guestMobileOpen, setGuestMobileOpen] = useState(false);
  const [guestDesktopOpen, setGuestDesktopOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();
  const [activeProduct, setActiveProduct] = useState<PublicStoreProduct | null>(
    null
  );

  useEffect(() => {
    let active = true;
    const checkUser = async () => {
      try {
        const me = await getCustomerMeApi();
        if (active && me) {
          setSidebarUser(mapCustomerToSidebarUser(me.customer));
          setCustomerPrimaryCurrency(
            (me.customer.currency || "EGP").trim().toUpperCase()
          );
        }
      } catch {
        // guest user
      }
    };
    void checkUser();
    return () => {
      active = false;
    };
  }, []);

  const sectionsQuery = useStorefrontSections();
  const activeSection = useMemo(
    () =>
      sectionsQuery.data?.find(
        (s) =>
          s.id === sectionId &&
          (s.isVisible ?? s.isActive) &&
          !s.isArchived
      ) ?? initialSection,
    [sectionsQuery.data, sectionId, initialSection]
  );

  const productsQuery = useInfiniteStoreProducts(
    sectionId,
    Boolean(activeSection && activeSection.isActive)
  );
  const searchState = useDebouncedProductSearch(searchQuery, sectionId);
  const sentinelRef = useIntersectionLoadMore({
    hasNextPage:
      Boolean(productsQuery.hasNextPage) && !searchState.isSearchActive,
    isFetchingNextPage: productsQuery.isFetchingNextPage,
    fetchNextPage: productsQuery.fetchNextPage,
  });

  const products = useMemo(() => {
    if (searchState.isSearchActive) {
      return searchState.data ?? [];
    }
    return productsQuery.data?.pages.flatMap((p) => p.items) ?? [];
  }, [searchState.isSearchActive, searchState.data, productsQuery.data]);

  const isLoading = searchState.isSearchActive
    ? searchState.isLoading
    : productsQuery.isLoading;

  const isError = searchState.isSearchActive
    ? searchState.isError
    : productsQuery.isError;

  const handleRetry = () => {
    if (sectionsQuery.isError) {
      void sectionsQuery.refetch();
    }
    if (searchState.isSearchActive) {
      void searchState.refetch();
    } else {
      void productsQuery.refetch();
    }
  };

  if (activeSection && !activeSection.isActive) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-4"
      >
        <div className="w-full max-w-sm rounded-3xl bg-surface-container border border-secondary-container/40 p-6 text-center shadow-2xl space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-error-container/25 border border-error/30 text-error flex items-center justify-center">
            <span className="material-symbols-outlined text-[32px]">block</span>
          </div>
          <div className="space-y-1.5">
            <h1 className="font-headline-md text-lg font-extrabold text-on-surface">
              القسم غير متاح حالياً
            </h1>
            <p className="text-xs md:text-sm text-on-surface-variant leading-relaxed">
              عفواً، قسم{" "}
              <strong className="text-primary-container">
                {activeSection.name}
              </strong>{" "}
              غير متاح حالياً. يرجى المحاولة في وقت لاحق.
            </p>
          </div>
          <Link
            href={sidebarUser ? "/home_user" : "/"}
            className="block w-full py-2.5 rounded-xl bg-primary-container text-on-primary-container font-headline-md text-sm font-bold hover:brightness-110 transition-all"
          >
            العودة للرئيسية
          </Link>
        </div>
      </div>
    );
  }

  const content = (
    <>
      {/* Section Header */}
      <div className="rounded-3xl bg-surface-container border border-secondary-container/30 p-6 md:p-8 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container shrink-0 overflow-hidden">
            <SafeImage
              src={resolveStoreAssetUrl(activeSection?.icon)}
              alt={activeSection?.name || "القسم"}
              width={64}
              height={64}
              fallbackIcon={resolveMaterialIconName(
                activeSection?.icon,
                "category"
              )}
              iconClassName="material-symbols-outlined text-[34px] text-primary-container"
            />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-headline-lg text-2xl md:text-3xl font-extrabold text-on-surface">
                {activeSection?.name || "جاري تحميل القسم..."}
              </h1>
              {activeSection?.nameEn && (
                <span
                  dir="ltr"
                  className="text-xs md:text-sm font-semibold text-secondary"
                >
                  ({activeSection.nameEn})
                </span>
              )}
              {activeSection?.badgeText && (
                <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container text-xs font-bold">
                  {activeSection.badgeText}
                </span>
              )}
              {activeSection && !activeSection.isActive && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-error-container text-on-error-container text-xs font-bold">
                  <span className="material-symbols-outlined text-[14px]">
                    block
                  </span>
                  <span>غير متاح حالياً</span>
                </span>
              )}
            </div>
            <p className="text-xs md:text-sm text-on-surface-variant mt-1">
              {activeSection?.description ||
                "تصفح المنتجات المتوفرة داخل هذا القسم."}
            </p>
          </div>
        </div>

        <Link
          href={sidebarUser ? "/home_user" : "/"}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-bright border border-secondary-container/40 text-xs font-headline-md font-bold text-primary-container transition-all self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-[18px]">
            arrow_forward
          </span>
          <span>العودة للأقسام</span>
        </Link>
      </div>

      {/* Scoped Search Bar */}
      <div className="bg-surface-container p-4 rounded-2xl shadow-lg border border-secondary-container/25">
        <div className="relative w-full md:w-96">
          <span className="material-symbols-outlined absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث داخل القسم (حرفان على الأقل)..."
            className="w-full h-12 pr-11 pl-10 rounded-xl bg-surface-container-high text-on-surface placeholder:text-on-surface-variant/60 font-body-md text-body-md outline-none focus:bg-surface-container-highest transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="مسح البحث"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                close
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Products Grid / Skeleton / Error / Empty */}
      {isLoading ? (
        <GamesGridSkeleton count={8} />
      ) : isError ? (
        <div className="flex flex-col items-center justify-center p-12 text-center bg-surface-container rounded-2xl border border-error/30 gap-4">
          <span className="material-symbols-outlined text-[52px] text-error">
            cloud_off
          </span>
          <div className="space-y-1">
            <h2 className="font-headline-md text-lg font-bold text-on-surface">
              تعذر تحميل منتجات القسم
            </h2>
            <p className="text-sm text-on-surface-variant">
              حدث خطأ أثناء الاتصال بالخادم، يرجى المحاولة مرة أخرى.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRetry}
            className="px-6 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-headline-md text-sm font-bold cursor-pointer hover:brightness-110 transition-all"
          >
            إعادة المحاولة
          </button>
        </div>
      ) : products.length > 0 ? (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
            {products.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                index={index}
                sectionIsActive={Boolean(activeSection?.isActive)}
                storeRatePerUsd={storeRatePerUsd}
                customerPrimaryCurrency={customerPrimaryCurrency}
                activeCurrencies={activeCurrencies}
                onSelect={(prod) => {
                  if (prod.openingType === "server_first") {
                    const sectionSlug = encodeURIComponent(
                      initialSection.slug || initialSection.id
                    );
                    router.push(
                      `/store/${sectionSlug}/${encodeURIComponent(prod.id)}`
                    );
                    return;
                  }
                  setActiveProduct(prod);
                }}
              />
            ))}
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
        <div className="flex flex-col items-center justify-center p-12 text-center bg-surface-container rounded-2xl border border-secondary-container/25 gap-3">
          <span className="material-symbols-outlined text-[56px] text-on-surface-variant">
            inventory_2
          </span>
          <h2 className="font-headline-md text-lg font-bold text-on-surface">
            لا توجد منتجات في هذا القسم حاليًا
          </h2>
          {searchState.isSearchActive && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="mt-1 px-5 py-2 rounded-xl bg-primary-container text-on-primary-container text-xs font-bold cursor-pointer"
            >
              مسح البحث
            </button>
          )}
        </div>
      )}
    </>
  );

  if (sidebarUser) {
    return (
      <>
        <UserPageLayout maxWidthClass="max-w-[1400px]" user={sidebarUser}>
          {content}
        </UserPageLayout>
        {activeProduct && (
          <PurchaseModal
            mode="live"
            product={activeProduct}
            onClose={() => setActiveProduct(null)}
          />
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      {activeProduct && (
        <PurchaseModal
          mode="live"
          product={activeProduct}
          onClose={() => setActiveProduct(null)}
        />
      )}
      <AppSidebar
        isOpenMobile={guestMobileOpen}
        onCloseMobile={() => setGuestMobileOpen(false)}
        isOpenDesktop={guestDesktopOpen}
      />
      <div
        className={`min-h-screen flex flex-col justify-between transition-[margin] duration-300 ease-in-out ${
          guestDesktopOpen ? "md:mr-[280px]" : "md:mr-0"
        }`}
      >
        <AppHeader
          onOpenMobileSidebar={() => setGuestMobileOpen(true)}
          isDesktopSidebarOpen={guestDesktopOpen}
          onToggleDesktopSidebar={() => setGuestDesktopOpen((p) => !p)}
        />
        <main className="w-full pt-16 bg-surface flex-1">
          <div className="w-full max-w-[1400px] mx-auto px-space-md md:px-margin-desktop py-space-lg flex flex-col gap-space-lg">
            {content}
            <InPageFooterNote />
          </div>
          <WhatsAppFloatingButton />
        </main>
        <AppFooter />
      </div>
    </div>
  );
}
