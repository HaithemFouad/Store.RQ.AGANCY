"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { USER_ROUTES } from "@/data/user-data";
import {
  getCustomerMeApi,
  resolveCustomerAssetUrl,
  type CustomerProfile,
} from "@/lib/api/customer-auth";
import {
  fetchMyWalletLedgerApi,
  type CustomerWalletLedgerResponse,
  type CustomerWalletTransaction,
} from "@/lib/api/customer-wallet";
import type { DemoUser } from "@/types/store";

type LedgerFilterType =
  | "all"
  | "deposit"
  | "purchase"
  | "refund"
  | "withdrawal"
  | "adjustment";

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

const TX_TYPE_LABELS: Record<
  CustomerWalletTransaction["type"],
  { label: string; cls: string; icon: string }
> = {
  deposit: {
    label: "شحن محفظة",
    cls: "bg-tertiary/15 text-tertiary",
    icon: "add_circle",
  },
  purchase: {
    label: "خصم طلب",
    cls: "bg-error/15 text-error",
    icon: "shopping_bag",
  },
  refund: {
    label: "استرداد",
    cls: "bg-secondary/15 text-secondary",
    icon: "replay",
  },
  withdrawal: {
    label: "سحب",
    cls: "bg-error/15 text-error",
    icon: "remove_circle",
  },
  adjustment: {
    label: "تسوية إدارية",
    cls: "bg-primary-container/15 text-primary-container",
    icon: "tune",
  },
};

