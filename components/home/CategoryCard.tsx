"use client";

import Link from "next/link";
import { SafeImage } from "@/components/store/SafeImage";
import { resolveMaterialIconName } from "@/lib/api/storefront";
import type { CategoryBadgeTone, StoreCategory } from "@/types/store";

interface CategoryCardProps {
  category: StoreCategory;
  onSelectCategory: (category: StoreCategory) => void;
}

function getCategoryHref(category: StoreCategory): string {
  const slugOrId = category.slug?.trim() || category.id;
  return `/store/${slugOrId}`;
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
  const safeIcon = resolveMaterialIconName(category.badgeIcon, "category");
  const cardClassName = `group flex flex-col rounded-2xl overflow-hidden shadow-[0_8px_24px_-4px_rgba(10,6,25,0.6)] transition-all duration-300 relative text-right focus:outline-none focus:ring-2 focus:ring-primary-container ${
    isAvailable
      ? "bg-surface-container-high/80 hover:bg-surface-container-high hover:shadow-[0_12px_32px_rgba(255,196,0,0.18)] transform hover:-translate-y-1.5 cursor-pointer"
      : "bg-surface-container-low/75 opacity-80 grayscale-[25%] hover:opacity-95 cursor-pointer border border-surface-container-highest/40"
  }`;

  const innerContent = (
    <>
      <div className="relative w-full aspect-square overflow-hidden bg-surface-container-lowest">
        {category.imageUrl ? (
          <SafeImage
            src={category.imageUrl}
            alt={category.title}
            width={280}
            height={280}
            fallbackIcon={safeIcon}
            className={`w-full h-full object-cover transition-transform duration-500 ${
              isAvailable ? "group-hover:scale-105" : ""
            }`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-surface-container-high via-surface-container to-surface-container-lowest">
            <div className="w-20 h-20 rounded-3xl bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container shadow-[0_0_24px_rgba(255,196,0,0.18)] transition-transform duration-300 group-hover:scale-110">
              <span className="material-symbols-outlined text-[42px]">
                {safeIcon}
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
              {safeIcon}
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
    </>
  );

  if (isAvailable) {
    return (
      <Link href={getCategoryHref(category)} className={cardClassName}>
        {innerContent}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onSelectCategory(category)}
      className={cardClassName}
    >
      {innerContent}
    </button>
  );
}
