"use client";

import type { RefObject } from "react";

export function AppRechargeGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-space-md lg:gap-gutter-desktop">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl p-space-md bg-surface-container-low border border-secondary-container/20 shadow-xl flex flex-col justify-between animate-pulse"
        >
          <div className="flex flex-col items-center text-center mt-2">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-surface-container-high mb-space-sm" />
            <div className="h-5 w-28 rounded-lg bg-surface-container-high mb-2" />
            <div className="h-3.5 w-20 rounded bg-surface-container-highest" />
          </div>
          <div className="mt-space-md pt-space-sm flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="h-3 w-16 rounded bg-surface-container-highest" />
              <div className="h-3 w-16 rounded bg-surface-container-highest" />
            </div>
            <div className="h-10 w-full rounded-xl bg-surface-container-high" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function GamesGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-space-md lg:gap-gutter-desktop">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-surface-container rounded-2xl overflow-hidden flex flex-col justify-between shadow-xl border border-secondary-container/20 animate-pulse"
        >
          <div>
            <div className="w-full h-44 bg-surface-container-high" />
            <div className="p-space-md space-y-2">
              <div className="h-5 w-32 rounded-lg bg-surface-container-high" />
              <div className="h-3.5 w-24 rounded bg-surface-container-highest" />
            </div>
          </div>
          <div className="px-space-md pb-space-md pt-space-xs flex flex-col gap-2">
            <div className="h-4 w-24 rounded bg-surface-container-highest" />
            <div className="h-10 w-full rounded-xl bg-surface-container-high" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DigitalCardsGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-md">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl p-space-md bg-surface-container border border-secondary-container/20 shadow-xl flex flex-col justify-between gap-4 animate-pulse"
        >
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-surface-container-high shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-28 rounded bg-surface-container-high" />
              <div className="h-3 w-20 rounded bg-surface-container-highest" />
            </div>
          </div>
          <div className="h-3 w-full rounded bg-surface-container-highest" />
          <div className="h-9 w-full rounded-xl bg-surface-container-high" />
        </div>
      ))}
    </div>
  );
}

export function LoadMoreTrigger({
  sentinelRef,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: {
  sentinelRef: RefObject<HTMLDivElement | null>;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
}) {
  if (!hasNextPage && !isFetchingNextPage) return null;

  return (
    <div ref={sentinelRef} className="flex flex-col items-center gap-3 py-6">
      <button
        type="button"
        disabled={isFetchingNextPage}
        onClick={onLoadMore}
        className="px-6 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-bright border border-secondary-container/40 text-xs md:text-sm font-headline-md font-bold text-primary-container transition-all cursor-pointer disabled:opacity-60"
      >
        {isFetchingNextPage ? "جاري تحميل المزيد..." : "تحميل المزيد"}
      </button>
    </div>
  );
}
