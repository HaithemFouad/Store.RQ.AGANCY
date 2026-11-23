"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SafeImage } from "@/components/store/SafeImage";
import {
  resolveStoreAssetUrl,
  type PublicStoreBanner,
} from "@/lib/api/storefront";
import { useStorefrontBanners } from "@/lib/hooks/useStorefrontCatalog";

const FALLBACK_BANNER: PublicStoreBanner = {
  id: "fallback-hero",
  imageDesktopUrl: "/images/hero-banner.jpg",
  altText: "عروض وباقات ركن روقان ستور الرقمية",
  order: 0,
};

const AUTOPLAY_INTERVAL_MS = 5000;
const SWIPE_THRESHOLD_PX = 40;

export function HeroSection(_props: { showRegisterCta?: boolean }) {
  const { data: banners, isLoading, isError } = useStorefrontBanners();

  const slides: PublicStoreBanner[] =
    !isError && Array.isArray(banners) && banners.length > 0
      ? banners
      : [FALLBACK_BANNER];

  const hasMultiple = slides.length > 1;
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  const safeIndex = activeIndex < slides.length ? activeIndex : 0;

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mediaQuery.matches);

    const handler = (e: MediaQueryListEvent) =>
      setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, []);

  const goNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  useEffect(() => {
    if (!hasMultiple || isPaused || prefersReducedMotion) return;
    const timer = setInterval(goNext, AUTOPLAY_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [hasMultiple, isPaused, prefersReducedMotion, goNext]);

  if (isLoading) {
    return (
      <section
        aria-label="جاري تحميل البانر"
        className="relative w-full h-[220px] sm:h-[300px] md:h-[360px] lg:h-[390px] rounded-2xl overflow-hidden shadow-2xl bg-surface-container-high animate-pulse"
      />
    );
  }

  return (
    <section
      aria-roledescription={hasMultiple ? "carousel" : undefined}
      aria-label="بانرات العروض الرئيسية"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      onTouchStart={(e) => {
        touchStartXRef.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (!hasMultiple || touchStartXRef.current === null) return;
        const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
        const deltaX = endX - touchStartXRef.current;
        touchStartXRef.current = null;
        if (Math.abs(deltaX) < SWIPE_THRESHOLD_PX) return;
        // RTL swipe: swiping right (deltaX > 0) advances to next slide in RTL
        if (deltaX > 0) {
          goNext();
        } else {
          goPrev();
        }
      }}
      className="relative w-full h-[220px] sm:h-[300px] md:h-[360px] lg:h-[390px] rounded-2xl overflow-hidden shadow-2xl bg-surface-container-high select-none"
    >
      {slides.map((slide, index) => {
        const isCurrent = index === safeIndex;
        const desktopSrc =
          resolveStoreAssetUrl(slide.imageDesktopUrl) ||
          "/images/hero-banner.jpg";
        const mobileSrc = resolveStoreAssetUrl(slide.imageMobileUrl);
        const alt = slide.altText || "بانر ركن روقان ستور";
        const hasLink = Boolean(slide.linkUrl && slide.linkUrl.trim());

        const imagesMarkup = mobileSrc ? (
          <>
            <div className="block md:hidden w-full h-full">
              <SafeImage
                src={mobileSrc}
                alt={alt}
                width={800}
                height={450}
                priority={index === 0}
                fallbackIcon="image"
                className="w-full h-full object-cover object-center"
              />
            </div>
            <div className="hidden md:block w-full h-full">
              <SafeImage
                src={desktopSrc}
                alt={alt}
                width={1920}
                height={600}
                priority={index === 0}
                fallbackIcon="image"
                className="w-full h-full object-cover object-center"
              />
            </div>
          </>
        ) : (
          <SafeImage
            src={desktopSrc}
            alt={alt}
            width={1920}
            height={600}
            priority={index === 0}
            fallbackIcon="image"
            className="w-full h-full object-cover object-center"
          />
        );

        const slideClassName = `absolute inset-0 w-full h-full ${
          prefersReducedMotion
            ? ""
            : "transition-opacity duration-500 ease-in-out"
        } ${
          isCurrent
            ? "opacity-100 z-10"
            : "opacity-0 z-0 pointer-events-none"
        }`;

        if (hasLink) {
          return (
            <a
              key={slide.id}
              href={slide.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              tabIndex={isCurrent ? 0 : -1}
              aria-hidden={!isCurrent}
              aria-label={alt}
              className={`${slideClassName} block cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-primary-container`}
            >
              {imagesMarkup}
            </a>
          );
        }

        return (
          <div
            key={slide.id}
            aria-hidden={!isCurrent}
            className={slideClassName}
          >
            {imagesMarkup}
          </div>
        );
      })}

      {/* Desktop Previous / Next Arrows (RTL-aware, only when > 1 slide) */}
      {hasMultiple && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="البانر السابق"
            className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-surface-container-lowest/75 hover:bg-surface-container-lowest text-on-surface border border-surface-container-highest/60 items-center justify-center shadow-lg backdrop-blur-sm transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
          >
            <span className="material-symbols-outlined text-[22px]">
              chevron_right
            </span>
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="البانر التالي"
            className="hidden md:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-surface-container-lowest/75 hover:bg-surface-container-lowest text-on-surface border border-surface-container-highest/60 items-center justify-center shadow-lg backdrop-blur-sm transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
          >
            <span className="material-symbols-outlined text-[22px]">
              chevron_left
            </span>
          </button>

          {/* Dots Indicator */}
          <div
            role="tablist"
            aria-label="شرائح البانر"
            className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-container-lowest/70 backdrop-blur-md border border-surface-container-highest/50"
          >
            {slides.map((slide, idx) => {
              const isSelected = idx === safeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={`انتقل إلى البانر ${idx + 1}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-container ${
                    isSelected
                      ? "w-6 bg-primary-container"
                      : "w-2 bg-on-surface/50 hover:bg-on-surface/80"
                  }`}
                />
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
