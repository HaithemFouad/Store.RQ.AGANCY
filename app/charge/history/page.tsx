"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { SafeTextInput } from "@/components/ui/SafeTextInput";
import { USER_ROUTES } from "@/data/user-data";
import {
  getCustomerMeApi,
  resolveCustomerAssetUrl,
  type CustomerProfile,
} from "@/lib/api/customer-auth";
import {
  fetchMyDepositsApi,
  type MyCustomerDeposit,
} from "@/lib/api/customer-payment-methods";
import type { DemoUser } from "@/types/store";

type DepositStatusFilter = "all" | "approved" | "pending" | "rejected";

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

const STATUS_META: Record<
  MyCustomerDeposit["status"],
  { label: string; badgeCls: string; bannerText: string }
> = {
  confirmed: {
    label: "مؤكدة",
    badgeCls: "bg-tertiary/15 text-tertiary border-tertiary/30",
    bannerText: "تم قبول عملية الإيداع وإضافة المبلغ إلى محفظتك بنجاح.",
  },
  under_review: {
    label: "قيد المراجعة",
    badgeCls:
      "bg-primary-container/15 text-primary-container border-primary-container/30",
    bannerText:
      "العملية قيد المراجعة والتدقيق المالي، سيتم إضافة الرصيد فور الاعتماد.",
  },
  pending: {
    label: "بانتظار التأكيد",
    badgeCls:
      "bg-primary-container/15 text-primary-container border-primary-container/30",
    bannerText:
      "الطلب بانتظار تأكيد التحويل أو رفع الإيصال.",
  },
  expired: {
    label: "منتهية المهلة",
    badgeCls: "bg-amber-500/15 text-amber-400 border-amber-400/30",
    bannerText: "انتهت مهلة الـ 20 دقيقة لهذا الطلب.",
  },
  rejected: {
    label: "مرفوضة",
    badgeCls: "bg-error/15 text-error border-error/30",
    bannerText: "تم رفض طلب الإيداع.",
  },
  cancelled: {
    label: "ملغاة",
    badgeCls:
      "bg-surface-container-high text-on-surface-variant border-surface-container-highest",
    bannerText: "تم إلغاء طلب الإيداع.",
  },
};