export default function TransferPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sidebarUser, setSidebarUser] = useState<DemoUser | undefined>(
    undefined
  );
  const [ledger, setLedger] = useState<CustomerWalletLedgerResponse | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [activeType, setActiveType] = useState<LedgerFilterType>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const me = await getCustomerMeApi();
      if (!me) {
        router.replace("/login");
        return;
      }
      setSidebarUser(mapCustomerToUser(me.customer));
      const data = await fetchMyWalletLedgerApi();
      setLedger(data);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "تعذر تحميل سجل المحفظة."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const currencyLabel = useMemo(() => {
    const c = ledger?.wallet.currency || "EGP";
    return c === "EGP" ? "ج.م" : c;
  }, [ledger]);

  const filteredTransactions = useMemo(() => {
    const items = ledger?.transactions ?? [];
    const query = searchQuery.trim().toLowerCase();
    return items.filter((tx) => {
      const matchesType = activeType === "all" || tx.type === activeType;
      const matchesQuery =
        !query ||
        tx.description.toLowerCase().includes(query) ||
        tx.referenceId.toLowerCase().includes(query) ||
        tx.id.toLowerCase().includes(query);
      return matchesType && matchesQuery;
    });
  }, [ledger, searchQuery, activeType]);

  return (
    <UserPageLayout user={sidebarUser}>
      {/* Header */}
      <div className="space-y-4">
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
          <span className="text-primary-container font-semibold">
            محفظتي والدفتر المالي
          </span>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-secondary-container to-surface-container border border-primary-container/40 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(255,196,0,0.2)]">
              <span className="material-symbols-outlined text-primary-container text-[26px]">
                account_balance_wallet
              </span>
            </div>
            <div>
              <h1 className="font-headline-lg text-2xl md:text-3xl font-extrabold text-on-surface tracking-tight">
                محفظتي والدفتر المالي
              </h1>
              <p className="text-xs md:text-sm text-on-surface-variant mt-1">
                متابعة الرصيد الحالي وجميع الحركات المالية (إيداع، شراء، استرداد،
                وتسويات).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start md:self-auto">
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              title="تحديث الحركات"
              className="p-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high border border-secondary-container/40 text-on-surface-variant hover:text-on-surface transition-all cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[20px]">
                refresh
              </span>
            </button>
            <Link
              href={USER_ROUTES.charge}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black shadow-[0_0_18px_rgba(255,196,0,0.25)]"
            >
              <span className="material-symbols-outlined text-[18px]">
                add_circle
              </span>
              <span>شحن المحفظة</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Wallet KPI Summary */}
      {!loading && !loadError && ledger && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-surface-container-low border border-primary-container/30 p-4">
            <span className="text-xs text-on-surface-variant">
              الرصيد المتاح
            </span>
            <strong className="block font-mono text-2xl font-black text-primary-container mt-1">
              {ledger.wallet.balance.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              {currencyLabel}
            </strong>
          </div>
          <div className="rounded-2xl bg-surface-container-low border border-tertiary/30 p-4">
            <span className="text-xs text-on-surface-variant">
              إجمالي الإيداعات
            </span>
            <strong className="block font-mono text-2xl font-black text-tertiary mt-1">
              {ledger.wallet.totalDeposits.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              {currencyLabel}
            </strong>
          </div>
          <div className="rounded-2xl bg-surface-container-low border border-secondary/30 p-4">
            <span className="text-xs text-on-surface-variant">
              إجمالي المشتريات
            </span>
            <strong className="block font-mono text-2xl font-black text-secondary mt-1">
              {ledger.wallet.totalSpending.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              {currencyLabel}
            </strong>
          </div>
        </div>
      )}

      {/* Filters */}
      {!loading && !loadError && (ledger?.transactions.length ?? 0) > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["all", "الكل"],
                ["deposit", "الإيداعات"],
                ["purchase", "المشتريات"],
                ["refund", "الاسترداد"],
                ["adjustment", "التسويات"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveType(key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  activeType === key
                    ? "bg-primary-container text-on-primary-container"
                    : "bg-surface-container-low text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالوصف أو رقم المرجع..."
            className="h-10 px-3.5 rounded-xl bg-surface-container border border-surface-container-highest text-xs text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container"
          />
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="space-y-3 animate-pulse">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-24 rounded-2xl bg-surface-container-low border border-surface-container-highest/40"
              />
            ))}
          </div>
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-20 rounded-2xl bg-surface-container-low border border-surface-container-highest/40"
            />
          ))}
        </div>
      ) : loadError ? (
        <div className="rounded-3xl border border-error/30 bg-surface-container-low p-10 text-center space-y-4">
          <span className="material-symbols-outlined text-[40px] text-error">
            error
          </span>
          <p className="font-bold text-sm text-on-surface">{loadError}</p>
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
      ) : (ledger?.transactions.length ?? 0) === 0 ? (
        <div className="rounded-3xl border border-dashed border-primary-container/30 bg-surface-container-low p-12 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container">
            <span className="material-symbols-outlined text-[34px]">
              account_balance_wallet
            </span>
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="font-headline-md text-base font-black text-on-surface">
              لا توجد حركات مالية مسجلة حتى الآن
            </h2>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              ستظهر هنا جميع عمليات الإيداع، المشتريات، والاسترداد فور تنفيذ
              أي معاملة على محفظتك.
            </p>
          </div>
          <Link
            href={USER_ROUTES.charge}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black"
          >
            <span className="material-symbols-outlined text-[18px]">
              add_circle
            </span>
            <span>شحن الرصيد الآن</span>
          </Link>
        </div>
      ) : filteredTransactions.length === 0 ? (
        <div className="rounded-2xl bg-surface-container p-10 text-center space-y-2">
          <p className="font-bold text-sm text-on-surface">
            لا توجد حركات مطابقة لبحثك
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setActiveType("all");
            }}
            className="px-4 py-2 rounded-xl bg-primary-container text-on-primary-container text-xs font-bold cursor-pointer"
          >
            عرض جميع الحركات
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTransactions.map((tx) => {
            const meta = TX_TYPE_LABELS[tx.type] ?? TX_TYPE_LABELS.adjustment;
            const isCredit = tx.direction === "credit";
            const isExpanded = expandedId === tx.id;
            return (
              <div
                key={tx.id}
                className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 overflow-hidden shadow-lg"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : tx.id)}
                  className="w-full p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 text-right hover:bg-surface-container/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${meta.cls}`}
                    >
                      <span className="material-symbols-outlined text-[22px]">
                        {meta.icon}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-on-surface">
                          {tx.description || meta.label}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.cls}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-on-surface-variant mt-0.5 flex items-center gap-2 flex-wrap">
                        <span>
                          {new Date(tx.createdAt).toLocaleString("ar-EG")}
                        </span>
                        {tx.referenceId && (
                          <span className="font-mono text-secondary">
                            • {tx.referenceId}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-left">
                      <strong
                        dir="ltr"
                        className={`block font-mono text-base font-black ${
                          isCredit ? "text-tertiary" : "text-error"
                        }`}
                      >
                        {isCredit ? "+" : "-"}
                        {tx.amount.toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{" "}
                        {currencyLabel}
                      </strong>
                      <span className="text-[10px] text-on-surface-variant font-mono">
                        الرصيد بعد: {tx.balanceAfter.toLocaleString("en-US")}{" "}
                        {currencyLabel}
                      </span>
                    </div>
                    <span className="material-symbols-outlined text-on-surface-variant text-[20px]">
                      {isExpanded ? "expand_less" : "expand_more"}
                    </span>
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-5 pb-5 pt-3 border-t border-surface-container-highest/30 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-surface-container/30">
                    <div>
                      <span className="block text-on-surface-variant text-[11px]">
                        الرصيد قبل العملية
                      </span>
                      <strong className="font-mono text-on-surface">
                        {tx.balanceBefore.toLocaleString("en-US")}{" "}
                        {currencyLabel}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-on-surface-variant text-[11px]">
                        قيمة العملية
                      </span>
                      <strong
                        dir="ltr"
                        className={`font-mono ${
                          isCredit ? "text-tertiary" : "text-error"
                        }`}
                      >
                        {isCredit ? "+" : "-"}
                        {tx.amount.toLocaleString("en-US")} {currencyLabel}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-on-surface-variant text-[11px]">
                        الرصيد بعد العملية
                      </span>
                      <strong className="font-mono text-on-surface">
                        {tx.balanceAfter.toLocaleString("en-US")}{" "}
                        {currencyLabel}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-on-surface-variant text-[11px]">
                        المرجع
                      </span>
                      <strong className="font-mono text-secondary">
                        {tx.referenceId || tx.id}
                      </strong>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </UserPageLayout>
  );
}
