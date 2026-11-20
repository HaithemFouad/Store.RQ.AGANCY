"use client";

import { calculateDepositSummary } from "@/lib/mock/payment-deposit";
import type { CustomerPaymentMethod } from "@/lib/types/payment-deposit";

interface DepositAmountCalculatorProps {
  method: CustomerPaymentMethod;
  amountValue: string;
  onAmountChange: (value: string) => void;
  error?: string;
}

export function DepositAmountCalculator({
  method,
  amountValue,
  onAmountChange,
  error,
}: DepositAmountCalculatorProps) {
  const numericAmount = parseFloat(amountValue) || 0;
  const {
    paymentCurrency,
    paymentCurrencySymbol,
    storeCurrencySymbol,
    conversionRateToStore,
    minAmount,
    maxAmount,
    feePercentage,
    fixedFee,
  } = method.financialSettings;

  const summary = calculateDepositSummary(method, numericAmount);

  const quickAmounts =
    paymentCurrency === "EGP"
      ? [100, 250, 500, 1000, 2500]
      : [15, 25, 50, 100, 250];

  return (
    <div className="space-y-4">
      {/* Amount Input Field */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label
            htmlFor="deposit-amount-input"
            className="text-xs md:text-sm font-bold text-on-surface flex items-center gap-1"
          >
            <span>مبلغ الإيداع المحول ({paymentCurrencySymbol})</span>
            <span className="text-error">*</span>
          </label>
          <span className="text-[11px] text-on-surface-variant">
            الحد المسموح:{" "}
            <strong className="text-primary-container" dir="ltr">
              {minAmount.toLocaleString("en-US")} -{" "}
              {maxAmount.toLocaleString("en-US")} {paymentCurrency}
            </strong>
          </span>
        </div>

        <div className="relative">
          <input
            id="deposit-amount-input"
            type="number"
            inputMode="decimal"
            min={minAmount}
            max={maxAmount}
            step="any"
            value={amountValue}
            onChange={(e) => onAmountChange(e.target.value)}
            placeholder={`أدخل المبلغ (الحد الأدنى ${minAmount})`}
            aria-invalid={Boolean(error)}
            className={`w-full rounded-2xl bg-[#0c0a24] border px-4 py-3.5 pl-20 text-base font-extrabold text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none transition-all ${
              error
                ? "border-error focus:ring-2 focus:ring-error/40"
                : "border-secondary-container/45 focus:border-primary-container focus:ring-2 focus:ring-primary-container/25"
            }`}
          />
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-xl bg-surface-container-high text-primary-container font-mono text-xs font-extrabold">
            {paymentCurrency}
          </span>
        </div>

        {error && (
          <p className="mt-1.5 text-xs text-error font-semibold flex items-center gap-1">
            <span className="material-symbols-outlined text-[15px]">error</span>
            <span>{error}</span>
          </p>
        )}

        {/* Quick Preset Chips */}
        <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
          <span className="text-[11px] text-on-surface-variant ml-1">
            مبالغ سريعة:
          </span>
          {quickAmounts
            .filter((val) => val >= minAmount && val <= maxAmount)
            .map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => onAmountChange(String(val))}
                className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  numericAmount === val
                    ? "bg-primary-container text-surface-container-lowest shadow"
                    : "bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface border border-secondary-container/30"
                }`}
              >
                {val.toLocaleString("en-US")} {paymentCurrencySymbol}
              </button>
            ))}
        </div>
      </div>

      {/* Prominent Green Calculated Store Balance Preview */}
      <div className="rounded-2xl bg-[#071f18] border border-tertiary/40 p-4 shadow-[0_0_24px_rgba(0,201,120,0.12)] space-y-2.5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-tertiary-container/20 text-tertiary flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">
                account_balance_wallet
              </span>
            </div>
            <div>
              <span className="text-xs font-bold text-tertiary block">
                الرصيد الصافي الذي سيُضاف إلى محفظتك بالمتجر
              </span>
              <span className="text-[11px] text-on-surface-variant">
                {conversionRateToStore !== 1
                  ? `سعر التحويل المعتمد: 1 ${paymentCurrency} = ${conversionRateToStore} ${storeCurrencySymbol}`
                  : "إضافة فورية بنفس قيمة العملة المحلية (1:1)"}
              </span>
            </div>
          </div>

          <div className="text-left" dir="ltr">
            <span className="text-xl md:text-2xl font-black text-tertiary tabular-nums">
              +{" "}
              {summary.creditedStoreBalance.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              {storeCurrencySymbol}
            </span>
          </div>
        </div>

        {/* Breakdown Row: Sent Amount & Fees */}
        <div className="pt-2.5 border-t border-tertiary/20 flex flex-wrap items-center justify-between gap-2 text-[11px] text-on-surface-variant">
          <span>
            المبلغ المحول:{" "}
            <strong className="text-on-surface" dir="ltr">
              {summary.validAmount.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              {paymentCurrency}
            </strong>
          </span>

          <span>
            الرسوم المقتطعة:{" "}
            <strong className="text-tertiary">
              {feePercentage === 0 && fixedFee === 0
                ? "0% (مجاني بالكامل)"
                : `${summary.feeInPaymentCurrency} ${paymentCurrency}`}
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
}
