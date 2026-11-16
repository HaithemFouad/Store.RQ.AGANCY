"use client";

import { CategoryCard } from "@/components/home/CategoryCard";
import type { StoreCategory } from "@/types/store";

interface CategoriesSectionProps {
  categories: StoreCategory[];
  totalCount: number;
  searchQuery: string;
  selectedCategoryTitle: string | null;
  onSelectCategory: (category: StoreCategory) => void;
  onClearSearch: () => void;
  onDismissNotice: () => void;
}

export function CategoriesSection({
  categories,
  totalCount,
  searchQuery,
  selectedCategoryTitle,
  onSelectCategory,
  onClearSearch,
  onDismissNotice,
}: CategoriesSectionProps) {
  return (
    <section
      className="w-full flex flex-col gap-space-lg scroll-mt-20"
      id="categories-matrix"
    >
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-space-xs">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-sm bg-primary-container rotate-45" />
            <span className="font-label-lg text-label-lg text-primary-container uppercase tracking-wider">
              الأقسام المميزة
            </span>
          </div>
          <h2 className="font-headline-lg text-headline-lg-mobile sm:text-headline-lg text-on-surface font-bold">
            اختر القسم المطلوب
          </h2>
          <p className="font-body-md text-body-md text-on-surface-variant">
            تصفح مكتبتنا الشاملة من خدمات الشحن المباشر والمفاتيح الرقمية
          </p>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-on-surface-variant font-label-md text-label-md bg-surface-container px-3 py-1.5 rounded-lg">
          <span className="material-symbols-outlined text-[18px] text-tertiary">
            grid_view
          </span>
          <span>
            {searchQuery
              ? `${categories.length} من ${totalCount} أقسام مطابقة`
              : `${totalCount} أقسام رئيسية معتمدة`}
          </span>
        </div>
      </div>

      {/* Lightweight Frontend Feedback Notice when a category card is clicked */}
      {selectedCategoryTitle && (
        <div
          role="status"
          className="w-full rounded-xl bg-surface-container-high px-space-md py-space-sm flex items-center justify-between gap-space-sm border border-primary-container/30 shadow-md"
        >
          <div className="flex items-center gap-space-sm">
            <span className="material-symbols-outlined text-primary-container text-[20px]">
              info
            </span>
            <span className="font-body-md text-body-md text-on-surface">
              تم اختيار قسم{" "}
              <strong className="text-primary-container">
                {selectedCategoryTitle}
              </strong>{" "}
              — سيتم ربط صفحة القسم التفصيلية في المرحلة القادمة.
            </span>
          </div>
          <button
            type="button"
            onClick={onDismissNotice}
            aria-label="إغلاق الإشعار"
            className="text-on-surface-variant hover:text-on-surface flex items-center justify-center p-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {/* Matrix Grid: 4 cols on desktop, 3 on tablet, 2 on mobile */}
      {categories.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-gutter sm:gap-gutter-desktop w-full">
          {categories.map((category) => (
            <CategoryCard
              key={category.id}
              category={category}
              onSelectCategory={onSelectCategory}
            />
          ))}
        </div>
      ) : (
        <div className="w-full rounded-2xl bg-surface-container p-space-xl flex flex-col items-center justify-center text-center gap-space-sm">
          <span className="material-symbols-outlined text-[36px] text-on-surface-variant">
            search_off
          </span>
          <p className="font-title-md text-title-md text-on-surface">
            لا توجد أقسام مطابقة لبحثك &quot;{searchQuery}&quot;
          </p>
          <p className="font-body-md text-body-md text-on-surface-variant">
            جرب البحث بكلمات أخرى مثل: شحن التطبيقات، الألعاب، بطاقات رقمية، VIP
          </p>
          <button
            type="button"
            onClick={onClearSearch}
            className="mt-space-xs px-space-md py-2 rounded-xl bg-primary-container text-on-primary-container font-label-lg text-label-lg font-bold hover:bg-primary-fixed transition-colors cursor-pointer"
          >
            عرض جميع الأقسام
          </button>
        </div>
      )}
    </section>
  );
}
