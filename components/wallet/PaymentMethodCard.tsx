"use client";

import Link from "next/link";
import type { CustomerPaymentMethod } from "@/lib/types/payment-deposit";

interface PaymentMethodCardProps {
  method: CustomerPaymentMethod;
  isSelected?: boolean;
}

export function PaymentMethodCard({
  method,
  isSelected = false,
}: PaymentMethodCardProps) {
  const isDisabled = method.status === "disabled";

  const badgeClasses =
    method.badgeTone === "gold"
      ? "bg-primary-container text-surface-container-lowest font-extrabold shadow"
      : method.badgeTone === "emerald"
        ? "bg-tertiary-container/15 text-tertiary border border-tertiary-container/30 font-bold"
        : method.badgeTone === "red"
          ? "bg-error-container/30 text-error border border-error/30 font-bold"
          : "bg-secondary-container/40 text-secondary border border-secondary-container/50 font-semibold";

  const footerTagClasses =
    method.financialSettings.speedOrFeeTone === "emerald"
      ? "text-tertiary bg-tertiary-container/10"
      : method.financialSettings.speedOrFeeTone === "gold"
        ? "text-primary-container bg-primary-container/10"
        : "text-secondary bg-secondary-container/30";

  return (
    <Link
      href={`/wallet/deposit/${method.slug}`}
      aria-label={`اختيار وسيلة الدفع ${method.name}`}
      className={`group rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary-container ${
        isDisabled
          ? "bg-surface-container/60 border border-surface-container-highest/40 opacity-80 hover:opacity-100"
          : isSelected
            ? "bg-surface-container-high border-2 border-primary-container shadow-[0_0_24px_rgba(255,196,0,0.22)] -translate-y-0.5"
            : "bg-surface-container hover:bg-surface-container-high border border-secondary-container/30 hover:border-primary-container/60 hover:-translate-y-1 hover:shadow-[0_12px_32px_rgba(10,6,25,0.65)]"
      }`}
    >
      {/* Top Row: Icon + Status/Feature Badge */}
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center overflow-hidden transition-transform group-hover:scale-105 ${
              method.accentColorClass
                ? `border ${method.accentColorClass}`
                : isSelected
                  ? "bg-gradient-to-br from-primary-container to-amber-500 text-surface-container-lowest shadow-lg shadow-primary-container/20"
                  : "bg-gradient-to-br from-secondary-container/60 to-surface-container-lowest border border-primary-container/30 text-primary-container"
            }`}
          >
            {method.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={method.imageUrl}
                alt={method.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="material-symbols-outlined text-[26px]">
                {method.icon}
              </span>
            )}
          </div>

          <div className="flex flex-col items-end gap-1">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] flex items-center gap-1 ${badgeClasses}`}
            >
              {method.badgeTone === "gold" && (
                <span className="material-symbols-outlined text-[12px]">
                  bolt
                </span>
              )}
              <span>{method.badgeText}</span>
            </span>

            {/* Currency & Status Pill */}
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-on-surface-variant">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isDisabled ? "bg-error" : "bg-tertiary"
                }`}
              />
              <span>{method.statusLabel}</span>
              <span>•</span>
              <span className="font-mono text-primary-container">
                {method.financialSettings.paymentCurrency}
              </span>
            </span>
          </div>
        </div>

        {/* Title & Description */}
        <div>
          <h3 className="font-headline-md font-bold text-sm md:text-base text-on-surface group-hover:text-primary-container transition-colors">
            {method.name}
          </h3>
          <p className="text-[11px] mt-0.5 text-on-surface-variant font-medium">
            {method.subtitle}
          </p>
          <p className="text-xs text-on-surface/80 mt-2 line-clamp-2 leading-relaxed">
            {method.description}
          </p>
        </div>
      </div>

      {/* Bottom Row: Min Limit, Fee Tag & Clear Selection CTA */}
      <div className="mt-4 pt-3 border-t border-secondary-container/30 space-y-2.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-on-surface-variant">
            الحد الأدنى:{" "}
            <strong className="text-on-surface">
              {method.financialSettings.minAmount}{" "}
              {method.financialSettings.paymentCurrencySymbol}
            </strong>
          </span>
          <span className={`font-bold px-2 py-0.5 rounded ${footerTagClasses}`}>
            {method.financialSettings.speedOrFeeTag}
          </span>
        </div>

        <div
          className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all ${
            isDisabled
              ? "bg-surface-container-high text-on-surface-variant"
              : "bg-surface-container-lowest/90 group-hover:bg-primary-container text-on-surface group-hover:text-surface-container-lowest border border-secondary-container/30 group-hover:border-primary-container"
          }`}
        >
          <span>
            {isDisabled ? "عرض حالة البوابة" : "متابعة الإيداع بهذه الوسيلة"}
          </span>
          <span className="material-symbols-outlined text-[16px] transition-transform group-hover:-translate-x-1">
            arrow_back
          </span>
        </div>
      </div>
    </Link>
  );
}