export default function ChargeHistoryPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sidebarUser, setSidebarUser] = useState<DemoUser | undefined>(
    undefined
  );
  const [currency, setCurrency] = useState("EGP");
  const [deposits, setDeposits] = useState<MyCustomerDeposit[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<DepositStatusFilter>("all");
  const [methodFilter, setMethodFilter] = useState<string>("all");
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
      setCurrency(
        me.customer.currency === "EGP" ? "ج.م" : me.customer.currency || "USD"
      );
      const items = await fetchMyDepositsApi();
      setDeposits(items);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "تعذر تحميل سجل الإيداعات."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const methodOptions = useMemo(
    () => Array.from(new Set(deposits.map((d) => d.paymentMethod))),
    [deposits]
  );

  const filteredRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const queryNoHash = query.replace(/^#/, "");
    return deposits.filter((record) => {
      const matchesStatus =
        statusFilter === "all" || record.status === statusFilter;
      const matchesMethod =
        methodFilter === "all" || record.paymentMethod === methodFilter;
      const matchesQuery =
        !query ||
        (record.depositNumber &&
          record.depositNumber.toLowerCase().includes(queryNoHash)) ||
        record.id.toLowerCase().includes(query) ||
        record.paymentMethod.toLowerCase().includes(query) ||
        record.transactionReference.toLowerCase().includes(query);
      return matchesStatus && matchesMethod && matchesQuery;
    });
  }, [deposits, searchQuery, statusFilter, methodFilter]);

  const approvedTotal = useMemo(
    () =>
      deposits
        .filter((d) => d.status === "confirmed")
        .reduce((sum, d) => sum + d.amount, 0),
    [deposits]
  );

  const pendingCount = useMemo(
    () => deposits.filter((d) => d.status === "pending").length,
    [deposits]
  );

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
            سجل الإيداعات ودفعاتي المالية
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
                سجل الإيداعات
              </h1>
              <p className="text-xs md:text-sm text-on-surface-variant mt-1">
                تابع جميع عمليات إضافة الرصيد إلى محفظتك الرقمية وحالات التدقيق
                أولاً بأول.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start md:self-auto">
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              title="تحديث السجل"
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
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span>شحن رصيد جديد</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Summary KPIs */}
      {!loading && !loadError && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-4">
            <span className="text-xs text-on-surface-variant">
              إجمالي الطلبات
            </span>
            <strong className="block font-mono text-xl font-black text-on-surface mt-1">
              {deposits.length}
            </strong>
          </div>
          <div className="rounded-2xl bg-surface-container-low border border-tertiary/30 p-4">
            <span className="text-xs text-on-surface-variant">
              إجمالي الإيداعات المعتمدة
            </span>
            <strong className="block font-mono text-xl font-black text-tertiary mt-1">
              {approvedTotal.toLocaleString("en-US")} {currency}
            </strong>
          </div>
          <div className="rounded-2xl bg-surface-container-low border border-primary-container/30 p-4">
            <span className="text-xs text-on-surface-variant">
              قيد المراجعة حالياً
            </span>
            <strong className="block font-mono text-xl font-black text-primary-container mt-1">
              {pendingCount}
            </strong>
          </div>
        </div>
      )}

      {/* Filters */}
      {!loading && !loadError && deposits.length > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["all", "الكل"],
                ["approved", "مقبولة"],
                ["pending", "قيد المراجعة"],
                ["rejected", "مرفوضة"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  statusFilter === key
                    ? "bg-primary-container text-on-primary-container"
                    : "bg-surface-container-low text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <SafeTextInput
              type="text"
              value={searchQuery}
              onValueChange={setSearchQuery}
              allow="#"
              maxLength={60}
              placeholder="ابحث برقم الإيداع أو المرجع أو وسيلة الدفع..."
              className="h-10 w-full px-3.5 rounded-xl bg-surface-container border border-surface-container-highest text-xs text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container"
            />
            {methodOptions.length > 1 && (
              <select
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
                aria-label="تصفية حسب وسيلة الدفع"
                className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-xs text-on-surface focus:outline-none cursor-pointer"
              >
                <option value="all">كل الوسائل</option>
                {methodOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-24 rounded-2xl bg-surface-container-low border border-surface-container-highest/40"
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
      ) : deposits.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-primary-container/30 bg-surface-container-low p-12 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container">
            <span className="material-symbols-outlined text-[34px]">
              receipt_long
            </span>
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="font-headline-md text-base font-black text-on-surface">
              لا توجد طلبات إيداع مسجلة حتى الآن
            </h2>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              عند إرسال أي طلب شحن رصيد عبر صفحة وسائل الدفع، سيظهر هنا مع
              حالة المراجعة والمرجع الخاص به.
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
      ) : filteredRecords.length === 0 ? (
        <div className="rounded-2xl bg-surface-container p-10 text-center space-y-2">
          <p className="font-bold text-sm text-on-surface">
            لا توجد نتائج مطابقة لبحثك
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setStatusFilter("all");
              setMethodFilter("all");
            }}
            className="px-4 py-2 rounded-xl bg-primary-container text-on-primary-container text-xs font-bold cursor-pointer"
          >
            إعادة ضبط الفلاتر
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRecords.map((rec) => {
            const meta = STATUS_META[rec.status] ?? STATUS_META.pending;
            const isExpanded = expandedId === rec.id;
            return (
              <div
                key={rec.id}
                className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 overflow-hidden shadow-lg"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : rec.id)}
                  className="w-full p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 text-right hover:bg-surface-container/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container shrink-0">
                      <span className="material-symbols-outlined text-[22px]">
                        payments
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-on-surface">
                          {rec.paymentMethod}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${meta.badgeCls}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-on-surface-variant mt-0.5 flex items-center gap-2 flex-wrap">
                        <span>
                          {new Date(rec.createdAt).toLocaleString("ar-EG")}
                        </span>
                        {rec.transactionReference && (
                          <span className="font-mono text-secondary">
                            • {rec.transactionReference}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <strong className="font-mono text-base font-black text-primary-container">
                      +{rec.amount.toLocaleString("en-US")} {currency}
                    </strong>
                    <span className="material-symbols-outlined text-on-surface-variant text-[20px]">
                      {isExpanded ? "expand_less" : "expand_more"}
                    </span>
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-5 pb-5 pt-3 border-t border-surface-container-highest/30 space-y-2 text-xs bg-surface-container/30">
                    <p className="text-on-surface font-bold">
                      {rec.status === "rejected" && rec.rejectionReason
                        ? `سبب الرفض: ${rec.rejectionReason}`
                        : meta.bannerText}
                    </p>
                    <div className="flex flex-wrap gap-4 text-on-surface-variant">
                      <span>
                        رقم الإيداع:{" "}
                        <strong
                          dir="ltr"
                          className="font-mono text-on-surface"
                          title={rec.id}
                        >
                          {rec.depositNumber ? `#${rec.depositNumber}` : rec.id}
                        </strong>
                      </span>
                      {rec.transactionReference && (
                        <span>
                          المرجع:{" "}
                          <strong className="font-mono text-on-surface">
                            {rec.transactionReference}
                          </strong>
                        </span>
                      )}
                      {rec.internalNotes && (
                        <span>
                          ملاحظة:{" "}
                          <strong className="text-on-surface">
                            {rec.internalNotes}
                          </strong>
                        </span>
                      )}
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
