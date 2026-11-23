"use client";

import Link from "next/link";
import { CategoryCard } from "@/components/home/CategoryCard";
import type { StoreCategory } from "@/types/store";

interface CategoriesSectionProps {
  categories: StoreCategory[];
  totalCount: number;
  loading?: boolean;
  loadError?: string | null;
  searchQuery: string;
  selectedCategoryTitle: string | null;
  onSelectCategory: (category: StoreCategory) => void;
  onClearSearch: () => void;
  onDismissNotice: () => void;
  onRetry?: () => void;
}

export function CategoriesSection({
  categories,
  totalCount,
  loading = false,
  loadError = null,
  searchQuery,
  selectedCategoryTitle,
  onSelectCategory,
  onClearSearch,
  onDismissNotice,
  onRetry,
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

        {!loading && totalCount > 0 && (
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
        )}
      </div>

      {/* Unavailable Section Popup Modal */}
      {selectedCategoryTitle && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="القسم غير متاح حالياً"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) onDismissNotice();
          }}
        >
          <div className="w-full max-w-sm rounded-3xl bg-surface-container border border-secondary-container/40 p-6 text-center shadow-2xl space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-error-container/25 border border-error/30 text-error flex items-center justify-center">
              <span className="material-symbols-outlined text-[32px]">
                block
              </span>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-headline-md text-lg font-extrabold text-on-surface">
                القسم غير متاح حالياً
              </h3>
              <p className="text-xs md:text-sm text-on-surface-variant leading-relaxed">
                عفواً، قسم{" "}
                <strong className="text-primary-container">
                  {selectedCategoryTitle}
                </strong>{" "}
                غير متاح حالياً. يرجى المحاولة في وقت لاحق.
              </p>
            </div>
            <button
              type="button"
              onClick={onDismissNotice}
              className="w-full py-2.5 rounded-xl bg-primary-container text-on-primary-container font-headline-md text-sm font-bold hover:brightness-110 transition-all cursor-pointer"
            >
              حسناً
            </button>
          </div>
        </div>
      )}

      {/* Matrix Grid / Loading / Empty States */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-gutter sm:gap-gutter-desktop w-full">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="rounded-2xl bg-surface-container-low border border-surface-container-highest/40 overflow-hidden animate-pulse"
            >
              <div className="aspect-square w-full bg-surface-container-high/70" />
              <div className="p-space-md space-y-2">
                <div className="h-5 w-2/3 mx-auto rounded bg-surface-container-highest/50" />
                <div className="h-4 w-4/5 mx-auto rounded bg-surface-container-highest/30" />
              </div>
            </div>
          ))}
        </div>
      ) : totalCount === 0 ? (
        <div className="w-full rounded-3xl bg-surface-container-low border border-dashed border-primary-container/30 p-space-xl flex flex-col items-center justify-center text-center gap-space-md shadow-xl">
          <div className="w-16 h-16 rounded-2xl bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container">
            <span className="material-symbols-outlined text-[34px]">
              {loadError ? "cloud_off" : "inventory_2"}
            </span>
          </div>
          <div className="space-y-2 max-w-lg">
            <h3 className="font-headline-md text-title-lg text-on-surface font-bold">
              لا يتواجد منتجات في الفترة الحالية
            </h3>
            <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
              {loadError
                ? loadError
                : "لا يتواجد منتجات في الفترة الحالية، الرجاء العودة في وقت لاحق أو حاول تسجيل الدخول إلى حسابك."}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-label-lg text-label-lg font-bold hover:bg-primary-fixed transition-colors shadow-[0_0_18px_rgba(255,196,0,0.22)]"
            >
              <span className="material-symbols-outlined text-[18px]">
                login
              </span>
              <span>تسجيل الدخول إلى حسابك</span>
            </Link>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-surface-container-high border border-surface-container-highest text-on-surface font-label-lg text-label-lg font-bold hover:border-primary-container/40 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  refresh
                </span>
                <span>تحديث</span>
              </button>
            )}
          </div>
        </div>
      ) : categories.length > 0 ? (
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
            جرب البحث بكلمات أخرى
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
