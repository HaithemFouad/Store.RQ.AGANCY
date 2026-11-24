"use client";

import Link from "next/link";
import { SafeImage } from "@/components/store/SafeImage";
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

  return (
    <Link
      href={`/wallet/deposit/${method.slug}`}
      aria-label={`اختيار وسيلة الدفع ${method.name}`}
      title={method.name}
      className={`group flex flex-col rounded-2xl overflow-hidden shadow-[0_8px_24px_-4px_rgba(10,6,25,0.6)] transition-all duration-300 relative focus:outline-none focus:ring-2 focus:ring-primary-container ${
        isDisabled
          ? "bg-surface-container-low/75 opacity-80 grayscale-[25%] hover:opacity-95 cursor-pointer border border-surface-container-highest/40"
          : isSelected
            ? "bg-surface-container-high border-2 border-primary-container shadow-[0_0_24px_rgba(255,196,0,0.22)] -translate-y-0.5 cursor-pointer"
            : "bg-surface-container-high/80 hover:bg-surface-container-high hover:shadow-[0_12px_32px_rgba(255,196,0,0.18)] transform hover:-translate-y-1.5 cursor-pointer"
      }`}
    >
      <div className="relative w-full aspect-square overflow-hidden bg-surface-container-lowest">
        {method.imageUrl ? (
          <SafeImage
            src={method.imageUrl}
            alt={method.name}
            width={280}
            height={280}
            fallbackIcon={method.icon}
            iconClassName="material-symbols-outlined text-[42px]"
            className={`w-full h-full object-cover transition-transform duration-500 ${
              isDisabled ? "" : "group-hover:scale-105"
            }`}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-4 bg-gradient-to-br from-surface-container-high via-surface-container to-surface-container-lowest">
            <div className="w-20 h-20 rounded-3xl bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container shadow-[0_0_24px_rgba(255,196,0,0.18)] transition-transform duration-300 group-hover:scale-110">
              <span className="material-symbols-outlined text-[42px]">
                {method.icon || "account_balance_wallet"}
              </span>
            </div>
            <span className="font-headline-md text-sm font-bold text-on-surface text-center line-clamp-1">
              {method.name}
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}
