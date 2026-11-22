"use client";

import Image from "next/image";
import { useMemo } from "react";
import { UserAccountActions } from "@/components/layout/UserAccountActions";
import { UserNavigation } from "@/components/layout/UserNavigation";
import { UserProfileSidebar } from "@/components/layout/UserProfileSidebar";
import { REGISTERED_USER_NAV_SECTIONS } from "@/data/user-data";
import { STORE_CONFIG } from "@/lib/config";
import type { DemoUser, RegisteredNavItem } from "@/types/store";

interface RegisteredUserSidebarProps {
  user: DemoUser;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  isOpenDesktop: boolean;
  onSelectNavItem: (item: RegisteredNavItem) => void;
}

export function RegisteredUserSidebar({
  user,
  isOpenMobile,
  onCloseMobile,
  isOpenDesktop,
  onSelectNavItem,
}: RegisteredUserSidebarProps) {
  const navSections = useMemo(() => {
    if (!user.apiEnabled) {
      return REGISTERED_USER_NAV_SECTIONS;
    }
    return REGISTERED_USER_NAV_SECTIONS.map((section) =>
      section.id === "main-navigation"
        ? {
            ...section,
            items: [
              ...section.items,
              {
                id: "api-settings",
                label: "إعدادات الـ API",
                icon: "api",
                href: "/api-settings",
                routeExists: true,
              },
            ],
          }
        : section
    );
  }, [user.apiEnabled]);

  const handleSelectItem = (item: RegisteredNavItem) => {
    if (isOpenMobile) {
      onCloseMobile();
    }
    onSelectNavItem(item);
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          className="fixed inset-0 bg-surface-container-lowest/80 backdrop-blur-sm z-40 md:hidden transition-opacity"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* Right Sidebar (Fixed 280px on Desktop, Collapsible Drawer on Mobile) */}
      <aside
        aria-label="قائمة حساب المستخدم"
        className={`fixed right-0 top-0 h-full w-[280px] bg-surface-container-low z-50 flex flex-col justify-between p-space-md shadow-[0_1px_8px_rgba(0,0,0,0.04)] overflow-y-auto transition-transform duration-300 ease-in-out ${
          isOpenMobile ? "translate-x-0" : "translate-x-full"
        } ${isOpenDesktop ? "md:translate-x-0" : "md:translate-x-full"}`}
      >
        <div className="flex flex-col gap-space-md">
          {/* Mobile Drawer Close Header (Mobile Only) */}
          <div className="flex items-center justify-between md:hidden pb-space-xs border-b border-surface-container-highest/50">
            <div className="flex items-center gap-space-xs">
              <Image
                src="/images/logo.png"
                alt={STORE_CONFIG.brandNameAr}
                width={32}
                height={32}
                className="w-8 h-8 object-contain"
              />
              <span className="font-headline-md text-title-md text-primary font-bold">
                {STORE_CONFIG.brandNameAr}
              </span>
            </div>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="إغلاق القائمة الجانبية"
              className="w-8 h-8 rounded-lg bg-surface-container hover:bg-surface-bright text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">
                close
              </span>
            </button>
          </div>

          {/* A. User Profile Header */}
          <UserProfileSidebar user={user} />

          {/* B. Main Navigation, C. Communication, D. Account & Security */}
          <UserNavigation
            sections={navSections}
            onSelectItem={handleSelectItem}
          />
        </div>

        {/* E. Logout Action at Bottom of Sidebar */}
        <div className="mt-space-md">
          <UserAccountActions onLogoutClick={onCloseMobile} />
        </div>
      </aside>
    </>
  );
}
