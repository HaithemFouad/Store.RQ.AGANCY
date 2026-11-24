"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { ActiveDepositGuard } from "@/components/wallet/ActiveDepositBlocker";
import { PaymentMethodsGrid } from "@/components/wallet/PaymentMethodsGrid";
import {
  getCustomerMeApi,
  resolveCustomerAssetUrl,
  type CustomerProfile,
} from "@/lib/api/customer-auth";
import { fetchCustomerPaymentMethodsApi } from "@/lib/api/customer-payment-methods";
import type { CustomerPaymentMethod } from "@/lib/types/payment-deposit";
import type { DemoUser } from "@/types/store";

function mapCustomerToUser(customer: CustomerProfile): DemoUser {
  const formatted = Number(customer.walletBalance || 0).toLocaleString(
    "en-US",
    { minimumFractionDigits: 2, maximumFractionDigits: 2 }
  );
  const unit = customer.currency === "EGP" ? "ج.م" : customer.currency || "USD";
  return {
    id: customer.id,
    customerCode: customer.customerCode,
    name: customer.displayName,
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email,
    username: customer.username || customer.customerCode,
    walletBalance: `${formatted} ${unit}`,
    accountStatusLabel: "نشط",
    accountStatus: "Active",
    identityVerification: customer.kycVerified ? "Verified" : "Not verified",
    identityVerificationLabel: customer.kycVerified ? "موثّق" : "غير موثّق",
    apiEnabled: customer.apiEnabled,
    avatarUrl: resolveCustomerAssetUrl(customer.avatarUrl),
  };
}

export default function ChargePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sidebarUser, setSidebarUser] = useState<DemoUser | undefined>(
    undefined
  );
  const [methods, setMethods] = useState<CustomerPaymentMethod[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const me = await getCustomerMeApi();
      if (!me) {
        router.replace("/login");
        return;
      }
      setSidebarUser(mapCustomerToUser(me.customer));
      const apiMethods = await fetchCustomerPaymentMethodsApi();
      setMethods(apiMethods);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "تعذر تحميل وسائل الشحن في الوقت الحالي."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <UserPageLayout user={sidebarUser}>
      {loading ? (
        <div className="space-y-5 animate-pulse">
          <div className="h-20 rounded-2xl bg-surface-container-low border border-surface-container-highest/40" />
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="aspect-square rounded-2xl bg-surface-container-low border border-surface-container-highest/40"
              />
            ))}
          </div>
        </div>
      ) : error ? (
        <div className="rounded-3xl border border-error/30 bg-surface-container-low p-10 text-center space-y-4">
          <span className="material-symbols-outlined text-[40px] text-error">
            error
          </span>
          <p className="font-bold text-sm text-on-surface">{error}</p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">
              refresh
            </span>
            <span>إعادة المحاولة</span>
          </button>
        </div>
      ) : (
        <ActiveDepositGuard>
          <PaymentMethodsGrid methods={methods} />
        </ActiveDepositGuard>
      )}
    </UserPageLayout>
  );
}
