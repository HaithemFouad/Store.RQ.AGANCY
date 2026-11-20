"use client";

import React from "react";

export type AdminSkeletonVariant = "dashboard" | "table" | "cards" | "detail";

export function AdminPageSkeleton({
  variant = "table",
}: {
  variant?: AdminSkeletonVariant;
}) {
  return (
    <div
      className="space-y-6 animate-pulse"
      aria-busy="true"
      aria-label="جاري تحميل البيانات"
    >
      {/* Header skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-surface-container/60 border border-surface-container-highest/30 p-5">
        <div className="space-y-2.5">
          <div className="h-6 w-48 rounded-lg bg-surface-container-highest/50" />
          <div className="h-4 w-72 max-w-full rounded-lg bg-surface-container-highest/35" />
        </div>
        <div className="flex items-center gap-2.5">
          <div className="h-10 w-32 rounded-xl bg-surface-container-highest/45" />
          <div className="h-10 w-28 rounded-xl bg-primary-container/20" />
        </div>
      </div>

      {/* KPI Cards skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-2xl bg-surface-container-low border border-surface-container-highest/35 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-24 rounded bg-surface-container-highest/40" />
              <div className="w-9 h-9 rounded-xl bg-surface-container-highest/40" />
            </div>
            <div className="h-7 w-28 rounded-lg bg-surface-container-highest/55" />
            <div className="h-3 w-20 rounded bg-surface-container-highest/30" />
          </div>
        ))}
      </div>

      {variant === "dashboard" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 h-72 rounded-2xl bg-surface-container-low border border-surface-container-highest/35 p-5 space-y-4">
            <div className="h-5 w-40 rounded bg-surface-container-highest/45" />
            <div className="h-52 w-full rounded-xl bg-surface-container-highest/25" />
          </div>
          <div className="lg:col-span-4 h-72 rounded-2xl bg-surface-container-low border border-surface-container-highest/35 p-5 space-y-4">
            <div className="h-5 w-32 rounded bg-surface-container-highest/45" />
            <div className="space-y-3 pt-2">
              {[0, 1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="h-10 w-full rounded-xl bg-surface-container-highest/30"
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {variant === "cards" && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="rounded-2xl bg-surface-container-low border border-surface-container-highest/35 p-5 space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-surface-container-highest/45" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-36 rounded bg-surface-container-highest/50" />
                  <div className="h-3 w-24 rounded bg-surface-container-highest/35" />
                </div>
              </div>
              <div className="h-16 w-full rounded-xl bg-surface-container-highest/25" />
              <div className="flex justify-between pt-1">
                <div className="h-8 w-24 rounded-lg bg-surface-container-highest/35" />
                <div className="h-8 w-20 rounded-lg bg-surface-container-highest/35" />
              </div>
            </div>
          ))}
        </div>
      )}

      {variant === "detail" && (
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-5">
          <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/35 p-5 space-y-4">
            <div className="h-5 w-44 rounded bg-surface-container-highest/45" />
            <div className="h-40 w-full rounded-xl bg-surface-container-highest/25" />
            <div className="h-32 w-full rounded-xl bg-surface-container-highest/25" />
          </div>
          <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/35 p-5 space-y-4">
            <div className="h-5 w-36 rounded bg-surface-container-highest/45" />
            <div className="space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-12 w-full rounded-xl bg-surface-container-highest/30"
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {variant === "table" && (
        <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/35 p-4 space-y-4">
          {/* Filter bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="h-10 w-64 max-w-full rounded-xl bg-surface-container-highest/40" />
            <div className="flex items-center gap-2">
              <div className="h-9 w-24 rounded-xl bg-surface-container-highest/35" />
              <div className="h-9 w-24 rounded-xl bg-surface-container-highest/35" />
            </div>
          </div>
          {/* Table rows */}
          <div className="space-y-2.5 pt-2">
            {[0, 1, 2, 3, 4, 5].map((row) => (
              <div
                key={row}
                className="h-14 w-full rounded-xl bg-surface-container-highest/25"
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminEmptyState({
  icon = "inbox",
  title = "لا توجد بيانات لعرضها",
  description = "لم يتم العثور على أي عناصر أو نتائج مطابقة حالياً.",
  actionLabel,
  onAction,
}: {
  icon?: string;
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-surface-container-highest/60 bg-surface-container-low/70 p-10 flex flex-col items-center justify-center text-center gap-3">
      <div className="w-14 h-14 rounded-2xl bg-surface-container-high border border-surface-container-highest/60 flex items-center justify-center text-primary-container">
        <span className="material-symbols-outlined text-[30px]">{icon}</span>
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="text-base font-bold text-on-surface">{title}</h3>
        <p className="text-xs text-secondary leading-relaxed">{description}</p>
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container text-on-primary-container text-xs font-bold hover:brightness-105 transition-all cursor-pointer"
        >
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
}
