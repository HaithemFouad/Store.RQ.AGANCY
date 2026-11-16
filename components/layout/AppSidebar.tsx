"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SIDEBAR_NAV_ITEMS } from "@/data/home-data";
import { STORE_CONFIG } from "@/lib/config";

interface AppSidebarProps {
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  isOpenDesktop: boolean;
}

export function AppSidebar({
  isOpenMobile,
  onCloseMobile,
  isOpenDesktop,
}: AppSidebarProps) {
  const router = useRouter();

  const handleNavClick = (id: string) => {
    if (isOpenMobile) {
      onCloseMobile();
    }
    if (id === "whatsapp-support") {
      window.open(STORE_CONFIG.whatsappSupportUrl, "_blank", "noopener,noreferrer");
      return;
    }
    window.dispatchEvent(
      new CustomEvent("rokn:navigate", { detail: { target: `page:${id}` } })
    );
  };

  /**
   * Google Authentication Frontend Path:
   * Bypasses `/register`, `/complete-information`, and `/email-confirmation` and goes directly to `/`.
   * TODO(BACKEND): Connect real Google OAuth 2.0 authentication here in the backend phase.
   */
  const handleGooglePlaceholder = () => {
    if (isOpenMobile) {
      onCloseMobile();
    }
    router.push("/");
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

      {/* Right Sidebar (Collapsible on Desktop & Slide-over Drawer on Mobile) */}
      <aside
        aria-label="القائمة الجانبية"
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
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          {/* Store Login Card */}
          <div className="p-space-md rounded-xl bg-surface-container-high flex flex-col gap-space-sm shadow-[0_8px_24px_-4px_rgba(10,6,25,0.6)]">
            <span className="font-headline-md text-headline-md text-on-surface">
              تسجيل الدخول
            </span>
            <p className="font-body-md text-body-md text-on-surface-variant">
              قم بتسجيل الدخول وتمتع بتجربة شراء سهلة
            </p>
            <Link
              href="/login"
              onClick={onCloseMobile}
              className="mt-space-xs w-full py-space-sm rounded-lg bg-tertiary-container hover:bg-tertiary-fixed text-on-tertiary-container font-label-lg text-label-lg text-center transition-all shadow-[0_4px_20px_rgba(0,201,120,0.35)] cursor-pointer"
            >
              تسجيل الدخول
            </Link>
            {/* TODO(BACKEND): Connect Google OAuth sign-in provider in future authentication phase */}
            <button
              type="button"
              onClick={handleGooglePlaceholder}
              className="w-full py-space-sm rounded-lg bg-surface-bright hover:bg-surface-container-highest text-on-surface font-label-md text-label-md flex items-center justify-center gap-space-xs transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                account_circle
              </span>
              <span>تسجيل الدخول بواسطة Google</span>
            </button>
          </div>

          {/* Sidebar Navigation */}
          <nav
            aria-label="روابط التنقل"
            className="flex flex-col gap-space-xs"
          >
            {SIDEBAR_NAV_ITEMS.map((item) => {
              const isActive = Boolean(item.isActive);
              if (item.href.startsWith("/")) {
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={onCloseMobile}
                    className={
                      isActive
                        ? "flex items-center gap-space-sm px-space-md py-space-sm transition-colors bg-surface-container text-tertiary font-bold rounded-lg"
                        : "flex items-center gap-space-sm px-space-md py-space-sm rounded-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors font-body-md text-body-md"
                    }
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </Link>
                );
              }
              return (
                <a
                  key={item.id}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={(e) => {
                    if (item.href.startsWith("#")) {
                      e.preventDefault();
                    }
                    handleNavClick(item.id);
                  }}
                  className={
                    isActive
                      ? "flex items-center gap-space-sm px-space-md py-space-sm transition-colors bg-surface-container text-tertiary font-bold rounded-lg"
                      : "flex items-center gap-space-sm px-space-md py-space-sm rounded-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors font-body-md text-body-md"
                  }
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>
        </div>

        {/* Bottom Social Links */}
        <div className="flex flex-col gap-space-md pt-space-md">
          <div className="flex items-center justify-center gap-space-md pt-space-xs">
            <a
              href={STORE_CONFIG.socialLinks.forumUrl}
              aria-label="مجتمع المتجر"
              onClick={(e) => e.preventDefault()}
              className="p-space-sm rounded-full bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-colors flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-[20px]">
                forum
              </span>
            </a>
            <a
              href={STORE_CONFIG.socialLinks.telegramUrl}
              aria-label="قناة التيليجرام"
              onClick={(e) => e.preventDefault()}
              className="p-space-sm rounded-full bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-colors flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-[20px]">
                send
              </span>
            </a>
          </div>
        </div>
      </aside>
    </>
  );
}
