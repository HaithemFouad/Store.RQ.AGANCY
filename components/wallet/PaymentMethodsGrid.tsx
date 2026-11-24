"use client";

import { useMemo, useState } from "react";
import { SafeTextInput } from "@/components/ui/SafeTextInput";
import { PaymentMethodCard } from "@/components/wallet/PaymentMethodCard";
import type {
  CustomerPaymentMethod,
  PaymentCategorySlug,
} from "@/lib/types/payment-deposit";

type FilterCategory = "all" | PaymentCategorySlug;

interface PaymentMethodsGridProps {
  methods: CustomerPaymentMethod[];
}

export function PaymentMethodsGrid({ methods }: PaymentMethodsGridProps) {
  const [activeCategory, setActiveCategory] = useState<FilterCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredMethods = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return methods.filter((m) => {
      if (activeCategory !== "all" && m.category !== activeCategory) {
        return false;
      }
      if (q) {
        const hay = `${m.name} ${m.subtitle} ${m.description} ${m.financialSettings.paymentCurrency} ${m.slug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [methods, activeCategory, searchQuery]);

  return (
    <section className="space-y-5">
      {/* Header & Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-6 rounded-full bg-primary-container inline-block" />
            <h2 className="font-headline-lg text-lg md:text-xl font-bold text-on-surface">
              الخطوة 1: اختر وسيلة الدفع المناسبة
            </h2>
          </div>
          <p className="text-xs text-on-surface-variant mt-1 mr-3.5">
            اضغط على أي وسيلة دفع للانتقال إلى صفحة تعليمات التحويل ونموذج شحن
            الرصيد الخاص بها.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {/* Quick Search */}
          <div className="relative min-w-[220px]">
            <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
              search
            </span>
            <SafeTextInput
              type="text"
              value={searchQuery}
              onValueChange={setSearchQuery}
              maxLength={60}
              placeholder="ابحث عن وسيلة دفع (فودافون، انستاباي، USDT...)"
              className="w-full bg-surface-container border border-secondary-container/40 focus:border-primary-container rounded-xl py-2 pr-9 pl-3 text-xs text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none"
            />
          </div>

          {/* Category Filter Tabs */}
          <div className="flex items-center gap-1.5 bg-surface-container p-1.5 rounded-xl border border-secondary-container/30 overflow-x-auto">
            {(
              [
                { id: "all", label: `الكل (${methods.length})` },
                { id: "local", label: "بنوك ومحافظ محلية" },
                { id: "intl", label: "تحويلات دولية" },
                { id: "crypto", label: "العملات الرقمية (Crypto)" },
                { id: "cards", label: "بطاقات إلكترونية" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  activeCategory === tab.id
                    ? "bg-primary-container text-surface-container-lowest shadow"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Responsive Payment Method Cards Grid */}
      {filteredMethods.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredMethods.map((method) => (
            <PaymentMethodCard key={method.id} method={method} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-surface-container/80 border border-dashed border-secondary-container/40 p-10 text-center space-y-2">
          <span className="material-symbols-outlined text-[36px] text-on-surface-variant">
            search_off
          </span>
          <h3 className="font-headline-md text-sm font-bold text-on-surface">
            لا توجد وسائل دفع مطابقة للبحث
          </h3>
          <p className="text-xs text-on-surface-variant">
            جرّب اختيار تصنيف آخر أو مسح كلمة البحث.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveCategory("all");
              setSearchQuery("");
            }}
            className="mt-2 px-4 py-2 rounded-xl bg-primary-container text-surface-container-lowest text-xs font-bold cursor-pointer"
          >
            عرض جميع وسائل الدفع
          </button>
        </div>
      )}
    </section>
  );
}
