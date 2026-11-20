"use client";

import { useEffect, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { PaymentMethodsGrid } from "@/components/wallet/PaymentMethodsGrid";
import {
  getInitialCustomerPaymentMethods,
  listCustomerPaymentMethods,
} from "@/lib/mock/payment-deposit";
import type { CustomerPaymentMethod } from "@/lib/types/payment-deposit";

export default function ChargePage() {
  const [methods, setMethods] = useState<CustomerPaymentMethod[]>(() =>
    getInitialCustomerPaymentMethods()
  );

  useEffect(() => {
    const refresh = () => {
      setMethods(listCustomerPaymentMethods());
    };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("rokn-payment-methods-updated", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("rokn-payment-methods-updated", refresh);
    };
  }, []);

  return (
    <UserPageLayout>
      {/* Payment Methods Configured by Admin ONLY — No extra promotional banners or clutter */}
      <PaymentMethodsGrid methods={methods} />
    </UserPageLayout>
  );
}
