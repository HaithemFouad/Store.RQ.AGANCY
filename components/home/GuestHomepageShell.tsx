"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BenefitsSection } from "@/components/home/BenefitsSection";
import { CategoriesSection } from "@/components/home/CategoriesSection";
import { HeroSection } from "@/components/home/HeroSection";
import { SearchAndTrustBar } from "@/components/home/SearchAndTrustBar";
import { AppFooter, InPageFooterNote } from "@/components/layout/AppFooter";
import { AppHeader } from "@/components/layout/AppHeader";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { WhatsAppFloatingButton } from "@/components/layout/WhatsAppFloatingButton";
import {
  fetchPublicStoreSectionsApi,
  type PublicStoreSection,
} from "@/lib/api/storefront";
import type { StoreCategory } from "@/types/store";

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

export function GuestHomepageShell() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [sections, setSections] = useState<StoreCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  const [selectedCategoryTitle, setSelectedCategoryTitle] = useState<
    string | null
  >(null);

  const loadSections = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const apiSections = await fetchPublicStoreSectionsApi();
      setSections(apiSections.map(mapSectionToCategory));
    } catch (err) {
      setSections([]);
      setLoadError(
        err instanceof Error
          ? err.message
          : "تعذر تحميل الأقسام حالياً، يرجى المحاولة لاحقاً."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSections();
  }, [loadSections]);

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

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      {/* Right Sidebar (Collapsible on Desktop & Mobile) */}
      <AppSidebar
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        isOpenDesktop={isDesktopSidebarOpen}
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
        />

        <main className="w-full pt-16 bg-surface flex-1">
          <div className="flex flex-col w-full">
            {/* Main Container */}
            <div className="w-full max-w-[1280px] mx-auto px-space-md md:px-margin-desktop py-space-lg flex flex-col gap-space-xl">
              {/* Quick Search & Trust Ribbon */}
              <SearchAndTrustBar
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
              />

              {/* 1. Promotional Hero Banner */}
              <HeroSection />

              {/* 2. Store Categories Grid */}
              <CategoriesSection
                categories={filteredCategories}
                totalCount={sections.length}
                loading={loading}
                loadError={loadError}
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
