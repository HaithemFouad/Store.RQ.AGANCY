"use client";

import Image from "next/image";
import Link from "next/link";
import { CurrencySelectorPill } from "@/components/layout/CurrencySelectorPill";
import { STORE_CONFIG } from "@/lib/config";
import type { DemoUser } from "@/types/store";

interface AppHeaderProps {
  onOpenMobileSidebar: () => void;
  isDesktopSidebarOpen: boolean;
  onToggleDesktopSidebar: () => void;
  user?: DemoUser;
  onUserClick?: () => void;
}

export function AppHeader({
  onOpenMobileSidebar,
  isDesktopSidebarOpen,
  onToggleDesktopSidebar,
  user,
  onUserClick,
}: AppHeaderProps) {
  return (
    <header
      className={`fixed top-0 left-0 h-16 bg-surface/80 backdrop-blur-xl z-40 shadow-[0_1px_8px_rgba(0,0,0,0.04)] transition-[right] duration-300 ease-in-out right-0 ${
        isDesktopSidebarOpen ? "md:right-[280px]" : "md:right-0"
      }`}
    >
      <div className="h-16 w-full px-margin md:px-margin-desktop flex items-center justify-between">
        {/* Right side in RTL (Start): Sidebar toggle buttons, Language selector, User icon */}
        <div className="flex items-center gap-space-sm">
          {/* Mobile menu button */}
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="فتح القائمة الجانبية"
            className="md:hidden p-space-xs text-on-surface-variant hover:text-on-surface flex items-center justify-center cursor-pointer"
          >
            <span className="material-symbols-outlined">menu</span>
          </button>

          {/* Desktop sidebar toggle button */}
          <button
            type="button"
            onClick={onToggleDesktopSidebar}
            aria-label={
              isDesktopSidebarOpen
                ? "إغلاق القائمة الجانبية"
                : "فتح القائمة الجانبية"
            }
            title={
              isDesktopSidebarOpen
                ? "إغلاق القائمة الجانبية"
                : "فتح القائمة الجانبية"
            }
            className="hidden md:flex p-space-xs rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-primary-container items-center justify-center transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">
              {isDesktopSidebarOpen ? "menu_open" : "menu"}
            </span>
          </button>

          <button
            type="button"
            aria-label="تغيير اللغة"
            className="flex items-center gap-space-xs cursor-pointer p-space-xs rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">
              language
            </span>
            <span className="font-label-md text-label-md">AR</span>
          </button>

          <CurrencySelectorPill isLoggedIn={Boolean(user)} />

          {user ? (
            onUserClick ? (
              <button
                type="button"
                onClick={onUserClick}
                aria-label={`حساب ${user.name}`}
                className="flex items-center gap-space-xs pl-2.5 pr-1 py-1 rounded-full bg-surface-container hover:bg-surface-container-high transition-colors cursor-pointer"
              >
                <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center relative">
                  <span className="material-symbols-outlined text-on-primary text-[17px]">
                    person
                  </span>
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-tertiary-container border border-surface" />
                </div>
                <span className="hidden sm:inline font-label-md text-label-md text-on-surface font-bold">
                  {user.name}
                </span>
              </button>
            ) : (
              <Link
                href="/profile"
                aria-label={`حساب ${user.name}`}
                className="flex items-center gap-space-xs pl-2.5 pr-1 py-1 rounded-full bg-surface-container hover:bg-surface-container-high transition-colors cursor-pointer"
              >
                <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center relative">
                  <span className="material-symbols-outlined text-on-primary text-[17px]">
                    person
                  </span>
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-tertiary-container border border-surface" />
                </div>
                <span className="hidden sm:inline font-label-md text-label-md text-on-surface font-bold">
                  {user.name}
                </span>
              </Link>
            )
          ) : (
            <Link
              href="/login"
              aria-label="تسجيل الدخول"
              className="w-8 h-8 rounded-full bg-primary flex items-center justify-center cursor-pointer hover:opacity-90 transition-opacity"
            >
              <span className="material-symbols-outlined text-on-primary text-[18px]">
                person
              </span>
            </Link>
          )}
        </div>

        {/* Left side in RTL (End): Brand Title & Uploaded Logo */}
        <Link
          href={user ? "/home_user" : "/"}
          className="flex items-center gap-space-sm group"
        >
          <div className="text-right">
            <span className="font-headline-md text-headline-md text-primary font-bold tracking-tight block">
              {STORE_CONFIG.brandNameAr}
            </span>
            <span className="font-label-sm text-label-sm text-on-surface-variant block">
              {STORE_CONFIG.brandNameEn}
            </span>
          </div>
          <div className="relative w-11 h-11 flex items-center justify-center group-hover:scale-105 transition-transform">
            <Image
              src="/images/logo.png"
              alt={STORE_CONFIG.brandNameAr}
              width={44}
              height={44}
              priority
              className="w-full h-full object-contain drop-shadow-[0_0_15px_rgba(255,196,0,0.35)]"
            />
          </div>
        </Link>
      </div>
    </header>
  );
}
