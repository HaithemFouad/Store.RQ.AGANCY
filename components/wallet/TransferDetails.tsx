"use client";

import { useState } from "react";
import type { PaymentTransferDetailItem } from "@/lib/types/payment-deposit";

export function TransferInfoItem({
  item,
}: {
  item: PaymentTransferDetailItem;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(item.value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const borderTone =
    item.highlightTone === "gold"
      ? "border-primary-container/40 bg-[#0c0a24]"
      : item.highlightTone === "mint"
        ? "border-tertiary/35 bg-[#0c0a24]"
        : "border-secondary-container/35 bg-[#0c0a24]/80";

  const valueTone =
    item.highlightTone === "gold"
      ? "text-primary-container"
      : item.highlightTone === "mint"
        ? "text-tertiary"
        : "text-on-surface";

  return (
    <div
      className={`rounded-2xl border p-4 transition-all ${borderTone} space-y-1.5`}
    >
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <span className="text-xs font-semibold text-on-surface-variant">
          {item.label}
        </span>

        {item.copyable && (
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
              copied
                ? "bg-tertiary-container text-on-tertiary-container shadow"
                : "bg-primary-container/15 hover:bg-primary-container text-primary-container hover:text-surface-container-lowest border border-primary-container/35"
            }`}
          >
            <span className="material-symbols-outlined text-[15px]">
              {copied ? "check" : "content_copy"}
            </span>
            <span>{copied ? "تم النسخ!" : "نسخ"}</span>
          </button>
        )}
      </div>

      <div
        dir={item.isMonospace ? "ltr" : undefined}
        className={`${
          item.isMonospace
            ? "font-mono text-sm md:text-base tracking-wide text-right"
            : "text-sm md:text-base"
        } font-extrabold ${valueTone} select-all break-all`}
      >
        {item.value}
      </div>

      {item.helperText && (
        <p className="text-[11px] text-on-surface-variant/85 pt-0.5">
          {item.helperText}
        </p>
      )}
    </div>
  );
}

export function TransferDetails({
  items,
  methodName,
}: {
  items: PaymentTransferDetailItem[];
  methodName: string;
}) {
  if (items.length === 0) return null;

  return (
    <section className="rounded-3xl bg-surface-container-lowest/95 border border-secondary-container/40 p-5 md:p-6 space-y-4 shadow-xl">
      <div className="flex items-center justify-between gap-2 border-b border-secondary-container/25 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-primary-container/15 border border-primary-container/35 flex items-center justify-center text-primary-container">
            <span className="material-symbols-outlined text-[20px]">
              account_balance_wallet
            </span>
          </div>
          <div>
            <h2 className="font-headline-md text-sm md:text-base font-bold text-on-surface">
              بيانات حساب الاستلام والتحويل ({methodName})
            </h2>
            <p className="text-[11px] text-on-surface-variant">
              قم بتحويل المبلغ المطلوب إلى البيانات المعتمدة أدناه قبل إرسال
              نموذج التأكيد
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-tertiary-container/15 text-tertiary border border-tertiary-container/30 text-[10px] font-bold">
          حساب رسمي موثق ✓
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {items.map((item) => (
          <TransferInfoItem key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}
