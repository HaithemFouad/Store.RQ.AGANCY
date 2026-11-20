"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BenefitsSection } from "@/components/home/BenefitsSection";
import { CategoriesSection } from "@/components/home/CategoriesSection";
import { HeroSection } from "@/components/home/HeroSection";
import { SearchAndTrustBar } from "@/components/home/SearchAndTrustBar";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { AppFooter, InPageFooterNote } from "@/components/layout/AppFooter";
import { AppHeader } from "@/components/layout/AppHeader";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { WhatsAppFloatingButton } from "@/components/layout/WhatsAppFloatingButton";
import { STORE_CATEGORIES } from "@/data/home-data";
import { isStoreSectionAvailable } from "@/lib/mock/admin-store";
import type { StoreCategory } from "@/types/store";

export function GuestHomepageShell() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [catalogTick, setCatalogTick] = useState(0);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  const [selectedCategoryTitle, setSelectedCategoryTitle] = useState<
    string | null
  >(null);

  useEffect(() => {
    const syncCatalog = () => setCatalogTick((v) => v + 1);
    syncCatalog();
    window.addEventListener("rokn-store-catalog-updated", syncCatalog);
    window.addEventListener("storage", syncCatalog);
    return () => {
      window.removeEventListener("rokn-store-catalog-updated", syncCatalog);
      window.removeEventListener("storage", syncCatalog);
    };
  }, []);

  const filteredCategories = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const enriched = STORE_CATEGORIES.map((cat) => ({
      ...cat,
      isAvailable: catalogTick > 0 ? isStoreSectionAvailable(cat.id) : true,
    }));
    if (!query) {
      return enriched;
    }

    return enriched.filter((cat) => {
      const matchesTitle = cat.title.toLowerCase().includes(query);
      const matchesDesc = cat.description.toLowerCase().includes(query);
      const matchesKeywords = cat.searchKeywords.some((kw) =>
        kw.toLowerCase().includes(query)
      );
      return matchesTitle || matchesDesc || matchesKeywords;
    });
  }, [searchQuery, catalogTick]);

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
            {/* Top Announcement Banner */}
            <AnnouncementBar />

            {/* Main Container */}
            <div className="w-full max-w-[1280px] mx-auto px-space-md md:px-margin-desktop py-space-lg flex flex-col gap-space-xl">
              {/* Quick Search & Trust Ribbon */}
              <SearchAndTrustBar
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
              />

              {/* 1. Promotional Hero Banner */}
              <HeroSection />

              {/* 2. Store Categories Grid (4 Columns x 2 Rows) */}
              <CategoriesSection
                categories={filteredCategories}
                totalCount={STORE_CATEGORIES.length}
                searchQuery={searchQuery}
                selectedCategoryTitle={selectedCategoryTitle}
                onSelectCategory={handleSelectCategory}
                onClearSearch={() => setSearchQuery("")}
                onDismissNotice={() => setSelectedCategoryTitle(null)}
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
