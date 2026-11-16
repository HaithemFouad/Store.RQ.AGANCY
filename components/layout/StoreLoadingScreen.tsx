"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { STORE_CONFIG } from "@/lib/config";

interface StoreLoadingScreenProps {
  /**
   * When true, renders the loading UI statically (used by Next.js `app/loading.tsx` Suspense fallback).
   */
  isStaticFallback?: boolean;
}

export function StoreLoadingScreen({
  isStaticFallback = false,
}: StoreLoadingScreenProps) {
  const pathname = usePathname();
  const [isVisible, setIsVisible] = useState(true);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleHideTimers = useCallback((durationMs: number) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);

    fadeTimerRef.current = setTimeout(() => {
      setIsFadingOut(true);
    }, Math.max(durationMs - 250, 300));

    timerRef.current = setTimeout(() => {
      setIsVisible(false);
      setIsFadingOut(false);
    }, durationMs);
  }, []);

  // Derive state during render when pathname changes (except for category routes)
  if (!isStaticFallback && pathname !== prevPathname) {
    setPrevPathname(pathname);
    const isCategoryRoute =
      pathname?.startsWith("/categories") ||
      pathname?.startsWith("/category") ||
      pathname?.startsWith("/app-recharge") ||
      pathname?.startsWith("/games") ||
      pathname?.startsWith("/digital-cards") ||
      pathname?.startsWith("/telecom-data");
    if (!isCategoryRoute) {
      setIsFadingOut(false);
      setIsVisible(true);
    }
  }

  // Schedule auto-hide timer whenever `isVisible` becomes true (initial mount or route change)
  useEffect(() => {
    if (isStaticFallback || !isVisible) return;

    scheduleHideTimers(900);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
    };
  }, [isVisible, pathname, isStaticFallback, scheduleHideTimers]);

  // Listen for custom non-category navigation events (Sidebar, Header, Footer links)
  useEffect(() => {
    if (isStaticFallback) return;

    const handleCustomNavigate = (event: Event) => {
      const customEvent = event as CustomEvent<{ target?: string }>;
      const target = customEvent.detail?.target ?? "";
      // Do not show for category navigation
      if (target.startsWith("category:")) return;

      setIsFadingOut(false);
      setIsVisible(true);
      scheduleHideTimers(750);
    };

    window.addEventListener("rokn:navigate", handleCustomNavigate);
    return () => {
      window.removeEventListener("rokn:navigate", handleCustomNavigate);
    };
  }, [isStaticFallback, scheduleHideTimers]);

  if (!isStaticFallback && !isVisible) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`جاري تحميل ${STORE_CONFIG.brandNameAr}`}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-surface select-none transition-opacity duration-300 ${
        isFadingOut ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Ambient Neon Glow Backdrops */}
      <div className="absolute w-80 h-80 rounded-full bg-primary-container/15 blur-3xl pointer-events-none" />
      <div className="absolute w-96 h-96 rounded-full bg-secondary-container/25 blur-3xl pointer-events-none" />

      {/* Central Brand Emblem & Animated Rings */}
      <div className="relative z-10 flex flex-col items-center gap-space-lg px-space-md text-center">
        <div className="relative flex items-center justify-center w-36 h-36">
          {/* Outer Spinning Gold Ring */}
          <div className="absolute inset-0 rounded-full border-2 border-primary-container/20 border-t-primary-container animate-spin" />
          {/* Inner Reverse Spinning Neon Mint Ring */}
          <div
            className="absolute inset-2.5 rounded-full border border-tertiary-container/25 border-b-tertiary-container animate-spin"
            style={{ animationDirection: "reverse", animationDuration: "2.2s" }}
          />
          {/* Logo without box background */}
          <div className="relative w-24 h-24 flex items-center justify-center">
            <Image
              src="/images/logo.png"
              alt={STORE_CONFIG.brandNameAr}
              width={96}
              height={96}
              priority
              className="w-full h-full object-contain drop-shadow-[0_0_25px_rgba(255,196,0,0.35)] animate-pulse"
            />
          </div>
        </div>

        {/* Store Name & Subtitle */}
        <div className="flex flex-col items-center gap-1">
          <h2 className="font-headline-lg text-headline-lg-mobile sm:text-headline-lg text-primary font-extrabold tracking-tight drop-shadow-[0_2px_12px_rgba(255,196,0,0.3)]">
            {STORE_CONFIG.brandNameAr}
          </h2>
          <span className="font-label-lg text-label-lg text-primary-container tracking-widest uppercase">
            {STORE_CONFIG.brandNameEn}
          </span>
        </div>

        {/* Loading Progress Indicator */}
        <div className="flex flex-col items-center gap-space-xs mt-space-xs">
          <div className="w-48 h-1.5 rounded-full bg-surface-container-high overflow-hidden shadow-inner">
            <div className="h-full w-1/2 rounded-full bg-gradient-to-l from-primary-container via-primary to-tertiary-container animate-pulse" />
          </div>
          <span className="font-label-md text-label-md text-on-surface-variant flex items-center gap-1.5 mt-1">
            <span className="w-2 h-2 rounded-full bg-tertiary-container animate-ping" />
            <span>جاري تجهيز المتجر الرقمي...</span>
          </span>
        </div>
      </div>
    </div>
  );
}
