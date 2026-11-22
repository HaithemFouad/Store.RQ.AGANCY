"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { AppFooter, InPageFooterNote } from "@/components/layout/AppFooter";
import { AppHeader } from "@/components/layout/AppHeader";
import { RegisteredUserSidebar } from "@/components/layout/RegisteredUserSidebar";
import { WhatsAppFloatingButton } from "@/components/layout/WhatsAppFloatingButton";
import { DEMO_USER, USER_ROUTES } from "@/data/user-data";
import type { DemoUser } from "@/types/store";

interface UserPageLayoutProps {
  children: ReactNode;
  showAnnouncementBar?: boolean;
  maxWidthClass?: string;
  user?: DemoUser;
}

/**
 * Shared Layout Shell for Registered User Routes.
 * Keeps only the truly shared persistent chrome (Sidebar, Header, Footer, WhatsApp button)
 * while each route's `page.tsx` owns its own markup, local state, and domain logic.
 */
export function UserPageLayout({
  children,
  showAnnouncementBar = true,
  maxWidthClass = "max-w-[1400px]",
  user = DEMO_USER,
}: UserPageLayoutProps) {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      {/* Right Sidebar for Registered User */}
      <RegisteredUserSidebar
        user={user}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        isOpenDesktop={isDesktopSidebarOpen}
        onSelectNavItem={() => {}}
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
            {showAnnouncementBar && (
              <AnnouncementBar
                walletBalance={user.walletBalance}
                addBalanceHref={USER_ROUTES.charge}
              />
            )}

            <div
              className={`w-full ${maxWidthClass} mx-auto px-space-md md:px-margin-desktop py-space-lg flex flex-col gap-space-lg`}
            >
              {children}

              <InPageFooterNote />
            </div>

            <WhatsAppFloatingButton />
          </div>
        </main>

        <AppFooter />
      </div>
    </div>
  );
}
