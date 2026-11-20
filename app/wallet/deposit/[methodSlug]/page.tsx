"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { DynamicDepositForm } from "@/components/wallet/DynamicDepositForm";
import { PaymentInstructions } from "@/components/wallet/PaymentInstructions";
import { PaymentMethodHeader } from "@/components/wallet/PaymentMethodHeader";
import { TransferDetails } from "@/components/wallet/TransferDetails";
import { USER_ROUTES } from "@/data/user-data";
import { getCustomerPaymentMethodBySlug } from "@/lib/mock/payment-deposit";
import type { CustomerPaymentMethod } from "@/lib/types/payment-deposit";

export default function DynamicPaymentMethodDepositPage() {
  const params = useParams<{ methodSlug?: string }>();
  const rawSlug =
    typeof params?.methodSlug === "string" ? params.methodSlug : "";

  const [isHydrating, setIsHydrating] = useState(true);
  const [method, setMethod] = useState<CustomerPaymentMethod | undefined>(
    undefined
  );

  useEffect(() => {
    const load = () => {
      setMethod(getCustomerPaymentMethodBySlug(rawSlug));
      setIsHydrating(false);
    };
    load();
    window.addEventListener("storage", load);
    window.addEventListener("rokn-payment-methods-updated", load);
    return () => {
      window.removeEventListener("storage", load);
      window.removeEventListener("rokn-payment-methods-updated", load);
    };
  }, [rawSlug]);

  if (isHydrating) {
    return (
      <UserPageLayout maxWidthClass="max-w-[960px]">
        <div className="space-y-5 animate-pulse">
          <div className="h-36 rounded-3xl bg-surface-container-low border border-secondary-container/30" />
          <div className="h-24 rounded-2xl bg-surface-container-low border border-secondary-container/30" />
          <div className="h-48 rounded-3xl bg-surface-container-low border border-secondary-container/30" />
          <div className="h-96 rounded-3xl bg-surface-container-low border border-secondary-container/30" />
        </div>
      </UserPageLayout>
    );
  }

  if (!method) {
    return (
      <UserPageLayout maxWidthClass="max-w-[960px]">
        <div className="rounded-3xl bg-surface-container-lowest/95 border border-secondary-container/40 p-8 md:p-12 text-center space-y-4 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-error-container/30 text-error flex items-center justify-center mx-auto">
            <span className="material-symbols-outlined text-[36px]">
              search_off
            </span>
          </div>
          <h1 className="font-headline-lg text-xl md:text-2xl font-extrabold text-on-surface">
            وسيلة الدفع غير موجودة
          </h1>
          <p className="text-xs md:text-sm text-on-surface-variant max-w-md mx-auto leading-relaxed">
            لم نتمكن من العثور على وسيلة الدفع المطلوبة (
            <code className="text-primary-container font-mono" dir="ltr">
              {rawSlug}
            </code>
            ). يرجى العودة إلى صفحة اختيار وسائل الدفع وتحديد إحدى البوابات
            المعتمدة.
          </p>
          <div className="pt-2">
            <Link
              href={USER_ROUTES.charge}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary-container text-surface-container-lowest font-headline-md text-xs md:text-sm font-extrabold shadow-[0_0_20px_rgba(255,196,0,0.3)] hover:brightness-110 transition-all"
            >
              <span className="material-symbols-outlined text-[18px]">
                arrow_forward
              </span>
              <span>العودة لاختيار وسيلة الدفع</span>
            </Link>
          </div>
        </div>
      </UserPageLayout>
    );
  }

  return (
    <UserPageLayout maxWidthClass="max-w-[960px]">
      <div className="space-y-5">
        {/* A. Page Header with Back Navigation */}
        <PaymentMethodHeader method={method} />

        {/* C1. Top-positioned Administrator Notes */}
        <PaymentInstructions notes={method.instructions} position="top" />

        {/* C2. Before-Transfer Administrator Notes */}
        <PaymentInstructions
          notes={method.instructions}
          position="before_transfer"
        />

        {/* B. Administrator Configured Transfer Destination Details */}
        <TransferDetails
          items={method.transferDetails}
          methodName={method.name}
        />

        {/* D, E, F, G. Dynamic Deposit Form configured by Admin */}
        <DynamicDepositForm method={method} />

        {/* C4. Bottom-positioned Administrator Notes */}
        <PaymentInstructions notes={method.instructions} position="bottom" />
      </div>
    </UserPageLayout>
  );
}
