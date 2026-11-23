"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAdminShell } from "@/components/admin/AdminShellProvider";
import { ADMIN_NAV_ITEMS } from "@/lib/mock/admin-overview";

const BANNER_NAV_REQUIRED_PERMISSIONS = [
  "content:store:view",
  "content:store:manage",
  "sub:store:banners",
] as const;

const CURRENCIES_NAV_PERMISSION = "sub:store:currencies";

interface AdminSidebarProps {
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  isCollapsedDesktop: boolean;
  onToggleCollapseDesktop: () => void;
}

export function AdminSidebar({
  isOpenMobile,
  onCloseMobile,
  isCollapsedDesktop,
  onToggleCollapseDesktop,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const { currentAdmin } = useAdminShell();

  const canViewBannersNav = (() => {
    if (!currentAdmin) return false;
    if (currentAdmin.role.code === "SUPER_ADMIN") return true;
    const granted = new Set(currentAdmin.role.permissionIds);
    return BANNER_NAV_REQUIRED_PERMISSIONS.some((perm) => granted.has(perm));
  })();

  const canViewCurrenciesNav = (() => {
    if (!currentAdmin) return false;
    if (currentAdmin.role.code === "SUPER_ADMIN") return true;
    const granted = new Set(currentAdmin.role.permissionIds);
    return granted.has(CURRENCIES_NAV_PERMISSION);
  })();

  const visibleNavItems = ADMIN_NAV_ITEMS.filter((item) => {
    if (item.id === "banners") {
      return canViewBannersNav;
    }
    if (item.id === "currencies") {
      return canViewCurrenciesNav;
    }
    return true;
  });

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

      {/* Right-Side Admin Sidebar */}
      <aside
        aria-label="القائمة الإدارية"
        className={`fixed right-0 top-0 h-screen bg-surface-container-low z-50 flex flex-col justify-between shadow-[0_1px_8px_rgba(0,0,0,0.25)] border-l border-surface-container-highest/40 transition-all duration-300 ${
          isOpenMobile ? "translate-x-0 w-72" : "translate-x-full w-72"
        } md:translate-x-0 ${
          isCollapsedDesktop ? "md:w-20" : "md:w-20 xl:w-72"
        }`}
      >
        <div className="flex flex-col flex-1 overflow-y-auto">
          {/* Brand Header */}
          <div
            className={`flex gap-2 ${
              isCollapsedDesktop
                ? "flex-col items-center justify-center px-2 py-4"
                : "p-space-md xl:p-space-lg items-center justify-between md:flex-col md:items-center md:px-2 md:py-4 xl:flex-row xl:justify-between xl:p-space-lg"
            }`}
          >
            <div className="flex items-center gap-space-sm min-w-0">
              <Image
                src="/images/logo.png"
                alt="ركن روقان ستور"
                width={40}
                height={40}
                className="w-10 h-10 object-contain shrink-0 drop-shadow-[0_0_16px_rgba(255,196,0,0.3)]"
              />
              <div
                className={`min-w-0 ${
                  isCollapsedDesktop ? "hidden" : "block md:hidden xl:block"
                }`}
              >
                <h1 className="font-headline-md text-title-md text-on-surface font-bold truncate">
                  RQ Agency
                </h1>
                <span className="font-label-sm text-label-sm text-secondary truncate block mt-0.5">
                  لوحة الإدارة والمراقبة
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleCollapseDesktop}
              aria-label="طي أو توسيع القائمة"
              className="hidden xl:flex text-secondary hover:text-on-surface transition-colors p-1 cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]">
                dock_to_right
              </span>
            </button>

            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="إغلاق القائمة"
              className="md:hidden text-secondary hover:text-on-surface transition-colors p-1 cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]">
                close
              </span>
            </button>
          </div>

          {/* Navigation Links */}
          <nav
            aria-label="أقسام لوحة التحكم"
            className="px-3 py-space-sm space-y-1.5"
          >
            {visibleNavItems.map((item) => {
              const matchingHrefs = visibleNavItems.filter((nav) =>
                nav.href === "/admin"
                  ? pathname === "/admin"
                  : pathname?.startsWith(nav.href)
              ).map((nav) => nav.href);
              const longestMatch = matchingHrefs.sort(
                (a, b) => b.length - a.length
              )[0];
              const isActive = item.href === longestMatch;

              const badgeStyle =
                item.badgeTone === "gold"
                  ? "bg-surface-container-highest text-primary-container"
                  : item.badgeTone === "mint"
                    ? "bg-surface-container-highest text-tertiary"
                    : "bg-error-container text-on-error-container";

              if (!item.enabled) {
                return (
                  <div
                    key={item.id}
                    aria-disabled="true"
                    title={`${item.label} (قريباً)`}
                    className="flex items-center justify-between px-3 py-2.5 rounded-xl font-label-lg text-label-lg text-on-surface-variant/60 bg-transparent cursor-not-allowed select-none"
                  >
                    <div className="flex items-center gap-space-sm min-w-0">
                      <span className="material-symbols-outlined text-[20px] shrink-0">
                        {item.icon}
                      </span>
                      <span
                        className={`truncate ${
                          isCollapsedDesktop
                            ? "hidden"
                            : "block md:hidden xl:block"
                        }`}
                      >
                        {item.label}
                      </span>
                    </div>
                    <div
                      className={`items-center gap-1.5 shrink-0 ${
                        isCollapsedDesktop
                          ? "hidden"
                          : "flex md:hidden xl:flex"
                      }`}
                    >
                      {typeof item.badgeCount === "number" && (
                        <span
                          className={`font-label-sm text-[10px] px-2 py-0.5 rounded-full font-bold ${badgeStyle}`}
                        >
                          {item.badgeCount}
                        </span>
                      )}
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-surface-container-high text-on-surface-variant">
                        قريباً
                      </span>
                    </div>
                  </div>
                );
              }

              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={onCloseMobile}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl font-label-lg text-label-lg transition-colors ${
                    isActive
                      ? "bg-primary-container text-on-primary-container font-bold shadow-[0_0_15px_rgba(255,196,0,0.25)]"
                      : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                  }`}
                >
                  <div className="flex items-center gap-space-sm min-w-0">
                    <span className="material-symbols-outlined text-[20px] shrink-0">
                      {item.icon}
                    </span>
                    <span
                      className={`truncate ${
                        isCollapsedDesktop
                          ? "hidden"
                          : "block md:hidden xl:block"
                      }`}
                    >
                      {item.label}
                    </span>
                  </div>
                  <span
                    className={`font-label-sm text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${
                      typeof item.badgeCount !== "number" || isCollapsedDesktop
                        ? "hidden"
                        : "inline-flex md:hidden xl:inline-flex"
                    } ${
                      isActive
                        ? "bg-on-primary-container/15 text-on-primary-container"
                        : badgeStyle
                    }`}
                  >
                    {typeof item.badgeCount === "number" ? item.badgeCount : ""}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom System Status & Store Return */}
        <div className="p-3 xl:p-space-md bg-surface-container/50 space-y-space-sm border-t border-surface-container-highest/30">
          <div
            className={`items-center justify-between px-space-md py-2 rounded-lg bg-surface-container-high/60 ${
              isCollapsedDesktop ? "hidden" : "flex md:hidden xl:flex"
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
              <span className="font-label-sm text-label-sm text-on-surface">
                النظام: متصل وسليم
              </span>
            </div>
            <span className="font-label-sm text-[10px] text-tertiary font-bold">
              Live API
            </span>
          </div>

          <div className="flex items-center justify-between px-1">
            <Link
              href="/home_user"
              className="flex items-center gap-2 font-label-md text-label-md text-secondary hover:text-primary-container transition-colors"
              title="العودة للمتجر"
            >
              <span className="material-symbols-outlined text-[18px]">
                storefront
              </span>
              <span
                className={
                  isCollapsedDesktop ? "hidden" : "block md:hidden xl:block"
                }
              >
                واجهة المتجر
              </span>
            </Link>

            <button
              type="button"
              onClick={onToggleCollapseDesktop}
              aria-label="تبديل عرض القائمة"
              className="hidden xl:flex p-1 text-secondary hover:text-on-surface transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                {isCollapsedDesktop ? "last_page" : "first_page"}
              </span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
