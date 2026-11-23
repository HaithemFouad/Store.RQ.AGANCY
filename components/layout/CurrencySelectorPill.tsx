"use client";

import { useEffect, useRef, useState } from "react";
import {
  useActiveDisplayCurrency,
  useUpdateCustomerCurrencyPreference,
} from "@/lib/hooks/useStorefrontCatalog";
import {
  STORE_BASE_CURRENCY_CODE,
  STORE_BASE_CURRENCY_SYMBOL,
} from "@/lib/utils/currency-conversion";

interface CurrencySelectorPillProps {
  isLoggedIn: boolean;
}

export function CurrencySelectorPill({
  isLoggedIn,
}: CurrencySelectorPillProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const {
    activeCurrencies,
    selectedCode,
    activeSecondaryCurrency,
  } = useActiveDisplayCurrency({ isLoggedIn });

  const updateMutation = useUpdateCustomerCurrencyPreference();

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  // Guests see only the store/base currency (EGP / ج.م) and no selector
  if (!isLoggedIn) {
    return (
      <div
        title="عملة المتجر الأساسية: الجنيه المصري (EGP)"
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container border border-outline-variant/20 text-on-surface-variant text-label-sm font-bold select-none"
      >
        <span className="material-symbols-outlined text-[16px] text-primary">
          payments
        </span>
        <span>{STORE_BASE_CURRENCY_SYMBOL}</span>
        <span className="text-[10px] opacity-75 font-mono">
          ({STORE_BASE_CURRENCY_CODE})
        </span>
      </div>
    );
  }

  const handleSelectCurrency = async (nextCode: string | null) => {
    setErrorMsg(null);
    if (nextCode === selectedCode) {
      setIsOpen(false);
      return;
    }
    try {
      await updateMutation.mutateAsync(nextCode);
      setIsOpen(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : "تعذر تحديث العملة الإضافية."
      );
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setErrorMsg(null);
          setIsOpen((prev) => !prev);
        }}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label="اختيار العملة الإضافية للعرض"
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 transition-colors cursor-pointer"
      >
        <span className="material-symbols-outlined text-[17px] text-primary">
          currency_exchange
        </span>
        <span className="text-label-sm font-bold text-on-surface">
          {STORE_BASE_CURRENCY_SYMBOL}
        </span>
        {activeSecondaryCurrency ? (
          <span className="px-1.5 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30 text-[11px] font-bold font-mono">
            +{activeSecondaryCurrency.code}
          </span>
        ) : (
          <span className="hidden sm:inline text-[11px] text-on-surface-variant">
            ({STORE_BASE_CURRENCY_CODE})
          </span>
        )}
        <span className="material-symbols-outlined text-[16px] text-on-surface-variant">
          {isOpen ? "expand_less" : "expand_more"}
        </span>
      </button>

      {isOpen && (
        <div
          dir="rtl"
          className="absolute right-0 mt-2 w-72 rounded-2xl bg-surface-container-high border border-outline-variant/30 shadow-[0_16px_40px_rgba(0,0,0,0.45)] z-50 overflow-hidden"
        >
          {/* Base Store Currency Banner */}
          <div className="px-3.5 py-3 bg-surface-container-highest/60 border-b border-outline-variant/20">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-on-surface-variant">
                عملة المتجر والمحفظة الأساسية
              </span>
              <span className="px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/25 text-[11px] font-bold">
                ثابتة للدفع
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-body-sm font-bold text-on-surface">
                الجنيه المصري ({STORE_BASE_CURRENCY_SYMBOL})
              </span>
              <span className="text-label-sm font-mono font-bold text-primary">
                {STORE_BASE_CURRENCY_CODE}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-on-surface-variant leading-relaxed">
              تتم جميع عمليات الشحن والدفع الفعلية بالجنيه المصري، وتُعرض العملة الإضافية كقيمة تقريبية.
            </p>
          </div>

          {errorMsg && (
            <div className="mx-3 mt-2.5 p-2 rounded-xl bg-error/15 border border-error/30 text-error text-[11px] font-bold flex items-start gap-1.5">
              <span className="material-symbols-outlined text-[15px] shrink-0">
                error
              </span>
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Additional Display Currency Options */}
          <div className="p-2 max-h-64 overflow-y-auto space-y-1">
            <div className="px-2 py-1 text-[11px] font-bold text-on-surface-variant">
              اختر عملة العرض الإضافية (تقريبي):
            </div>

            <button
              type="button"
              onClick={() => handleSelectCurrency(null)}
              disabled={updateMutation.isPending}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-right transition-colors cursor-pointer ${
                selectedCode === null
                  ? "bg-primary/15 border border-primary/35 text-primary font-bold"
                  : "hover:bg-surface-container-highest text-on-surface"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">
                  block
                </span>
                <div>
                  <span className="text-body-sm block">بدون عملة إضافية</span>
                  <span className="text-[11px] text-on-surface-variant block font-normal">
                    عرض الأسعار بالجنيه المصري فقط
                  </span>
                </div>
              </div>
              {selectedCode === null && (
                <span className="material-symbols-outlined text-[18px] text-primary">
                  check_circle
                </span>
              )}
            </button>

            {activeCurrencies.length === 0 ? (
              <div className="px-3 py-2.5 text-center text-[11px] text-on-surface-variant bg-surface-container/60 rounded-xl">
                لا توجد عملات إضافية مفعّلة حالياً.
              </div>
            ) : (
              activeCurrencies.map((curr) => {
                const isSelected = selectedCode === curr.code;
                return (
                  <button
                    key={curr.code}
                    type="button"
                    onClick={() => handleSelectCurrency(curr.code)}
                    disabled={updateMutation.isPending}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-right transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-primary/15 border border-primary/35 text-primary font-bold"
                        : "hover:bg-surface-container-highest text-on-surface"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-label-sm font-mono font-bold text-primary border border-outline-variant/25">
                        {curr.code}
                      </span>
                      <div>
                        <span className="text-body-sm block">{curr.nameAr}</span>
                        <span className="text-[11px] text-on-surface-variant block font-normal">
                          الرمز: {curr.symbol}
                        </span>
                      </div>
                    </div>
                    {isSelected && (
                      <span className="material-symbols-outlined text-[18px] text-primary">
                        check_circle
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
