"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BenefitsSection } from "@/components/home/BenefitsSection";
import { CategoriesSection } from "@/components/home/CategoriesSection";
import { HeroSection } from "@/components/home/HeroSection";
import { SearchAndTrustBar } from "@/components/home/SearchAndTrustBar";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { AppFooter, InPageFooterNote } from "@/components/layout/AppFooter";
import { AppHeader } from "@/components/layout/AppHeader";
import { RegisteredUserSidebar } from "@/components/layout/RegisteredUserSidebar";
import { WhatsAppFloatingButton } from "@/components/layout/WhatsAppFloatingButton";
import { USER_ROUTES } from "@/data/user-data";
import {
  getCustomerMeApi,
  resolveCustomerAssetUrl,
  type CustomerProfile,
} from "@/lib/api/customer-auth";
import {
  fetchPublicStoreSectionsApi,
  type PublicStoreSection,
} from "@/lib/api/storefront";
import type { DemoUser, RegisteredNavItem, StoreCategory } from "@/types/store";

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
    name: customer.displayName,
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email,
    username: customer.username || customer.customerCode,
    walletBalance: formatWalletBalance(
      customer.walletBalance,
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

function mapSectionToCategory(sec: PublicStoreSection): StoreCategory {
  return {
    id: sec.id,
    slug: sec.id,
    title: sec.name,
    description:
      sec.description ||
      (sec.activeProductsCount > 0
        ? `${sec.activeProductsCount} منتج متاح`
        : "قسم معتمد في ركن روقان ستور"),
    imageUrl: "",
    badgeText:
      sec.badgeText ||
      (sec.activeProductsCount > 0
        ? `${sec.activeProductsCount} منتج`
        : "متاح"),
    badgeIcon: sec.icon || "category",
    badgeTone: "gold",
    searchKeywords: [sec.name, sec.description].filter(Boolean),
    isAvailable: sec.isActive && !sec.isArchived,
  };
}

export function RegisteredUserHomepageShell() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [authChecking, setAuthChecking] = useState(true);
  const [user, setUser] = useState<DemoUser | null>(null);
  const [sections, setSections] = useState<StoreCategory[]>([]);
  const [sectionsLoading, setSectionsLoading] = useState(true);
  const [sectionsError, setSectionsError] = useState<string | null>(null);

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  const [selectedCategoryTitle, setSelectedCategoryTitle] = useState<
    string | null
  >(null);
  const [pendingRouteNotice, setPendingRouteNotice] = useState<{
    label: string;
    href: string;
  } | null>(null);

  const loadSections = useCallback(async () => {
    setSectionsLoading(true);
    setSectionsError(null);
    try {
      const apiSections = await fetchPublicStoreSectionsApi();
      setSections(apiSections.map(mapSectionToCategory));
    } catch (err) {
      setSections([]);
      setSectionsError(
        err instanceof Error
          ? err.message
          : "تعذر تحميل الأقسام حالياً، يرجى المحاولة لاحقاً."
      );
    } finally {
      setSectionsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      setAuthChecking(true);
      try {
        const me = await getCustomerMeApi();
        if (!active) return;
        if (!me) {
          router.replace("/login");
          return;
        }
        setUser(mapCustomerToSidebarUser(me.customer));
        setAuthChecking(false);
        void loadSections();
      } catch {
        if (active) {
          router.replace("/login");
        }
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [router, loadSections]);

  const filteredCategories = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return sections;
    }

    return sections.filter((cat) => {
      const matchesTitle = cat.title.toLowerCase().includes(query);
      const matchesDesc = cat.description.toLowerCase().includes(query);
      const matchesKeywords = cat.searchKeywords.some((kw) =>
        kw.toLowerCase().includes(query)
      );
      return matchesTitle || matchesDesc || matchesKeywords;
    });
  }, [searchQuery, sections]);

  const handleSelectCategory = (category: StoreCategory) => {
    if (category.isAvailable === false) {
      setSelectedCategoryTitle(`${category.title} (غير متاح حالياً)`);
      return;
    }
    if (category.slug === "app-recharge") {
      router.push("/app-recharge");
      return;
    }
    if (category.slug === "games") {
      router.push("/games");
      return;
    }
    if (category.slug === "digital-cards") {
      router.push("/digital-cards");
      return;
    }
    if (category.slug === "data-and-telecom") {
      router.push("/telecom-data");
      return;
    }
    setSelectedCategoryTitle(category.title);
  };

  const handleSelectNavItem = (item: RegisteredNavItem) => {
    if (!item.routeExists) {
      setPendingRouteNotice({ label: item.label, href: item.href });
    } else {
      setPendingRouteNotice(null);
    }
  };

  if (authChecking || !user) {
    return (
      <div className="min-h-screen bg-surface text-on-surface flex flex-col items-center justify-center gap-3 p-6">
        <div className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center">
          <span className="material-symbols-outlined text-primary-container animate-spin text-[22px]">
            progress_activity
          </span>
        </div>
        <p className="font-label-md text-xs text-secondary font-bold">
          جاري تحميل بيانات حسابك...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      {/* Right Sidebar for Registered User (Collapsible on Desktop & Mobile) */}
      <RegisteredUserSidebar
        user={user}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        isOpenDesktop={isDesktopSidebarOpen}
        onSelectNavItem={handleSelectNavItem}
      />

      {/* Main Content Area beside Sidebar */}
      <div
        className={`min-h-screen flex flex-col justify-between transition-[margin] duration-300 ease-in-out ${
          isDesktopSidebarOpen ? "md:mr-[280px]" : "md:mr-0"
        }`}
      >
        <AppHeader
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          isDesktopSidebarOpen={isDesktopSidebarOpen}
          onToggleDesktopSidebar={() =>
            setIsDesktopSidebarOpen((prev) => !prev)
          }
          user={user}
        />

        <main className="w-full pt-16 bg-surface flex-1">
          <div className="flex flex-col w-full">
            {/* Top Announcement Banner (Showing Authenticated User's Real Wallet Balance) */}
            <AnnouncementBar
              walletBalance={user.walletBalance}
              addBalanceHref={USER_ROUTES.charge}
            />

            {/* Main Container */}
            <div className="w-full max-w-[1280px] mx-auto px-space-md md:px-margin-desktop py-space-lg flex flex-col gap-space-xl">
              {/* Frontend Feedback Banner when clicking a planned account route */}
              {pendingRouteNotice && (
                <div
                  role="status"
                  className="w-full rounded-xl bg-surface-container-high px-space-md py-space-sm flex items-center justify-between gap-space-sm border border-primary-container/30 shadow-md"
                >
                  <div className="flex items-center gap-space-sm">
                    <span className="material-symbols-outlined text-primary-container text-[20px]">
                      route
                    </span>
                    <span className="font-body-md text-body-md text-on-surface">
                      وجهة التنقل{" "}
                      <strong className="text-primary-container">
                        {pendingRouteNotice.label}
                      </strong>{" "}
                      (<code dir="ltr" className="text-secondary">{pendingRouteNotice.href}</code>) جاهزة ومربوطة في القائمة الجانبية — سيتم بناء صفحتها في المرحلة المخصصة لها.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingRouteNotice(null)}
                    aria-label="إغلاق الإشعار"
                    className="text-on-surface-variant hover:text-on-surface flex items-center justify-center p-1 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      close
                    </span>
                  </button>
                </div>
              )}

              {/* Quick Search & Trust Ribbon */}
              <SearchAndTrustBar
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
              />

              {/* 1. Promotional Hero Banner (without Register CTA) */}
              <HeroSection showRegisterCta={false} />

              {/* 2. Store Categories Grid */}
              <CategoriesSection
                categories={filteredCategories}
                totalCount={sections.length}
                loading={sectionsLoading}
                loadError={sectionsError}
                searchQuery={searchQuery}
                selectedCategoryTitle={selectedCategoryTitle}
                onSelectCategory={handleSelectCategory}
                onClearSearch={() => setSearchQuery("")}
                onDismissNotice={() => setSelectedCategoryTitle(null)}
                onRetry={() => void loadSections()}
              />

              {/* 3. Why Choose Rokn Rawaqan Feature Bar */}
              <BenefitsSection />

              {/* 4. In-Page Footer Note & Copyright */}
              <InPageFooterNote />
            </div>

            {/* Floating Direct WhatsApp Button */}
            <WhatsAppFloatingButton />
          </div>
        </main>

        {/* Bottom Bar Footer */}
        <AppFooter />
      </div>
    </div>
  );
}
