"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  getActiveDepositApi,
  type CustomerDepositRequest,
} from "@/lib/api/customer-payment-methods";

interface ActiveDepositBlockerCardProps {
  deposit: CustomerDepositRequest;
}

export function ActiveDepositBlockerCard({
  deposit,
}: ActiveDepositBlockerCardProps) {
  const displayNum = deposit.depositNumber || deposit.requestNumber;

  return (
    <div
      dir="rtl"
      className="rounded-3xl bg-surface-container-lowest/95 border border-primary-container/40 p-6 md:p-10 text-center space-y-5 shadow-[0_12px_40px_rgba(255,196,0,0.12)]"
    >
      <div className="w-16 h-16 rounded-2xl bg-primary-container/15 border border-primary-container/35 text-primary-container flex items-center justify-center mx-auto">
        <span className="material-symbols-outlined text-[34px]">
          hourglass_top
        </span>
      </div>

      <div className="space-y-2 max-w-lg mx-auto">
        <h2 className="font-headline-lg text-lg md:text-2xl font-extrabold text-on-surface">
          لديك طلب إيداع قيد المراجعة
        </h2>
        <p className="text-xs md:text-sm text-on-surface-variant leading-relaxed">
          يمكنك تقديم طلب جديد بعد اتخاذ قرار في طلبك الحالي، أو افتح الطلب
          وألغه إذا كانت بياناته خاطئة.
        </p>
      </div>

      <div className="inline-flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 rounded-2xl bg-surface-container border border-secondary-container/35 text-xs">
        <span className="text-on-surface-variant">رقم الطلب:</span>
        <span className="font-mono font-black text-primary-container" dir="ltr">
          {displayNum ? `#${displayNum}` : deposit.id}
        </span>
        <span className="text-on-surface-variant">•</span>
        <span className="font-bold text-on-surface">
          {deposit.amount.toLocaleString("en-US")} ج.م
        </span>
        <span className="text-on-surface-variant">•</span>
        <span className="text-on-surface-variant">{deposit.paymentMethod}</span>
      </div>

      <div className="pt-1">
        <Link
          href={`/deposit/${deposit.id}`}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary-container text-surface-container-lowest font-headline-md text-xs md:text-sm font-extrabold shadow-[0_0_24px_rgba(255,196,0,0.3)] hover:brightness-110 transition-all"
        >
          <span>عرض الطلب</span>
          <span className="material-symbols-outlined text-[18px]">
            arrow_back
          </span>
        </Link>
      </div>
    </div>
  );
}

interface ActiveDepositGuardProps {
  children: ReactNode;
  loadingFallback?: ReactNode;
}

export function ActiveDepositGuard({
  children,
  loadingFallback,
}: ActiveDepositGuardProps) {
  const [checking, setChecking] = useState(true);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [activeDeposit, setActiveDeposit] =
    useState<CustomerDepositRequest | null>(null);

  const checkActive = useCallback(async () => {
    setChecking(true);
    setCheckError(null);
    try {
      const res = await getActiveDepositApi();
      setActiveDeposit(res.deposit);
    } catch (err) {
      setCheckError(
        err instanceof Error
          ? err.message
          : "تعذر التحقق من حالة طلبات الإيداع. يرجى المحاولة مرة أخرى."
      );
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void checkActive();
  }, [checkActive]);

  if (checking) {
    return loadingFallback ? (
      <>{loadingFallback}</>
    ) : (
      <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/40 p-8 animate-pulse">
        <div className="h-6 w-48 mx-auto rounded-lg bg-surface-container-high" />
      </div>
    );
  }

  if (checkError) {
    return (
      <div
        dir="rtl"
        className="rounded-3xl border border-error/30 bg-surface-container-low p-8 text-center space-y-4"
      >
        <span className="material-symbols-outlined text-[40px] text-error">
          cloud_off
        </span>
        <p className="font-bold text-sm text-on-surface">{checkError}</p>
        <button
          type="button"
          onClick={() => void checkActive()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-surface-container-lowest text-xs font-black cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">
            refresh
          </span>
          <span>إعادة المحاولة</span>
        </button>
      </div>
    );
  }

  if (activeDeposit) {
    return <ActiveDepositBlockerCard deposit={activeDeposit} />;
  }

  return <>{children}</>;
}
