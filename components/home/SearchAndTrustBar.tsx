"use client";

import { TRUST_BADGES } from "@/data/home-data";
import { useSafeInput } from "@/hooks/useSafeInput";

interface SearchAndTrustBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
}

export function SearchAndTrustBar({
  searchQuery,
  onSearchChange,
}: SearchAndTrustBarProps) {
  const { hint, inputProps } = useSafeInput({
    value: searchQuery,
    onChange: onSearchChange,
    maxLength: 60,
  });

  return (
    <div className="w-full flex flex-col md:flex-row items-center justify-between gap-space-md">
      {/* Search Bar */}
      <div className="relative w-full md:max-w-md">
        <span className="material-symbols-outlined absolute right-3.5 top-5 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]">
          search
        </span>
        <input
          type="text"
          {...inputProps}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              onSearchChange("");
            }
          }}
          placeholder="ابحث عن لعبة، بطاقة، أو خدمة شحن..."
          aria-label="ابحث عن لعبة، بطاقة، أو خدمة شحن"
          className="w-full pl-space-md pr-11 py-2.5 rounded-xl bg-surface-container text-on-surface placeholder:text-on-surface-variant/70 font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary-container/60 shadow-[0_4px_16px_rgba(0,0,0,0.2)] transition-all"
        />
        {hint && (
          <p className="mt-1 text-[11px] font-bold text-amber-400">{hint}</p>
        )}
        <div className="absolute left-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="مسح البحث"
              className="px-1.5 py-0.5 text-[10px] font-label-sm rounded bg-surface-bright text-on-surface hover:bg-surface-container-highest transition-colors cursor-pointer"
            >
              مسح
            </button>
          ) : (
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-label-sm rounded bg-surface-bright text-on-surface-variant">
              ESC
            </kbd>
          )}
        </div>
      </div>

      {/* Trust Badges */}
      <div className="flex items-center gap-space-md w-full md:w-auto overflow-x-auto pb-1 md:pb-0 scrollbar-none">
        {TRUST_BADGES.map((badge) => (
          <div
            key={badge.id}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-container-high/60 shrink-0"
          >
            <span
              className={`material-symbols-outlined ${badge.iconColorClass} text-[20px]`}
            >
              {badge.icon}
            </span>
            <span className="font-label-md text-label-md text-on-surface">
              {badge.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
