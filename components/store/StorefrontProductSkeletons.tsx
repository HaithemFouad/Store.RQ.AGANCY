"use client";

import type { RefObject } from "react";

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
