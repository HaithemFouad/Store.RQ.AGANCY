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

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelectCategory(category)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelectCategory(category);
        }
      }}
      className="group flex flex-col rounded-2xl bg-surface-container-high/80 hover:bg-surface-container-high overflow-hidden shadow-[0_8px_24px_-4px_rgba(10,6,25,0.6)] hover:shadow-[0_12px_32px_rgba(255,196,0,0.18)] transition-all duration-300 transform hover:-translate-y-1.5 cursor-pointer relative text-right focus:outline-none focus:ring-2 focus:ring-primary-container"
    >
      <div className="relative w-full aspect-square overflow-hidden bg-surface-container-lowest">
        <Image
          src={category.imageUrl}
          alt={category.title}
          fill
          sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 280px"
          className="object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-surface-container-high via-transparent to-transparent opacity-80" />
        <span
          className={`absolute top-3 right-3 px-2 py-0.5 rounded-md bg-surface-container-highest/80 backdrop-blur-md ${badgeTextClass} font-label-sm text-label-sm font-bold flex items-center gap-1`}
        >
          <span className="material-symbols-outlined text-[12px]">
            {category.badgeIcon}
          </span>
          <span>{category.badgeText}</span>
        </span>
      </div>

      <div className="p-space-md flex flex-col items-center justify-center text-center">
        <h3 className="font-headline-md text-headline-md text-on-surface group-hover:text-primary-container transition-colors">
          {category.title}
        </h3>
        <p className="font-body-md text-body-md text-on-surface-variant mt-1 line-clamp-1">
          {category.description}
        </p>
      </div>
    </div>
  );
}
