"use client";

import Link from "next/link";
import { SafeImage } from "@/components/store/SafeImage";
import { USER_ROUTES } from "@/data/user-data";
import { resolveMaterialIconName } from "@/lib/api/storefront";
import type { CustomerPaymentMethod } from "@/lib/types/payment-deposit";

interface PaymentMethodHeaderProps {
  method: CustomerPaymentMethod;
}

export function PaymentMethodHeader({ method }: PaymentMethodHeaderProps) {
  const isDisabled = method.status === "disabled";

  const badgeClasses =
    method.badgeTone === "gold"
      ? "bg-primary-container text-surface-container-lowest font-extrabold"
      : method.badgeTone === "emerald"
        ? "bg-tertiary-container/15 text-tertiary border border-tertiary-container/30 font-bold"
        : method.badgeTone === "red"
          ? "bg-error-container/30 text-error border border-error/40 font-bold"
          : "bg-secondary-container/50 text-secondary border border-secondary/30 font-bold";

  return (
    <header className="rounded-3xl bg-surface-container-lowest/90 border border-secondary-container/40 p-5 md:p-6 shadow-2xl relative overflow-hidden">
      <div className="absolute -right-20 -top-20 w-56 h-56 rounded-full bg-primary-container/10 blur-3xl pointer-events-none" />

      {/* Top Navigation & Back Button */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-secondary-container/25">
        <div className="flex items-center gap-2 text-xs text-on-surface-variant">
          <Link
            href={USER_ROUTES.homeUser}
            className="hover:text-on-surface transition-colors"
          >
            الرئيسية
          </Link>
          <span className="material-symbols-outlined text-[14px]">
            chevron_left
          </span>
          <Link
            href={USER_ROUTES.charge}
            className="hover:text-primary-container transition-colors"
          >
            إضافة رصيد
          </Link>
          <span className="material-symbols-outlined text-[14px]">
            chevron_left
          </span>
          <span className="text-primary-container font-bold">
            {method.name}
          </span>
        </div>

        <Link
          href={USER_ROUTES.charge}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container hover:bg-surface-container-high border border-secondary-container/40 text-xs font-bold text-on-surface transition-all"
        >
          <span className="material-symbols-outlined text-[17px]">
            arrow_forward
          </span>
          <span>العودة لوسائل الدفع</span>
        </Link>
      </div>

      {/* Main Identity Row */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className={`w-14 h-14 md:w-16 md:h-16 rounded-2xl flex items-center justify-center shrink-0 shadow-inner overflow-hidden ${
              method.accentColorClass
                ? `border ${method.accentColorClass}`
                : "bg-gradient-to-br from-primary-container/20 to-surface-container border border-primary-container/40 text-primary-container"
            }`}
          >
            <SafeImage
              src={method.imageUrl}
              alt={method.name}
              width={64}
              height={64}
              fallbackIcon={resolveMaterialIconName(method.icon, "payments")}
              iconClassName="material-symbols-outlined text-[32px]"
              className="w-full h-full object-cover"
            />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-headline-lg text-xl md:text-2xl font-extrabold text-on-surface tracking-tight">
                {method.name}
              </h1>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] ${badgeClasses}`}
              >
                {method.badgeText}
              </span>
            </div>
            <p className="text-xs font-semibold text-primary-container mt-0.5">
              {method.subtitle}
            </p>
            <p className="text-xs md:text-sm text-on-surface-variant mt-1">
              {method.description}
            </p>
          </div>
        </div>

        {/* Financial Meta Summary */}
        <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-2 shrink-0 bg-surface-container/70 p-3 rounded-2xl border border-secondary-container/30">
          <div className="flex items-center gap-1.5 text-xs">
            <span
              className={`w-2 h-2 rounded-full ${
                isDisabled ? "bg-error" : "bg-tertiary animate-pulse"
              }`}
            />
            <span className="text-on-surface-variant">الحالة:</span>
            <strong className={isDisabled ? "text-error" : "text-tertiary"}>
              {method.statusLabel}
            </strong>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-on-surface-variant">
            <span>
              العملة:{" "}
              <strong className="text-primary-container font-mono">
                {method.financialSettings.paymentCurrency}
              </strong>
            </span>
            <span>•</span>
            <span>
              المعالجة:{" "}
              <strong className="text-on-surface">
                {method.financialSettings.processingTimeLabel}
              </strong>
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
