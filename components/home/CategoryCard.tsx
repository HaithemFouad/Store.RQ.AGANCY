"use client";

import Image from "next/image";
import type { CategoryBadgeTone, StoreCategory } from "@/types/store";

interface CategoryCardProps {
  category: StoreCategory;
  onSelectCategory: (category: StoreCategory) => void;
}

const BADGE_TONE_CLASSES: Record<CategoryBadgeTone, string> = {
  tertiary: "text-tertiary",
  primary: "text-primary",
  secondary: "text-secondary",
  gold: "text-primary-container",
};

export function CategoryCard({
  category,
  onSelectCategory,
}: CategoryCardProps) {
  const badgeTextClass = BADGE_TONE_CLASSES[category.badgeTone];
  const isAvailable = category.isAvailable !== false;

  return (
    <div
      role="button"
      tabIndex={isAvailable ? 0 : -1}
      aria-disabled={!isAvailable}
      onClick={() => onSelectCategory(category)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelectCategory(category);
        }
      }}
      className={`group flex flex-col rounded-2xl overflow-hidden shadow-[0_8px_24px_-4px_rgba(10,6,25,0.6)] transition-all duration-300 relative text-right focus:outline-none focus:ring-2 focus:ring-primary-container ${
        isAvailable
          ? "bg-surface-container-high/80 hover:bg-surface-container-high hover:shadow-[0_12px_32px_rgba(255,196,0,0.18)] transform hover:-translate-y-1.5 cursor-pointer"
          : "bg-surface-container-low/70 opacity-70 grayscale-[35%] cursor-not-allowed border border-surface-container-highest/40"
      }`}
    >
      <div className="relative w-full aspect-square overflow-hidden bg-surface-container-lowest">
        {category.imageUrl ? (
          <Image
            src={category.imageUrl}
            alt={category.title}
            fill
            sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 280px"
            className={`object-cover transition-transform duration-500 ${
              isAvailable ? "group-hover:scale-105" : ""
            }`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-surface-container-high via-surface-container to-surface-container-lowest">
            <div className="w-20 h-20 rounded-3xl bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container shadow-[0_0_24px_rgba(255,196,0,0.18)] transition-transform duration-300 group-hover:scale-110">
              <span className="material-symbols-outlined text-[42px]">
                {category.badgeIcon || "category"}
              </span>
            </div>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-surface-container-high via-transparent to-transparent opacity-80" />
        {isAvailable ? (
          <span
            className={`absolute top-3 right-3 px-2 py-0.5 rounded-md bg-surface-container-highest/80 backdrop-blur-md ${badgeTextClass} font-label-sm text-label-sm font-bold flex items-center gap-1`}
          >
            <span className="material-symbols-outlined text-[12px]">
              {category.badgeIcon}
            </span>
            <span>{category.badgeText}</span>
          </span>
        ) : (
          <span className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-error-container/90 backdrop-blur-md text-on-error-container font-label-sm text-label-sm font-bold flex items-center gap-1 shadow-md">
            <span className="material-symbols-outlined text-[13px]">block</span>
            <span>غير متاح</span>
          </span>
        )}
      </div>

      <div className="p-space-md flex flex-col items-center justify-center text-center">
        <h3
          className={`font-headline-md text-headline-md transition-colors ${
            isAvailable
              ? "text-on-surface group-hover:text-primary-container"
              : "text-on-surface-variant"
          }`}
        >
          {category.title}
        </h3>
        <p className="font-body-md text-body-md text-on-surface-variant mt-1 line-clamp-1">
          {isAvailable ? category.description : "هذا القسم غير متاح حالياً"}
        </p>
      </div>
    </div>
  );
}
