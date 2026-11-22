"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminPageSkeleton } from "@/components/admin/AdminStateFeedback";
import {
  fetchAdminLoyaltyTiersApi,
  type ApiLoyaltyTier,
} from "@/lib/api/admin-loyalty";
import {
  addAdminCustomerNoteApi,
  addAdminCustomerRestrictionApi,
  AdminCustomersApiError,
  createAdminCustomerApi,
  customerRoleLabels,
  customerStatusLabels,
  deleteAdminCustomerNoteApi,
  deleteAdminCustomerSegmentApi,
  fetchAdminCustomerDetailApi,
  fetchAdminCustomersApi,
  fetchAdminCustomerSegmentsApi,
  orderStatusLabels,
  regenerateAdminCustomerApiTokenApi,
  restrictionLabels,
  saveAdminCustomerSegmentApi,
  segmentTypeLabels,
  toggleAdminCustomerRestrictionApi,
  updateAdminCustomerApi,
  updateAdminCustomerApiSettingsApi,
  updateAdminCustomerRoleTierApi,
  updateAdminCustomerStatusApi,
  updateAdminCustomerWholesaleApi,
} from "@/lib/api/admin-customers";
import { fetchAdminProductsApi } from "@/lib/api/admin-products";
import type {
  CustomerPagination,
  CustomerRecord,
  CustomerRole,
  CustomerSegment,
  CustomerStats,
  CustomerStatus,
  CustomerTier,
  RestrictionType,
  SegmentFeatureType,
  WholesaleProductDiscount,
} from "@/lib/types/customers";

type CustomersMode =
  | "all"
  | "segments"
  | "restrictions"
  | "notes"
  | "activity";

const money = (v: number, currency = "EGP") =>
  `${Number(v || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currency === "EGP" ? "ج.م" : currency}`;

const formatDate = (v?: string | null) => {
  if (!v) return "—";
  try {
    return new Intl.DateTimeFormat("ar-EG", {
      dateStyle: "medium",
      timeZone: "UTC",
    }).format(new Date(v));
  } catch {
    return v;
  }
};

function getStatusBadgeClass(s: CustomerStatus): string {
  switch (s) {
    case "active":
      return "bg-tertiary/15 text-tertiary border-tertiary/30";
    case "restricted":
      return "bg-primary-container/15 text-primary-container border-primary-container/35";
    case "suspended":
      return "bg-secondary/15 text-secondary border-secondary/35";
    default:
      return "bg-error/15 text-error border-error/35";
  }
}

function getTierBadgeClass(tier: CustomerTier): string {
  switch (tier) {
    case "VIP":
      return "bg-primary-container text-on-primary-container shadow-[0_0_12px_rgba(255,196,0,0.25)]";
    case "GOLD":
      return "bg-primary-container/15 text-primary-container border border-primary-container/35";
    case "SILVER":
      return "bg-secondary/15 text-secondary border border-secondary/30";
    default:
      return "bg-surface-container-highest text-on-surface-variant";
  }
}

function KpiStatCard({
  label,
  value,
  subtext,
  icon,
  tone = "gold",
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon: string;
  tone?: "gold" | "mint" | "purple" | "rose";
}) {
  const styles = {
    gold: {
      iconBg: "bg-primary-container/15 text-primary-container",
      valText: "text-on-surface",
      border: "border-primary-container/25",
    },
    mint: {
      iconBg: "bg-tertiary/15 text-tertiary",
      valText: "text-tertiary",
      border: "border-tertiary/25",
    },
    purple: {
      iconBg: "bg-secondary/15 text-secondary",
      valText: "text-secondary",
      border: "border-secondary/25",
    },
    rose: {
      iconBg: "bg-error/15 text-error",
      valText: "text-error",
      border: "border-error/25",
    },
  }[tone];

  return (
    <div
      className={`rounded-2xl bg-surface-container-low border ${styles.border} p-4 shadow-lg flex flex-col justify-between gap-2 transition-all hover:bg-surface-container`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-label-md text-xs text-on-surface-variant font-bold">
          {label}
        </span>
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${styles.iconBg}`}
        >
          <span className="material-symbols-outlined text-[20px]">{icon}</span>
        </div>
      </div>
      <div>
        <strong
          className={`block font-headline-md text-xl md:text-2xl font-black tabular-nums ${styles.valText}`}
        >
          {value}
        </strong>
        {subtext && (
          <p className="text-[11px] text-on-surface-variant mt-0.5 truncate">
            {subtext}
          </p>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * PRODUCT DISCOUNTS EDITOR SUB-COMPONENT (Used in Segment Modal & Customer Profile)
 * ============================================================================ */
function ProductDiscountsSelector({
  value,
  onChange,
}: {
  value: WholesaleProductDiscount[];
  onChange: (next: WholesaleProductDiscount[]) => void;
}) {
  const [catalog, setCatalog] = useState<Array<{ id: string; name: string }>>(
    []
  );

  useEffect(() => {
    let active = true;
    fetchAdminProductsApi()
      .then((res) => {
        if (active) {
          setCatalog(
            (res.products ?? []).map((p) => ({ id: p.id, name: p.name }))
          );
        }
      })
      .catch(() => {
        // ignore if store products endpoint is unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleProduct = (prod: { id: string; name: string }) => {
    const exists = value.find((x) => x.productId === prod.id);
    if (exists) {
      onChange(value.filter((x) => x.productId !== prod.id));
    } else {
      onChange([
        ...value,
        {
          productId: prod.id,
          productName: prod.name,
          discountPercent: 10,
        },
      ]);
    }
  };

  const updatePercent = (productId: string, pct: number) => {
    const clamped = Math.max(0, Math.min(90, Number(pct) || 0));
    onChange(
      value.map((x) =>
        x.productId === productId ? { ...x, discountPercent: clamped } : x
      )
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-on-surface">
          تحديد المنتجات ونسبة الخصم المخصصة لكل منتج (%):
        </span>
        <span className="text-[11px] text-primary-container font-bold">
          {value.length} منتجات محددة
        </span>
      </div>

      <div className="max-h-52 overflow-y-auto rounded-2xl bg-surface-container-lowest border border-surface-container-highest p-2.5 space-y-2">
        {catalog.map((prod) => {
          const selectedItem = value.find((x) => x.productId === prod.id);
          const isChecked = Boolean(selectedItem);

          return (
            <div
              key={prod.id}
              className={`rounded-xl p-2.5 border flex flex-wrap items-center justify-between gap-2 transition-colors ${
                isChecked
                  ? "bg-primary-container/10 border-primary-container/40"
                  : "bg-surface-container border-surface-container-highest/40"
              }`}
            >
              <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-[180px]">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleProduct(prod)}
                  className="w-4 h-4 accent-primary-container cursor-pointer"
                />
                <span className="text-xs font-bold text-on-surface">
                  {prod.name}
                </span>
              </label>

              {isChecked && selectedItem && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-on-surface-variant">
                    نسبة الخصم:
                  </span>
                  <div className="relative flex items-center">
                    <input
                      type="number"
                      min="1"
                      max="90"
                      value={selectedItem.discountPercent}
                      onChange={(e) =>
                        updatePercent(prod.id, Number(e.target.value))
                      }
                      className="w-16 h-8 px-2 rounded-lg bg-surface-container-lowest border border-primary-container/50 text-center font-mono text-xs font-black text-primary-container"
                    />
                    <span className="mr-1 font-mono text-xs font-black text-tertiary">
                      %
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
 * CUSTOMER PROFILE DETAILS VIEW
 * ============================================================================ */
function CustomerDetailsView({
  id,
  onBack,
  syncing,
  onRefresh,
  notify,
  tick,
  onMutate,
}: {
  id: string;
  onBack: () => void;
  syncing: boolean;
  onRefresh: () => void;
  notify: (type: "success" | "error", text: string) => void;
  tick: number;
  onMutate: () => void;
}) {
  const [c, setC] = useState<CustomerRecord | null>(null);
  const [orders, setOrders] = useState<Array<Record<string, unknown>>>([]);
  const [deposits, setDeposits] = useState<Array<Record<string, unknown>>>([]);
  const [transactions, setTransactions] = useState<
    Array<Record<string, unknown>>
  >([]);
  const [allSegments, setAllSegments] = useState<CustomerSegment[]>([]);
  const [loyaltyTiers, setLoyaltyTiers] = useState<ApiLoyaltyTier[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(true);
  const [revealedToken, setRevealedToken] = useState<string | null>(null);

  const [note, setNote] = useState("");
  const [confirmStatus, setConfirmStatus] = useState<CustomerStatus | null>(
    null
  );
  const [restrictType, setRestrictType] = useState<RestrictionType>("orders");
  const [restrictReason, setRestrictReason] = useState("");

  // Wholesale Form State inside Customer Profile
  const [wholesalePct, setWholesalePct] = useState(0);
  const [customDiscounts, setCustomDiscounts] = useState<
    WholesaleProductDiscount[]
  >([]);

  const loadDetail = useCallback(async () => {
    setLoadingDetail(true);
    try {
      const [detail, segs, tiers] = await Promise.all([
        fetchAdminCustomerDetailApi(id),
        fetchAdminCustomerSegmentsApi().catch(() => []),
        fetchAdminLoyaltyTiersApi().catch(() => []),
      ]);
      setC(detail.customer);
      setOrders(detail.orders ?? []);
      setDeposits(detail.deposits ?? []);
      setTransactions(detail.transactions ?? []);
      setAllSegments(segs);
      setLoyaltyTiers(tiers);
    } catch (err) {
      setC(null);
      notify(
        "error",
        err instanceof AdminCustomersApiError || err instanceof Error
          ? err.message
          : "تعذر تحميل ملف العميل من الخادم."
      );
    } finally {
      setLoadingDetail(false);
    }
  }, [id, notify]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail, tick]);

  useEffect(() => {
    if (c) {
      setWholesalePct(c.wholesaleDiscountPercent ?? 0);
      setCustomDiscounts(c.customProductDiscounts || []);
    }
  }, [c]);

  if (loadingDetail && !c) {
    return <AdminPageSkeleton variant="detail" />;
  }

  if (!c) {
    return (
      <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 p-10 text-center space-y-3">
        <span className="material-symbols-outlined text-[42px] text-primary-container">
          person_off
        </span>
        <h2 className="font-headline-md text-lg font-black text-on-surface">
          العميل غير موجود
        </h2>
        <p className="text-xs text-on-surface-variant">
          {syncing
            ? "جاري تحميل بيانات العميل..."
            : `لم يتم العثور على سجل العميل (${id}).`}
        </p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black cursor-pointer"
        >
          <span>العودة لقائمة العملاء</span>
        </button>
      </div>
    );
  }

  const act = [
    ...transactions.map((t) => ({
      id: `tx-${String(t.id ?? Math.random())}`,
      description: `${String(t.description ?? "حركة مالية")} (${Number(t.amount ?? 0).toFixed(2)})`,
      createdAt: String(t.createdAt ?? ""),
      module: "المحفظة والحركات",
    })),
    ...deposits.map((d) => ({
      id: `dep-${String(d.id ?? Math.random())}`,
      description: `إيداع ${Number(d.amount ?? 0).toFixed(2)} (${String(d.paymentMethod ?? "")}) - ${String(d.status ?? "")}`,
      createdAt: String(d.createdAt ?? ""),
      module: "الإيداعات",
    })),
  ];
  const effectiveDiscounts = c.customProductDiscounts || [];

  const mutateStatus = async (status: CustomerStatus) => {
    try {
      await updateAdminCustomerStatusApi(c.id, status);
      notify(
        "success",
        `تم تحديث حالة حساب العميل إلى (${customerStatusLabels[status]})`
      );
      await loadDetail();
      onMutate();
    } catch (err) {
      notify(
        "error",
        err instanceof AdminCustomersApiError || err instanceof Error
          ? err.message
          : "تعذر تحديث حالة الحساب."
      );
    }
  };

  const toggleCustomerSegment = async (segId: string) => {
    const currentIds = c.segmentIds || [];
    const nextIds = currentIds.includes(segId)
      ? currentIds.filter((x) => x !== segId)
      : [...currentIds, segId];

    try {
      await updateAdminCustomerWholesaleApi(c.id, {
        segmentIds: nextIds,
      });
      await loadDetail();
      onMutate();
      notify("success", "تم تحديث شرائح العميل وتفعيل مزايا الشريحة تلقائياً");
    } catch (err) {
      notify(
        "error",
        err instanceof AdminCustomersApiError || err instanceof Error
          ? err.message
          : "تعذر تحديث شرائح العميل."
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Profile Header */}
      <div className="rounded-3xl bg-surface-container-low border border-primary-container/25 p-5 md:p-6 shadow-2xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-surface-container-high border border-primary-container/30 flex items-center justify-center text-primary-container font-headline-md text-xl font-black shrink-0">
            {c.displayName.slice(0, 1)}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onBack}
                className="text-xs text-on-surface-variant hover:text-primary-container cursor-pointer"
              >
                إدارة العملاء
              </button>
              <span className="text-xs text-on-surface-variant">/</span>
              <span className="font-mono text-xs font-bold text-primary-container">
                {c.id}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${getTierBadgeClass(c.tier)}`}
              >
                {c.tier}
              </span>
              {c.apiSettings?.apiEnabled && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#00d66c]/15 border border-[#00d66c]/40 text-[#00d66c] text-[10px] font-black">
                  <span className="material-symbols-outlined text-[13px]">
                    api
                  </span>
                  <span>API TOKEN مفعل</span>
                </span>
              )}
              {c.kycVerified && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-tertiary/15 text-tertiary text-[10px] font-bold">
                  <span className="material-symbols-outlined text-[13px]">
                    verified
                  </span>
                  <span>موثق الهوية</span>
                </span>
              )}
            </div>
            <h1 className="mt-1 font-headline-lg text-xl md:text-2xl font-black text-on-surface">
              {c.displayName}
            </h1>
            <p className="text-xs text-on-surface-variant mt-0.5">
              {c.email} · {c.phone} · آخر نشاط {formatDate(c.lastLoginAt)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/admin/wallet/${c.id}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-tertiary/15 border border-tertiary/35 text-xs font-bold text-tertiary hover:bg-tertiary/25"
          >
            <span className="material-symbols-outlined text-[17px]">
              account_balance_wallet
            </span>
            <span>فتح محفظة العميل</span>
          </a>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-surface-container-high border border-surface-container-highest text-xs font-bold text-on-surface hover:border-primary-container/40 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px]">
              arrow_forward
            </span>
            <span>العودة للعملاء</span>
          </button>
        </div>
      </div>

      {/* Customer KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <KpiStatCard
          label="إجمالي الطلبات"
          value={c.totalOrders}
          icon="shopping_bag"
          tone="gold"
        />
        <KpiStatCard
          label="الطلبات المكتملة"
          value={c.completedOrders}
          icon="task_alt"
          tone="mint"
        />
        <KpiStatCard
          label="خصم تاجر الجملة"
          value={`${c.wholesaleDiscountPercent || 0}%`}
          subtext={`${effectiveDiscounts.length} منتجات بخصم مخصص`}
          icon="percent"
          tone="purple"
        />
        <KpiStatCard
          label="إجمالي الإنفاق"
          value={money(c.totalSpending, c.currency)}
          icon="payments"
          tone="gold"
        />
        <KpiStatCard
          label="رصيد المحفظة الحالي"
          value={money(c.walletBalance, c.currency)}
          icon="account_balance_wallet"
          tone="mint"
        />
      </div>

      {/* ======================================================================
       * NEW SECTION: API TOKEN GATEWAY & WHOLESALE PRODUCT DISCOUNTS
       * ====================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Right Side (6 cols): Simple API Toggle & Regenerate Token Card */}
        <div className="lg:col-span-6 rounded-3xl bg-[#070617] border border-white/10 p-6 space-y-5 shadow-2xl flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-headline-lg text-2xl font-black text-white">
                  API
                </h2>
                <p className="font-headline-sm text-sm font-bold text-on-surface-variant mt-0.5">
                  تفعيل بوابة الـ API وتوليد الـ API TOKEN لحساب العميل
                </p>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-black border ${
                  c.apiSettings?.apiEnabled
                    ? "bg-[#00d66c]/15 border-[#00d66c]/40 text-[#00d66c]"
                    : "bg-surface-container-high border-white/10 text-on-surface-variant"
                }`}
              >
                {c.apiSettings?.apiEnabled ? "مفعل للعميل" : "غير مفعل"}
              </span>
            </div>

            {/* API TOKEN Pill */}
            <div className="space-y-2">
              <span className="font-mono text-xs font-black text-[#b4b2c5] uppercase block">
                API TOKEN
              </span>

              {c.apiSettings?.apiEnabled &&
              (revealedToken || c.apiSettings?.maskedApiToken) ? (
                <button
                  type="button"
                  onClick={() => {
                    if (revealedToken) {
                      void navigator.clipboard.writeText(revealedToken);
                      notify("success", "تم نسخ API TOKEN إلى الحافظة");
                    } else {
                      notify(
                        "error",
                        "التوكن محمي ومقنع. اضغط على «توليد توكن جديد» لعرض ونسخ توكن جديد."
                      );
                    }
                  }}
                  dir="ltr"
                  className="w-full sm:w-auto inline-flex items-center gap-2 rounded-full border border-[#00d66c] bg-[#00d66c]/10 hover:bg-[#00d66c]/20 px-4 py-2 text-[#00d66c] font-mono text-xs font-semibold cursor-pointer overflow-x-auto"
                >
                  <span className="material-symbols-outlined text-[16px] shrink-0">
                    content_copy
                  </span>
                  <span className="truncate">
                    {revealedToken ?? c.apiSettings?.maskedApiToken}
                  </span>
                </button>
              ) : (
                <div className="rounded-2xl bg-[#16152b] border border-white/10 p-3.5 text-xs text-on-surface-variant">
                  بوابة الـ API غير مفعلة لهذا العميل حالياً. اضغط على زر التفعيل
                  أدناه لإتاحة التوكن في ملفه الشخصي.
                </div>
              )}
            </div>
          </div>

          {/* Two Action Buttons: Activate/Deactivate & Generate New Token */}
          <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-white/10">
            <button
              type="button"
              onClick={async () => {
                try {
                  await updateAdminCustomerApiSettingsApi(c.id, {
                    apiEnabled: !c.apiSettings?.apiEnabled,
                  });
                  await loadDetail();
                  onMutate();
                  notify(
                    "success",
                    !c.apiSettings?.apiEnabled
                      ? "تم تفعيل الـ API عند العميل بنجاح"
                      : "تم إيقاف الـ API لهذا العميل"
                  );
                } catch (err) {
                  notify(
                    "error",
                    err instanceof AdminCustomersApiError || err instanceof Error
                      ? err.message
                      : "تعذر تحديث إعدادات الـ API."
                  );
                }
              }}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black cursor-pointer transition-all ${
                c.apiSettings?.apiEnabled
                  ? "bg-error/15 border border-error/40 text-error hover:bg-error/25"
                  : "bg-[#00d66c] text-[#051b11] hover:brightness-110 shadow-[0_6px_20px_rgba(0,214,108,0.3)]"
              }`}
            >
              <span className="material-symbols-outlined text-[17px]">
                {c.apiSettings?.apiEnabled ? "toggle_off" : "toggle_on"}
              </span>
              <span>
                {c.apiSettings?.apiEnabled
                  ? "إيقاف API عند العميل"
                  : "تفعيل API عند العميل"}
              </span>
            </button>

            <button
              type="button"
              onClick={async () => {
                try {
                  const res = await regenerateAdminCustomerApiTokenApi(c.id);
                  setRevealedToken(res.token);
                  await loadDetail();
                  onMutate();
                  notify("success", "تم توليد API TOKEN جديد للعميل بنجاح");
                } catch (err) {
                  notify(
                    "error",
                    err instanceof AdminCustomersApiError || err instanceof Error
                      ? err.message
                      : "تعذر توليد التوكن."
                  );
                }
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black hover:brightness-105 cursor-pointer shadow-[0_0_15px_rgba(255,196,0,0.25)]"
            >
              <span className="material-symbols-outlined text-[17px]">
                autorenew
              </span>
              <span>توليد توكن جديد</span>
            </button>
          </div>
        </div>

        {/* Left Side (6 cols): Wholesale Segments & Product Percentage Discounts */}
        <div className="lg:col-span-6 rounded-3xl bg-surface-container-low border border-primary-container/30 p-6 space-y-5 shadow-2xl flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-headline-sm text-base font-black text-on-surface flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary-container text-[20px]">
                    sell
                  </span>
                  <span>شرائح العميل وخصومات تاجر الجملة على المنتجات (%)</span>
                </h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  اختر الشرائح الممنوحة للمستخدم وحدد نسبة الخصم المئوية على
                  المنتجات
                </p>
              </div>
            </div>

            {/* Segment Assignment Pills */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-on-surface-variant block">
                الشرائح الممنوحة لهذا المستخدم (اضغط للتفعيل أو الإلغاء):
              </span>
              <div className="flex flex-wrap gap-2">
                {allSegments.map((seg) => {
                  const isAssigned = (c.segmentIds || []).includes(seg.id);
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => toggleCustomerSegment(seg.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                        isAssigned
                          ? "bg-primary-container text-on-primary-container border-primary-container shadow-[0_0_12px_rgba(255,196,0,0.25)]"
                          : "bg-surface-container border-surface-container-highest text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[15px]">
                        {isAssigned ? "check_circle" : "add_circle"}
                      </span>
                      <span>{seg.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* General Wholesale Discount Input */}
            <div className="rounded-2xl bg-surface-container border border-surface-container-highest/60 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-on-surface block">
                  نسبة خصم تاجر الجملة العام (%)
                </span>
                <span className="text-[11px] text-on-surface-variant">
                  تُطبق تلقائياً على المنتجات غير المحدد لها نسبة خاصة أدناه
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="0"
                  max="90"
                  value={wholesalePct}
                  onChange={(e) => setWholesalePct(Number(e.target.value))}
                  className="w-20 h-10 px-3 rounded-xl bg-surface-container-lowest border border-primary-container/50 text-center font-mono text-sm font-black text-primary-container"
                />
                <span className="font-mono text-sm font-black text-tertiary">
                  %
                </span>
              </div>
            </div>

            {/* Product-by-Product Discount Selector */}
            <ProductDiscountsSelector
              value={customDiscounts}
              onChange={setCustomDiscounts}
            />
          </div>

          <div className="pt-3 border-t border-surface-container-highest/40 flex justify-end">
            <button
              type="button"
              onClick={async () => {
                try {
                  await updateAdminCustomerWholesaleApi(c.id, {
                    wholesaleDiscountPercent: wholesalePct,
                    customProductDiscounts: customDiscounts,
                  });
                  await loadDetail();
                  onMutate();
                  notify(
                    "success",
                    "تم حفظ نسب خصم تاجر الجملة والمنتجات المحددة للعميل بنجاح"
                  );
                } catch (err) {
                  notify(
                    "error",
                    err instanceof AdminCustomersApiError || err instanceof Error
                      ? err.message
                      : "تعذر حفظ خصومات الجملة."
                  );
                }
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black shadow-[0_0_18px_rgba(255,196,0,0.25)] cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]">
                save
              </span>
              <span>حفظ خصومات المنتجات لتاجر الجملة</span>
            </button>
          </div>
        </div>
      </div>

      {/* Two-Column Overview & Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Right Column (7 cols): Account Info, Status Controls & Restrictions */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-headline-sm text-base font-black text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-primary-container text-[20px]">
                  badge
                </span>
                <span>نظرة عامة على الحساب والصلاحيات</span>
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold ${getStatusBadgeClass(c.status)}`}
              >
                {customerStatusLabels[c.status]}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                ["البريد الإلكتروني", c.email],
                ["رقم الهاتف", c.phone],
                ["نوع الحساب", customerRoleLabels[c.role]],
                ["مستوى الولاء", c.tier || "بدون مستوى"],
                ["تاريخ التسجيل", formatDate(c.registeredAt)],
                ["الوسوم التصنيفية", c.tags.join(" ، ") || "لا توجد"],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="rounded-2xl bg-surface-container border border-surface-container-highest/50 p-3"
                >
                  <p className="text-[11px] text-on-surface-variant">{label}</p>
                  <p className="mt-1 font-bold text-on-surface break-words">
                    {val}
                  </p>
                </div>
              ))}
            </div>

            {/* Quick Classification Controls */}
            <div className="rounded-2xl bg-surface-container/60 border border-surface-container-highest/50 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-on-surface-variant font-bold">
                  تغيير الفئة والمستوى:
                </span>
                <select
                  aria-label="فئة وشريحة العميل"
                  value={c.segmentIds[0] || "BASE_CUSTOMER"}
                  onChange={async (e) => {
                    const nextVal = e.target.value;
                    try {
                      await updateAdminCustomerWholesaleApi(c.id, {
                        segmentIds:
                          nextVal === "BASE_CUSTOMER" ? [] : [nextVal],
                      });
                      await loadDetail();
                      onMutate();
                      notify("success", "تم تحديث شريحة العميل");
                    } catch (err) {
                      notify(
                        "error",
                        err instanceof AdminCustomersApiError || err instanceof Error
                          ? err.message
                          : "تعذر تحديث شريحة العميل."
                      );
                    }
                  }}
                  className="h-9 px-2.5 rounded-xl bg-surface-container-lowest border border-surface-container-highest text-xs font-bold text-on-surface"
                >
                  <option value="BASE_CUSTOMER">عميل متجر</option>
                  {allSegments.map((seg) => (
                    <option key={seg.id} value={seg.id}>
                      {seg.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="مستوى الولاء"
                  value={c.tier}
                  onChange={async (e) => {
                    try {
                      await updateAdminCustomerRoleTierApi(
                        c.id,
                        c.role,
                        e.target.value
                      );
                      await loadDetail();
                      onMutate();
                      notify("success", "تم تحديث مستوى الولاء للعميل");
                    } catch (err) {
                      notify(
                        "error",
                        err instanceof AdminCustomersApiError || err instanceof Error
                          ? err.message
                          : "تعذر تحديث مستوى الولاء."
                      );
                    }
                  }}
                  className="h-9 px-2.5 rounded-xl bg-surface-container-lowest border border-surface-container-highest text-xs font-bold text-primary-container"
                >
                  <option value="">بدون مستوى</option>
                  {loyaltyTiers.map((t) => (
                    <option key={t.id} value={t.nameEn || t.nameAr}>
                      {t.nameAr}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={async () => {
                  try {
                    await updateAdminCustomerApi(c.id, {
                      kycVerified: !c.kycVerified,
                    });
                    await loadDetail();
                    onMutate();
                    notify(
                      "success",
                      !c.kycVerified
                        ? "تم توثيق هوية العميل (KYC Verified)"
                        : "تم إلغاء شارة توثيق الهوية"
                    );
                  } catch (err) {
                    notify(
                      "error",
                      err instanceof AdminCustomersApiError ||
                        err instanceof Error
                        ? err.message
                        : "تعذر تحديث حالة التوثيق."
                    );
                  }
                }}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                  c.kycVerified
                    ? "bg-tertiary/15 border-tertiary/30 text-tertiary"
                    : "bg-surface-container-high border-surface-container-highest text-on-surface-variant"
                }`}
              >
                {c.kycVerified ? "✓ موثق الهوية (KYC)" : "توثيق الهوية (KYC)"}
              </button>
            </div>

            {/* Status Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-surface-container-highest/40">
              {c.status !== "active" && (
                <button
                  type="button"
                  onClick={() => mutateStatus("active")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-tertiary text-on-tertiary px-4 py-2 text-xs font-black cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    check_circle
                  </span>
                  <span>تفعيل الحساب</span>
                </button>
              )}
              {c.status !== "suspended" && (
                <button
                  type="button"
                  onClick={() => setConfirmStatus("suspended")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-primary-container/35 bg-primary-container/15 px-4 py-2 text-xs font-bold text-primary-container hover:bg-primary-container/25 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    pause_circle
                  </span>
                  <span>إيقاف مؤقت</span>
                </button>
              )}
              {c.status !== "banned" && (
                <button
                  type="button"
                  onClick={() => setConfirmStatus("banned")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-error/35 bg-error/15 px-4 py-2 text-xs font-bold text-error hover:bg-error/25 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    block
                  </span>
                  <span>حظر الحساب نهائياً</span>
                </button>
              )}
            </div>
          </div>

          {/* Restrictions Management Card */}
          <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 p-5 space-y-4 shadow-xl">
            <h2 className="font-headline-sm text-base font-black text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary-container text-[20px]">
                gpp_maybe
              </span>
              <span>فرض قيد جزئي أو إدارة قيود الحساب</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)_auto] gap-2.5">
              <select
                aria-label="نوع القيد"
                value={restrictType}
                onChange={(e) =>
                  setRestrictType(e.target.value as RestrictionType)
                }
                className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-xs font-bold text-on-surface"
              >
                {Object.entries(restrictionLabels).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={restrictReason}
                onChange={(e) => setRestrictReason(e.target.value)}
                placeholder="اكتب سبب فرض القيد الإداري..."
                className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-xs text-on-surface placeholder:text-on-surface-variant"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!restrictReason.trim()) {
                    notify("error", "يرجى كتابة سبب القيد أولاً");
                    return;
                  }
                  try {
                    await addAdminCustomerRestrictionApi(
                      c.id,
                      restrictType,
                      restrictReason
                    );
                    setRestrictReason("");
                    await loadDetail();
                    onMutate();
                    notify("success", "تم فرض القيد على حساب العميل بنجاح");
                  } catch (err) {
                    notify(
                      "error",
                      err instanceof AdminCustomersApiError || err instanceof Error
                        ? err.message
                        : "تعذر فرض القيد."
                    );
                  }
                }}
                className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black cursor-pointer"
              >
                فرض القيد
              </button>
            </div>

            {c.restrictions.length > 0 ? (
              <div className="space-y-2 pt-1">
                {c.restrictions.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-surface-container border border-surface-container-highest/60 p-3.5 text-xs"
                  >
                    <div>
                      <span className="font-bold text-primary-container">
                        {restrictionLabels[r.type]}
                      </span>
                      <p className="mt-0.5 text-on-surface">{r.reason}</p>
                      <span className="text-[10px] text-on-surface-variant">
                        {r.createdBy} · {formatDate(r.createdAt)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await toggleAdminCustomerRestrictionApi(c.id, r.id);
                          await loadDetail();
                          onMutate();
                          notify(
                            "success",
                            r.active
                              ? "تم رفع القيد عن العميل"
                              : "تم إعادة تفعيل القيد"
                          );
                        } catch (err) {
                          notify(
                            "error",
                            err instanceof AdminCustomersApiError ||
                              err instanceof Error
                              ? err.message
                              : "تعذر تعديل القيد."
                          );
                        }
                      }}
                      className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer ${
                        r.active
                          ? "bg-tertiary/15 border-tertiary/35 text-tertiary"
                          : "bg-surface-container-high border-surface-container-highest text-on-surface-variant"
                      }`}
                    >
                      {r.active ? "رفع القيد" : "إعادة تفعيل"}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-on-surface-variant">
                لا توجد قيود مفروضة على هذا العميل حالياً.
              </p>
            )}
          </div>
        </div>

        {/* Left Column (5 cols): Internal Notes */}
        <div className="lg:col-span-5 rounded-3xl bg-surface-container-low border border-surface-container-highest/50 p-5 space-y-4 shadow-xl flex flex-col justify-between">
          <div className="space-y-4">
            <h2 className="font-headline-sm text-base font-black text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary-container text-[20px]">
                sticky_note_2
              </span>
              <span>الملاحظات الإدارية الداخلية</span>
            </h2>

            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="اكتب ملاحظة داخلية لفريق الإدارة والمراجعة المالية (لا تظهر للعميل)..."
              className="w-full rounded-2xl bg-surface-container border border-surface-container-highest p-3.5 text-xs text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary-container"
            />
            <button
              type="button"
              onClick={async () => {
                if (!note.trim()) {
                  notify("error", "يرجى كتابة نص الملاحظة أولاً");
                  return;
                }
                try {
                  await addAdminCustomerNoteApi(c.id, note);
                  setNote("");
                  await loadDetail();
                  onMutate();
                  notify("success", "تم حفظ الملاحظة الإدارية في سجل العميل");
                } catch (err) {
                  notify(
                    "error",
                    err instanceof AdminCustomersApiError || err instanceof Error
                      ? err.message
                      : "تعذر حفظ الملاحظة."
                  );
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]">
                note_add
              </span>
              <span>حفظ الملاحظة</span>
            </button>

            <div className="space-y-2.5 pt-2">
              {c.notes.length > 0 ? (
                c.notes.map((n) => (
                  <div
                    key={n.id}
                    className="flex items-start justify-between gap-2 rounded-2xl bg-surface-container border border-surface-container-highest/60 p-3.5 text-xs"
                  >
                    <div className="space-y-1">
                      <p className="text-on-surface leading-relaxed">
                        {n.content}
                      </p>
                      <p className="text-[10px] text-on-surface-variant">
                        {n.author} · {formatDate(n.createdAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteAdminCustomerNoteApi(c.id, n.id);
                          await loadDetail();
                          onMutate();
                          notify("success", "تم حذف الملاحظة");
                        } catch (err) {
                          notify(
                            "error",
                            err instanceof AdminCustomersApiError ||
                              err instanceof Error
                              ? err.message
                              : "تعذر حذف الملاحظة."
                          );
                        }
                      }}
                      className="p-1.5 rounded-lg text-error hover:bg-error/15 cursor-pointer shrink-0"
                      aria-label="حذف الملاحظة"
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        delete
                      </span>
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-xs text-on-surface-variant">
                  لا توجد ملاحظات داخلية مسجلة لهذا العميل.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Customer Orders Section */}
      <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 overflow-hidden shadow-xl">
        <div className="p-5 border-b border-surface-container-highest/40 flex items-center justify-between">
          <div>
            <h2 className="font-headline-sm text-base font-black text-on-surface">
              طلبات العميل المسجلة
            </h2>
            <p className="text-xs text-on-surface-variant">
              سجل الطلبات المباشر المرتبط بحساب العميل
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-surface-container-high text-xs font-bold text-primary-container">
            {orders.length} طلبات
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-right text-xs">
            <thead>
              <tr className="border-b border-surface-container-highest/40 bg-surface-container/60 text-on-surface-variant">
                <th className="px-4 py-3.5 font-bold">رقم الطلب</th>
                <th className="px-4 py-3.5 font-bold">المنتج والباقة</th>
                <th className="px-4 py-3.5 font-bold">المبلغ</th>
                <th className="px-4 py-3.5 font-bold">طريقة التنفيذ</th>
                <th className="px-4 py-3.5 font-bold">الحالة</th>
                <th className="px-4 py-3.5 font-bold">التاريخ</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const oid = String(o.id ?? "");
                const orderNum = String(o.orderNumber ?? oid);
                const statusStr = String(o.status ?? "");
                return (
                  <tr
                    key={oid}
                    className="border-b border-surface-container-highest/25 hover:bg-surface-container/40"
                  >
                    <td className="px-4 py-3.5 font-mono font-bold text-primary-container">
                      <a href={`/admin/orders/${oid}`} className="hover:underline">
                        {orderNum}
                      </a>
                    </td>
                    <td className="px-4 py-3.5">
                      <strong className="block text-on-surface">
                        {String(o.productName ?? "")}
                      </strong>
                      <span className="text-[11px] text-on-surface-variant">
                        {String(o.packageName ?? "")}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-black text-on-surface">
                      {money(
                        Number(o.finalPrice ?? 0),
                        String(o.currency ?? c.currency)
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-on-surface-variant">
                      {String(o.fulfillmentMethod ?? "تنفيذ يدوي")}
                    </td>
                    <td className="px-4 py-3.5 font-bold text-tertiary">
                      {orderStatusLabels[statusStr] || statusStr}
                    </td>
                    <td className="px-4 py-3.5 text-on-surface-variant">
                      {formatDate(String(o.createdAt ?? ""))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {orders.length === 0 && (
            <div className="p-8 text-center text-xs text-on-surface-variant">
              لا توجد طلبات مسجلة في العرض الحالي لهذا العميل.
            </div>
          )}
        </div>
      </div>

      {/* Customer Activity Timeline */}
      <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 p-5 space-y-4 shadow-xl">
        <h2 className="font-headline-sm text-base font-black text-on-surface flex items-center gap-2">
          <span className="material-symbols-outlined text-primary-container text-[20px]">
            history
          </span>
          <span>سجل النشاط والحركات</span>
        </h2>
        <div className="divide-y divide-surface-container-highest/30">
          {act.map((a) => (
            <div key={a.id} className="flex items-start gap-3 py-3 text-xs">
              <span className="mt-1.5 w-2 h-2 rounded-full bg-primary-container shrink-0" />
              <div>
                <p className="text-on-surface font-semibold">{a.description}</p>
                <p className="mt-0.5 text-[11px] text-on-surface-variant">
                  {formatDate(a.createdAt)} · {a.module}
                </p>
              </div>
            </div>
          ))}
          {act.length === 0 && (
            <p className="text-xs text-on-surface-variant py-2">
              لا توجد أنشطة مسجلة لهذا العميل.
            </p>
          )}
        </div>
      </div>

      {/* Confirm Status Dialog */}
      {confirmStatus && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-primary-container/30 bg-surface-container-low p-6 space-y-4 shadow-2xl">
            <h3 className="font-headline-md text-base font-black text-on-surface">
              تأكيد تغيير حالة الحساب
            </h3>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              هل أنت متأكد من تغيير حالة حساب العميل ({c.displayName}) إلى{" "}
              <strong className="text-primary-container">
                {customerStatusLabels[confirmStatus]}
              </strong>
              ؟ سيؤثر هذا الإجراء فوراً على صلاحيات العميل داخل المتجر.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmStatus(null)}
                className="px-4 py-2 rounded-xl bg-surface-container-high text-xs font-bold text-on-surface-variant cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  mutateStatus(confirmStatus);
                  setConfirmStatus(null);
                }}
                className="px-4 py-2 rounded-xl bg-error text-on-error text-xs font-black cursor-pointer"
              >
                تأكيد التغيير
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * SEGMENTS VIEW (With API & Wholesale Product Discount Configuration)
 * ============================================================================ */
function SegmentsView({
  refreshTick,
  onRefresh,
  notify,
  customersCount,
}: {
  refreshTick: number;
  onRefresh: () => void;
  notify: (type: "success" | "error", text: string) => void;
  customersCount: number;
}) {
  const [editing, setEditing] = useState<CustomerSegment | null>(null);
  const [list, setList] = useState<CustomerSegment[]>([]);

  useEffect(() => {
    let active = true;
    fetchAdminCustomerSegmentsApi()
      .then((segs) => {
        if (active) setList(segs);
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, [refreshTick]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-headline-md text-lg font-black text-on-surface">
            شرائح العملاء وبوابات الربط البرمجي (API & Wholesale Segments)
          </h2>
          <p className="text-xs text-on-surface-variant">
            إنشاء شرائح `API` (تمنح العميل API Token خاص بحسابه) وشرائح `تجار
            جملة API` (مع تحديد نسبة الخصم المئوية على المنتجات)
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing({
              id: "",
              name: "",
              description: "",
              status: "active",
              segmentType: "wholesale_api",
              enableApiAccess: true,
              defaultDiscountPercent: 10,
              productDiscounts: [
                {
                  productId: "pubg-global",
                  productName: "ببجي موبايل جلوبال (PUBG Mobile Global)",
                  discountPercent: 10,
                },
              ],
              minSpending: 0,
              statusFilter: "active",
              roleFilter: "all",
              criteria: "",
              count: 0,
              createdAt: "",
            })
          }
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black cursor-pointer shadow-[0_0_18px_rgba(255,196,0,0.25)]"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          <span>إضافة شريحة عملاء جديدة</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KpiStatCard
          label="إجمالي الشرائح"
          value={list.length}
          icon="pie_chart"
          tone="gold"
        />
        <KpiStatCard
          label="شرائح API وتجار الجملة"
          value={
            list.filter(
              (s) => s.enableApiAccess || s.segmentType.includes("wholesale")
            ).length
          }
          icon="api"
          tone="mint"
        />
        <KpiStatCard
          label="إجمالي العملاء المشمولين"
          value={customersCount}
          icon="group"
          tone="purple"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {list.map((s) => (
          <div
            key={s.id}
            className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 p-5 space-y-3.5 shadow-xl flex flex-col justify-between"
          >
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="font-headline-sm text-base font-black text-on-surface">
                    {s.name}
                  </h3>
                </div>
                <div className="flex items-center gap-1.5">
                  {s.enableApiAccess && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#00d66c]/15 border border-[#00d66c]/40 text-[#00d66c] text-[10px] font-black">
                      API TOKEN
                    </span>
                  )}
                  {s.defaultDiscountPercent > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 border border-primary-container/35 text-primary-container text-[10px] font-black">
                      خصم جملة {s.defaultDiscountPercent}%
                    </span>
                  )}
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                      s.status === "active"
                        ? "bg-tertiary/15 text-tertiary border-tertiary/30"
                        : "bg-surface-container-highest text-on-surface-variant"
                    }`}
                  >
                    {s.status === "active" ? "نشطة" : "معطلة"}
                  </span>
                </div>
              </div>

              <p className="text-xs text-on-surface-variant leading-relaxed">
                {s.description}
              </p>

              {/* Product Discounts Pills if configured */}
              {s.productDiscounts && s.productDiscounts.length > 0 && (
                <div className="pt-1 flex flex-wrap gap-1.5">
                  {s.productDiscounts.map((pd) => (
                    <span
                      key={pd.productId}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-surface-container border border-surface-container-highest text-[10px] font-bold text-on-surface"
                    >
                      <span>{pd.productName}</span>
                      <strong className="text-[#00d66c] font-mono">
                        -{pd.discountPercent}%
                      </strong>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-surface-container-highest/40 flex items-center justify-between text-xs">
              <span className="text-on-surface-variant font-mono text-[11px]">
                {s.criteria}
              </span>
              <div className="flex items-center gap-3">
                <strong className="text-primary-container font-black">
                  {s.count} عميل
                </strong>
                <button
                  type="button"
                  onClick={() => setEditing(s)}
                  className="text-on-surface-variant hover:text-primary-container cursor-pointer font-bold"
                >
                  تعديل
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteAdminCustomerSegmentApi(s.id);
                      onRefresh();
                      notify("success", "تم حذف الشريحة");
                    } catch (err) {
                      notify(
                        "error",
                        err instanceof AdminCustomersApiError || err instanceof Error
                          ? err.message
                          : "تعذر حذف الشريحة."
                      );
                    }
                  }}
                  className="text-error hover:underline cursor-pointer font-bold"
                >
                  حذف
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Segment Modal (With API Token & Wholesale Product Discounts %) */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm overflow-y-auto"
          onMouseDown={(e) => e.target === e.currentTarget && setEditing(null)}
        >
          <div className="my-auto max-h-[92vh] overflow-y-auto w-full max-w-2xl rounded-3xl border border-primary-container/30 bg-[#121026] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-headline-md text-lg font-black text-white">
                {editing.id ? "تعديل شريحة العملاء" : "إضافة شريحة عملاء جديدة"}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-on-surface-variant hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="font-bold text-on-surface-variant">
                    اسم الشريحة *
                  </span>
                  <input
                    type="text"
                    placeholder="مثال: تجار جملة API أو شريحة API"
                    value={editing.name}
                    onChange={(e) =>
                      setEditing({ ...editing, name: e.target.value })
                    }
                    className="w-full h-10 px-3.5 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="font-bold text-on-surface-variant">
                    نوع وميزة الشريحة *
                  </span>
                  <select
                    value={editing.segmentType || "standard"}
                    onChange={(e) => {
                      const nextType = e.target.value as SegmentFeatureType;
                      const enablesApi =
                        nextType === "api" || nextType === "wholesale_api";
                      setEditing({
                        ...editing,
                        segmentType: nextType,
                        enableApiAccess: enablesApi,
                        defaultDiscountPercent:
                          nextType === "wholesale" ||
                          nextType === "wholesale_api"
                            ? editing.defaultDiscountPercent || 10
                            : 0,
                      });
                    }}
                    className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest font-bold text-primary-container"
                  >
                    {Object.entries(segmentTypeLabels).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="font-bold text-on-surface-variant">الوصف</span>
                <textarea
                  rows={2}
                  value={editing.description}
                  onChange={(e) =>
                    setEditing({ ...editing, description: e.target.value })
                  }
                  placeholder="وصف مزايا الشريحة وصلاحيات الـ API أو خصومات الجملة..."
                  className="w-full p-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="font-bold text-on-surface-variant">
                  حالة العميل
                </span>
                <select
                  value={editing.statusFilter || "active"}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      statusFilter: e.target.value as CustomerStatus | "all",
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
                >
                  <option value="all">جميع الحالات</option>
                  {Object.entries(customerStatusLabels).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>

              {/* API Access Feature Toggle */}
              <div className="rounded-2xl bg-[#070617] border border-[#00d66c]/40 p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-[#00d66c] block text-xs sm:text-sm">
                    تفعيل بوابة الربط البرمجي (API TOKEN) لعملاء هذه الشريحة
                  </span>
                  <span className="text-[11px] text-on-surface-variant">
                    عند التفعيل، يحصل كل مستخدم في هذه الشريحة على صفحة API
                    خاصة به وتوكن (40-char Hex Token) وإعدادات IPs و Webhook
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(editing.enableApiAccess)}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      enableApiAccess: e.target.checked,
                    })
                  }
                  className="w-5 h-5 accent-[#00d66c] cursor-pointer shrink-0"
                />
              </div>

              {/* Wholesale Discounts Configuration */}
              {(editing.segmentType === "wholesale" ||
                editing.segmentType === "wholesale_api" ||
                editing.defaultDiscountPercent > 0) && (
                <div className="rounded-2xl bg-surface-container border border-primary-container/35 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-primary-container block text-xs sm:text-sm">
                        إعدادات خصم تاجر الجملة على المنتجات (%)
                      </span>
                      <span className="text-[11px] text-on-surface-variant">
                        حدد نسبة الخصم العام أو خصص نسبة مئوية لكل منتج يحدده
                        المسؤول
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-on-surface">
                        خصم الجملة العام:
                      </span>
                      <input
                        type="number"
                        min="0"
                        max="90"
                        value={editing.defaultDiscountPercent ?? 0}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            defaultDiscountPercent: Number(e.target.value),
                          })
                        }
                        className="w-16 h-9 px-2 rounded-xl bg-surface-container-lowest border border-primary-container text-center font-mono text-xs font-black text-primary-container"
                      />
                      <span className="font-mono text-xs font-black text-tertiary">
                        %
                      </span>
                    </div>
                  </div>

                  <ProductDiscountsSelector
                    value={editing.productDiscounts || []}
                    onChange={(nextDiscounts) =>
                      setEditing({
                        ...editing,
                        productDiscounts: nextDiscounts,
                      })
                    }
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2.5 rounded-xl bg-surface-container-high text-xs font-bold text-on-surface-variant cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!editing.name.trim()) {
                    notify("error", "يرجى إدخال اسم الشريحة");
                    return;
                  }
                  const featureParts: string[] = [];
                  if (editing.enableApiAccess) featureParts.push("API Token");
                  if (editing.defaultDiscountPercent > 0) {
                    featureParts.push(
                      `خصم جملة ${editing.defaultDiscountPercent}%`
                    );
                  }
                  if ((editing.productDiscounts || []).length > 0) {
                    featureParts.push(
                      `${editing.productDiscounts.length} منتجات مخصصة`
                    );
                  }
                  const criteria = `${
                    featureParts.length > 0
                      ? `ميزة: ${featureParts.join(" + ")} · `
                      : ""
                  }الإنفاق >= ${editing.minSpending ?? 0} ج.م · الحالة = ${
                    editing.statusFilter && editing.statusFilter !== "all"
                      ? customerStatusLabels[
                          editing.statusFilter as CustomerStatus
                        ] || editing.statusFilter
                      : "الكل"
                  }`;
                  try {
                    await saveAdminCustomerSegmentApi({ ...editing, criteria });
                    setEditing(null);
                    onRefresh();
                    notify(
                      "success",
                      "تم حفظ الشريحة وتفعيل التوكن والخصومات لعملائها بنجاح"
                    );
                  } catch (err) {
                    notify(
                      "error",
                      err instanceof AdminCustomersApiError || err instanceof Error
                        ? err.message
                        : "تعذر حفظ الشريحة."
                    );
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black cursor-pointer shadow-[0_0_15px_rgba(255,196,0,0.3)]"
              >
                حفظ الشريحة
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * CENTRALIZED OPERATIONS VIEW (Restrictions / Notes / Activity)
 * ============================================================================ */
function OperationsView({
  kind,
  customers,
  onRefresh,
  notify,
}: {
  kind: "restrictions" | "notes" | "activity";
  customers: CustomerRecord[];
  onRefresh: () => void;
  notify: (type: "success" | "error", text: string) => void;
}) {
  const [selectedCustomerId, setSelectedCustomerId] = useState(
    customers[0]?.id || ""
  );
  const [restrictionType, setRestrictionType] =
    useState<RestrictionType>("orders");
  const [textValue, setTextValue] = useState("");

  const restrictionsData = useMemo(
    () =>
      customers.flatMap((c) =>
        (c.restrictions || []).map((r) => ({
          ...r,
          customerId: c.id,
          customerName: c.displayName,
        }))
      ),
    [customers]
  );

  const notesData = useMemo(
    () =>
      customers.flatMap((c) =>
        (c.notes || []).map((n) => ({
          ...n,
          customerId: c.id,
          customerName: c.displayName,
        }))
      ),
    [customers]
  );

  const activityData = useMemo(
    () =>
      customers.map((c) => ({
        id: `act-${c.id}`,
        customerId: c.customerCode || c.id,
        customerName: c.displayName,
        description: `رصيد المحفظة: ${c.walletBalance} · إجمالي الطلبات: ${c.totalOrders}`,
        module: "ملف العميل",
        createdAt: c.lastLoginAt || c.registeredAt,
      })),
    [customers]
  );

  return (
    <div className="space-y-5">
      {kind === "restrictions" && (
        <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 p-5 space-y-3 shadow-xl">
          <h3 className="font-headline-sm text-sm font-black text-primary-container flex items-center gap-2">
            <span className="material-symbols-outlined text-[19px]">
              gpp_maybe
            </span>
            <span>فرض قيد جديد على عميل</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-[220px_200px_minmax(0,1fr)_auto] gap-2.5 text-xs">
            <select
              aria-label="العميل"
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.displayName} ({c.id})
                </option>
              ))}
            </select>
            <select
              aria-label="نوع القيد"
              value={restrictionType}
              onChange={(e) =>
                setRestrictionType(e.target.value as RestrictionType)
              }
              className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
            >
              {Object.entries(restrictionLabels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={textValue}
              onChange={(e) => setTextValue(e.target.value)}
              placeholder="اكتب سبب القيد..."
              className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
            />
            <button
              type="button"
              onClick={async () => {
                if (!selectedCustomerId || !textValue.trim()) {
                  notify("error", "يرجى اختيار العميل وكتابة سبب القيد");
                  return;
                }
                try {
                  await addAdminCustomerRestrictionApi(
                    selectedCustomerId,
                    restrictionType,
                    textValue
                  );
                  setTextValue("");
                  onRefresh();
                  notify("success", "تم فرض القيد وحفظه بنجاح");
                } catch (err) {
                  notify(
                    "error",
                    err instanceof AdminCustomersApiError || err instanceof Error
                      ? err.message
                      : "تعذر فرض القيد."
                  );
                }
              }}
              className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-black cursor-pointer"
            >
              إضافة قيد
            </button>
          </div>
        </div>
      )}

      {kind === "notes" && (
        <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 p-5 space-y-3 shadow-xl">
          <h3 className="font-headline-sm text-sm font-black text-primary-container flex items-center gap-2">
            <span className="material-symbols-outlined text-[19px]">
              note_add
            </span>
            <span>إضافة ملاحظة إدارية لعميل</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-[240px_minmax(0,1fr)_auto] gap-2.5 text-xs">
            <select
              aria-label="العميل"
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.displayName} ({c.id})
                </option>
              ))}
            </select>
            <input
              type="text"
              value={textValue}
              onChange={(e) => setTextValue(e.target.value)}
              placeholder="اكتب الملاحظة الإدارية..."
              className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
            />
            <button
              type="button"
              onClick={async () => {
                if (!selectedCustomerId || !textValue.trim()) {
                  notify("error", "يرجى اختيار العميل وكتابة الملاحظة");
                  return;
                }
                try {
                  await addAdminCustomerNoteApi(selectedCustomerId, textValue);
                  setTextValue("");
                  onRefresh();
                  notify("success", "تم حفظ الملاحظة الإدارية");
                } catch (err) {
                  notify(
                    "error",
                    err instanceof AdminCustomersApiError || err instanceof Error
                      ? err.message
                      : "تعذر حفظ الملاحظة."
                  );
                }
              }}
              className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-black cursor-pointer"
            >
              حفظ الملاحظة
            </button>
          </div>
        </div>
      )}

      <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 divide-y divide-surface-container-highest/30 overflow-hidden shadow-xl">
        {kind === "restrictions" &&
          restrictionsData.map((item) => (
            <div
              key={item.id}
              className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div>
                <strong className="text-on-surface">{item.customerName}</strong>
                <span className="mr-2 font-mono text-[11px] text-primary-container">
                  ({item.customerId})
                </span>
                <p className="mt-1 text-on-surface-variant">{item.reason}</p>
                <span className="text-[10px] text-on-surface-variant">
                  {formatDate(item.createdAt)} · {item.createdBy}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-full bg-primary-container/15 text-primary-container text-[10px] font-bold">
                  {restrictionLabels[item.type]}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await toggleAdminCustomerRestrictionApi(
                        item.customerId,
                        item.id
                      );
                      onRefresh();
                      notify(
                        "success",
                        item.active ? "تم رفع القيد" : "تم إعادة تفعيل القيد"
                      );
                    } catch (err) {
                      notify(
                        "error",
                        err instanceof AdminCustomersApiError ||
                          err instanceof Error
                          ? err.message
                          : "تعذر تعديل القيد."
                      );
                    }
                  }}
                  className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer ${
                    item.active
                      ? "bg-tertiary/15 border-tertiary/30 text-tertiary"
                      : "bg-surface-container-high border-surface-container-highest text-on-surface-variant"
                  }`}
                >
                  {item.active ? "رفع القيد" : "تفعيل"}
                </button>
              </div>
            </div>
          ))}

        {kind === "notes" &&
          notesData.map((item) => (
            <div
              key={item.id}
              className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div>
                <strong className="text-on-surface">{item.customerName}</strong>
                <span className="mr-2 font-mono text-[11px] text-primary-container">
                  ({item.customerId})
                </span>
                <p className="mt-1 text-on-surface">{item.content}</p>
                <span className="text-[10px] text-on-surface-variant">
                  {formatDate(item.createdAt)} · {item.author}
                </span>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteAdminCustomerNoteApi(item.customerId, item.id);
                    onRefresh();
                    notify("success", "تم حذف الملاحظة");
                  } catch (err) {
                    notify(
                      "error",
                      err instanceof AdminCustomersApiError || err instanceof Error
                        ? err.message
                        : "تعذر حذف الملاحظة."
                    );
                  }
                }}
                className="p-2 rounded-xl bg-error/15 text-error hover:bg-error/25 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px]">
                  delete
                </span>
              </button>
            </div>
          ))}

        {kind === "activity" &&
          activityData.map((item) => (
            <div
              key={item.id}
              className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-start gap-2.5">
                <span className="mt-1.5 w-2 h-2 rounded-full bg-primary-container shrink-0" />
                <div>
                  <strong className="text-on-surface">
                    {item.customerName}
                  </strong>
                  <span className="mr-2 font-mono text-[11px] text-primary-container">
                    ({item.customerId})
                  </span>
                  <p className="mt-0.5 text-on-surface-variant">
                    {item.description}
                  </p>
                </div>
              </div>
              <div className="text-left">
                <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-[10px] font-bold text-on-surface-variant">
                  {item.module}
                </span>
                <p className="mt-1 text-[10px] text-on-surface-variant">
                  {formatDate(item.createdAt)}
                </p>
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}

/* ============================================================================
 * MAIN CUSTOMERS MANAGEMENT COMPONENT
 * ============================================================================ */
export default function CustomersManagement({
  detailId,
  mode = "all",
}: {
  detailId?: string;
  mode?: CustomersMode;
}) {
  const router = useRouter();
  const [activeMode, setActiveMode] = useState<CustomersMode>(mode);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    detailId || null
  );
  const [tick, setTick] = useState(0);
  const [initialLoading, setInitialLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // Filters & Sorting
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<CustomerStatus | "all">(
    "all"
  );
  const [roleFilter, setRoleFilter] = useState<CustomerRole | "all">("all");
  const [sortBy, setSortBy] = useState<
    "newest" | "spending_desc" | "balance_desc" | "orders_desc"
  >("spending_desc");

  // Add New Customer Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerEmail, setNewCustomerEmail] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerRole, setNewCustomerRole] =
    useState<CustomerRole>("CUSTOMER");
  const [newCustomerTier, setNewCustomerTier] = useState<CustomerTier>("");
  const [modalLoyaltyTiers, setModalLoyaltyTiers] = useState<ApiLoyaltyTier[]>(
    []
  );
  const [newCustomerBalance, setNewCustomerBalance] = useState("0");
  const [newCustomerKyc, setNewCustomerKyc] = useState(true);
  const [newCustomerEnableApi, setNewCustomerEnableApi] = useState(true);
  const [newCustomerDiscountPct, setNewCustomerDiscountPct] = useState("10");

  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [stats, setStats] = useState<CustomerStats>({
    total: 0,
    active: 0,
    restricted: 0,
    vipCount: 0,
    newCustomersCount: 0,
    spending: 0,
    totalBalances: 0,
  });
  const [pagination, setPagination] = useState<CustomerPagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [page, setPage] = useState(1);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const notify = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    void fetchAdminLoyaltyTiersApi()
      .then((tiers) => setModalLoyaltyTiers(tiers))
      .catch(() => {});
  }, []);

  const syncAll = useCallback(async () => {
    setSyncing(true);
    setErrorMessage(null);
    try {
      const res = await fetchAdminCustomersApi({
        search: query.trim() || undefined,
        status: statusFilter,
        role: roleFilter,
        sortBy: sortBy === "newest" ? "createdAt" : "createdAt",
        sortDir: "desc",
        page,
        limit: 20,
      });
      setCustomers(res.customers);
      setStats(res.stats);
      setPagination(res.pagination);
    } catch (err) {
      setErrorMessage(
        err instanceof AdminCustomersApiError || err instanceof Error
          ? err.message
          : "تعذر تحميل قائمة العملاء من الخادم."
      );
    } finally {
      setSyncing(false);
      setInitialLoading(false);
    }
  }, [query, statusFilter, roleFilter, sortBy, page]);

  useEffect(() => {
    void syncAll();
  }, [syncAll, tick]);

  useEffect(() => {
    if (detailId) setSelectedCustomerId(detailId);
  }, [detailId]);

  const items = useMemo(() => {
    const list = [...customers];
    return list.sort((a, b) => {
      if (sortBy === "spending_desc") return b.totalSpending - a.totalSpending;
      if (sortBy === "balance_desc") return b.walletBalance - a.walletBalance;
      if (sortBy === "orders_desc") return b.totalOrders - a.totalOrders;
      return b.registeredAt.localeCompare(a.registeredAt);
    });
  }, [customers, sortBy]);

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomerName.trim() || !newCustomerPhone.trim()) {
      notify("error", "يرجى إدخال اسم العميل ورقم الهاتف");
      return;
    }

    try {
      const { customer: created } = await createAdminCustomerApi({
        displayName: newCustomerName,
        email:
          newCustomerEmail.trim() ||
          `user.${Date.now().toString().slice(-4)}@roknrawqan.com`,
        phone: newCustomerPhone,
        role: newCustomerRole,
        tier: newCustomerTier,
        initialBalance: Number(newCustomerBalance) || 0,
      });

      if (newCustomerEnableApi) {
        await regenerateAdminCustomerApiTokenApi(created.id).catch(() => null);
      }

      setNewCustomerName("");
      setNewCustomerEmail("");
      setNewCustomerPhone("");
      setNewCustomerBalance("0");
      setCreateModalOpen(false);
      setTick((t) => t + 1);
      notify(
        "success",
        `تم إنشاء حساب العميل (${created.displayName}) بنجاح`
      );
    } catch (err) {
      notify(
        "error",
        err instanceof AdminCustomersApiError || err instanceof Error
          ? err.message
          : "تعذر إنشاء حساب العميل."
      );
    }
  };

  if (initialLoading) {
    return (
      <AdminPageSkeleton variant={selectedCustomerId ? "detail" : "table"} />
    );
  }

  if (selectedCustomerId) {
    return (
      <div className="space-y-6">
        {toast && (
          <div
            className={`fixed bottom-5 left-5 z-[120] flex items-center gap-2.5 px-4 py-3 rounded-2xl border shadow-2xl text-xs font-bold ${
              toast.type === "success"
                ? "bg-surface-container-high border-tertiary/40 text-tertiary"
                : "bg-surface-container-high border-error/40 text-error"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              {toast.type === "success" ? "check_circle" : "error"}
            </span>
            <span>{toast.text}</span>
          </div>
        )}
        <CustomerDetailsView
          id={selectedCustomerId}
          syncing={syncing}
          onRefresh={() => void syncAll()}
          notify={notify}
          tick={tick}
          onMutate={() => setTick((t) => t + 1)}
          onBack={() => {
            if (detailId) {
              router.push("/admin/customers");
            } else {
              setSelectedCustomerId(null);
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed bottom-5 left-5 z-[120] flex items-center gap-2.5 px-4 py-3 rounded-2xl border shadow-2xl text-xs font-bold ${
            toast.type === "success"
              ? "bg-surface-container-high border-tertiary/40 text-tertiary"
              : "bg-surface-container-high border-error/40 text-error"
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">
            {toast.type === "success" ? "check_circle" : "error"}
          </span>
          <span>{toast.text}</span>
        </div>
      )}

      {/* Top Navigation & Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              {
                id: "all",
                label: `جميع العملاء (${stats.total})`,
                icon: "group",
              },
              {
                id: "segments",
                label: "شرائح العملاء (API & تجار الجملة)",
                icon: "api",
              },
              {
                id: "restrictions",
                label: `القيود والحظر (${stats.restricted})`,
                icon: "gpp_maybe",
              },
              {
                id: "notes",
                label: "الملاحظات الإدارية",
                icon: "sticky_note_2",
              },
              {
                id: "activity",
                label: "سجل النشاط الموحد",
                icon: "history",
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveMode(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeMode === tab.id
                  ? "bg-primary-container text-on-primary-container shadow-[0_0_15px_rgba(255,196,0,0.25)]"
                  : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">
                {tab.icon}
              </span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container text-on-primary-container text-xs font-black shadow-[0_0_18px_rgba(255,196,0,0.25)] hover:brightness-105 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">
              person_add
            </span>
            <span>إضافة عميل / تاجر جملة API</span>
          </button>
        </div>
      </div>

      {activeMode === "segments" && (
        <SegmentsView
          refreshTick={tick}
          onRefresh={() => setTick((t) => t + 1)}
          notify={notify}
          customersCount={stats.total}
        />
      )}

      {(activeMode === "restrictions" ||
        activeMode === "notes" ||
        activeMode === "activity") && (
        <OperationsView
          kind={activeMode}
          customers={customers}
          onRefresh={() => setTick((t) => t + 1)}
          notify={notify}
        />
      )}

      {errorMessage && activeMode === "all" && (
        <div className="p-4 rounded-2xl bg-error-container/25 border border-error/40 flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-error">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => void syncAll()}
            className="px-3.5 py-1.5 rounded-xl bg-error text-on-error cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {activeMode === "all" && (
        <>
          {/* Header Banner */}
          <div className="rounded-3xl bg-gradient-to-l from-surface-container-high via-surface-container-low to-surface-container-lowest border border-primary-container/25 p-5 md:p-6 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-container/15 border border-primary-container/30 text-primary-container text-[11px] font-bold">
                  <span className="material-symbols-outlined text-[15px]">
                    api
                  </span>
                  <span>
                    مركز إدارة المستخدمين، تجار الجملة، وبوابة الربط البرمجي
                    (API Token)
                  </span>
                </span>
                <h1 className="mt-1.5 font-headline-lg text-xl md:text-2xl font-black text-on-surface">
                  إدارة العملاء وتجار الجملة (API) — ركن روقان ستور
                </h1>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  تخصيص شرائح الـ API وتوليد الـ `API TOKEN` لكل مستخدم، وتحديد
                  نسب الخصم المئوية لتجار الجملة على منتجات المتجر.
                </p>
              </div>
            </div>
          </div>

          {/* 5 KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
            <KpiStatCard
              label="إجمالي العملاء"
              value={stats.total}
              subtext="حسابات المتجر المسجلة"
              icon="group"
              tone="gold"
            />
            <KpiStatCard
              label="العملاء النشطون"
              value={stats.active}
              subtext="صلاحية شراء وشحن كاملة"
              icon="verified_user"
              tone="mint"
            />
            <KpiStatCard
              label="مستخدمو بوابة API"
              value={customers.filter((c) => c.apiSettings?.apiEnabled).length}
              subtext="لديهم API TOKEN مفعل"
              icon="api"
              tone="mint"
            />
            <KpiStatCard
              label="المقيّدون / الموقوفون"
              value={stats.restricted}
              subtext="تحت المراقبة أو التقييد"
              icon="gpp_maybe"
              tone="rose"
            />
            <KpiStatCard
              label="إجمالي إنفاق العملاء"
              value={money(stats.spending)}
              subtext={`إجمالي الأرصدة: ${money(stats.totalBalances)}`}
              icon="payments"
              tone="gold"
            />
          </div>

          {/* Search & Filters Toolbar */}
          <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-primary-container text-[19px]">
                search
              </span>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ابحث بالاسم، المعرف (CUS-...)، البريد الإلكتروني، رقم الهاتف، أو الوسم..."
                className="w-full h-10 pr-10 pl-3 rounded-xl bg-surface-container text-xs text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary-container"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="تصفية حسب الحالة"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as CustomerStatus | "all")
                }
                className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-xs font-bold text-on-surface"
              >
                <option value="all">كل الحالات</option>
                {Object.entries(customerStatusLabels).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>

              <select
                aria-label="تصفية حسب نوع الحساب"
                value={roleFilter}
                onChange={(e) =>
                  setRoleFilter(e.target.value as CustomerRole | "all")
                }
                className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-xs font-bold text-on-surface"
              >
                <option value="all">كل أنواع الحسابات</option>
                <option value="CUSTOMER">عميل متجر</option>
                <option value="WHOLESALE">تاجر جملة / موزع</option>
                <option value="VIP">عضو روقان VIP</option>
              </select>

              <select
                aria-label="الترتيب"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as
                      | "newest"
                      | "spending_desc"
                      | "balance_desc"
                      | "orders_desc"
                  )
                }
                className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-xs font-bold text-on-surface"
              >
                <option value="spending_desc">الأعلى إنفاقاً</option>
                <option value="balance_desc">الأعلى رصيد محفظة</option>
                <option value="orders_desc">الأكثر طلبات</option>
                <option value="newest">الأحدث تسجيلاً</option>
              </select>
            </div>
          </div>

          {/* Desktop Customers Table */}
          <div className="hidden md:block rounded-3xl bg-surface-container-low border border-surface-container-highest/50 overflow-hidden shadow-2xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1060px] text-right text-xs">
                <thead>
                  <tr className="border-b border-surface-container-highest/40 bg-surface-container/60 text-on-surface-variant">
                    <th className="px-4 py-3.5 font-bold">العميل</th>
                    <th className="px-4 py-3.5 font-bold">المعرف والفئة</th>
                    <th className="px-4 py-3.5 font-bold">
                      بوابة API وخصم الجملة
                    </th>
                    <th className="px-4 py-3.5 font-bold">الطلبات</th>
                    <th className="px-4 py-3.5 font-bold">إجمالي الإنفاق</th>
                    <th className="px-4 py-3.5 font-bold">رصيد المحفظة</th>
                    <th className="px-4 py-3.5 font-bold">الحالة</th>
                    <th className="px-4 py-3.5 font-bold">الإجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((c: CustomerRecord) => {
                    const effectiveDiscounts = c.customProductDiscounts || [];
                    return (
                      <tr
                        key={c.id}
                        className="border-b border-surface-container-highest/25 hover:bg-surface-container/50 transition-colors"
                      >
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-surface-container-high border border-primary-container/25 flex items-center justify-center font-headline-sm text-sm font-black text-primary-container shrink-0">
                              {c.displayName.slice(0, 1)}
                            </div>
                            <div>
                              <button
                                type="button"
                                onClick={() => setSelectedCustomerId(c.id)}
                                className="font-bold text-on-surface hover:text-primary-container flex items-center gap-1.5 cursor-pointer"
                              >
                                <span>{c.displayName}</span>
                                {c.kycVerified && (
                                  <span
                                    className="material-symbols-outlined text-tertiary text-[15px]"
                                    title="موثق الهوية"
                                  >
                                    verified
                                  </span>
                                )}
                              </button>
                              <span className="text-[11px] text-on-surface-variant block">
                                {c.email} · {c.phone}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4">
                          <span className="font-mono font-bold text-primary-container block">
                            {c.id}
                          </span>
                          <div className="mt-1 flex items-center gap-1.5">
                            {c.tier ? (
                              <span
                                className={`px-2 py-0.2 rounded text-[9px] font-black ${getTierBadgeClass(c.tier)}`}
                              >
                                {c.tier}
                              </span>
                            ) : (
                              <span className="px-2 py-0.2 rounded text-[9px] font-bold bg-surface-container-highest text-on-surface-variant">
                                بدون مستوى
                              </span>
                            )}
                            <span className="text-[10px] text-on-surface-variant">
                              {customerRoleLabels[c.role]}
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex flex-col items-start gap-1">
                            {c.apiSettings?.apiEnabled ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#00d66c]/15 border border-[#00d66c]/40 text-[#00d66c] font-mono text-[10px] font-black">
                                <span className="material-symbols-outlined text-[13px]">
                                  api
                                </span>
                                <span>
                                  API:{" "}
                                  {c.apiSettings.maskedApiToken ?? "مُهيأ"}
                                </span>
                              </span>
                            ) : (
                              <span className="text-[10px] text-on-surface-variant">
                                بدون شريحة API
                              </span>
                            )}

                            {(c.wholesaleDiscountPercent > 0 ||
                              effectiveDiscounts.length > 0) && (
                              <span className="px-2 py-0.5 rounded-md bg-primary-container/15 text-primary-container text-[10px] font-bold">
                                خصم جملة {c.wholesaleDiscountPercent}% (
                                {effectiveDiscounts.length} منتجات)
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-4">
                          <strong className="font-black text-on-surface block">
                            {c.totalOrders} طلب
                          </strong>
                          <span className="text-[10px] text-tertiary">
                            {c.completedOrders} مكتمل
                          </span>
                        </td>

                        <td className="px-4 py-4 font-black text-on-surface tabular-nums">
                          {money(c.totalSpending, c.currency)}
                        </td>

                        <td className="px-4 py-4">
                          <a
                            href={`/admin/wallet/${c.id}`}
                            className="font-black text-tertiary hover:underline tabular-nums block"
                          >
                            {money(c.walletBalance, c.currency)}
                          </a>
                          <span className="text-[10px] text-on-surface-variant">
                            عرض المحفظة ←
                          </span>
                        </td>

                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${getStatusBadgeClass(c.status)}`}
                          >
                            {customerStatusLabels[c.status]}
                          </span>
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedCustomerId(c.id)}
                              className="inline-flex items-center gap-1 rounded-xl bg-surface-container-high border border-surface-container-highest px-3 py-1.5 text-[11px] font-bold text-on-surface hover:border-primary-container/50 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[15px] text-primary-container">
                                visibility
                              </span>
                              <span>إدارة و API</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {items.length === 0 && (
                <div className="p-10 text-center space-y-2">
                  <span className="material-symbols-outlined text-[38px] text-on-surface-variant">
                    group_off
                  </span>
                  <p className="font-headline-sm text-sm font-bold text-on-surface">
                    لا يوجد عملاء مطابقون للبحث
                  </p>
                </div>
              )}

              {pagination.totalPages > 1 && (
                <div className="p-4 border-t border-surface-container-highest/40 flex items-center justify-between text-xs">
                  <span className="text-on-surface-variant">
                    صفحة {pagination.page} من {pagination.totalPages} (الإجمالي:{" "}
                    {pagination.total})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-xl bg-surface-container-high text-on-surface font-bold cursor-pointer disabled:opacity-40"
                    >
                      السابق
                    </button>
                    <button
                      type="button"
                      disabled={page >= pagination.totalPages}
                      onClick={() =>
                        setPage((p) => Math.min(pagination.totalPages, p + 1))
                      }
                      className="px-3 py-1.5 rounded-xl bg-surface-container-high text-on-surface font-bold cursor-pointer disabled:opacity-40"
                    >
                      التالي
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Mobile Customers Cards */}
          <div className="grid gap-3 md:hidden">
            {items.map((c) => (
              <div
                key={c.id}
                onClick={() => setSelectedCustomerId(c.id)}
                className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-4 space-y-3 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <strong className="text-on-surface font-bold">
                        {c.displayName}
                      </strong>
                      <span
                        className={`px-2 py-0.2 rounded text-[9px] font-black ${getTierBadgeClass(c.tier)}`}
                      >
                        {c.tier}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant font-mono mt-0.5">
                      {c.id} · {c.phone}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${getStatusBadgeClass(c.status)}`}
                  >
                    {customerStatusLabels[c.status]}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-surface-container-highest/30 text-xs">
                  <div>
                    <span className="text-[10px] text-on-surface-variant block">
                      الطلبات
                    </span>
                    <strong className="text-on-surface">{c.totalOrders}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-on-surface-variant block">
                      الإنفاق
                    </span>
                    <strong className="text-primary-container">
                      {money(c.totalSpending, c.currency)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-on-surface-variant block">
                      المحفظة
                    </span>
                    <strong className="text-tertiary">
                      {money(c.walletBalance, c.currency)}
                    </strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Add New Customer / Wholesale API Modal */}
      {createModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onMouseDown={(e) =>
            e.target === e.currentTarget && setCreateModalOpen(false)
          }
        >
          <form
            onSubmit={handleCreateCustomer}
            className="w-full max-w-lg rounded-3xl border border-primary-container/30 bg-surface-container-low p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-surface-container-highest/40 pb-3">
              <h2 className="font-headline-md text-base font-black text-on-surface">
                إضافة حساب عميل أو تاجر جملة API جديد
              </h2>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="block space-y-1.5 sm:col-span-2">
                <span className="font-bold text-on-surface-variant">
                  الاسم الكامل للعميل *
                </span>
                <input
                  type="text"
                  required
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  placeholder="مثال: خالد وليد الشرقاوي"
                  className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="font-bold text-on-surface-variant">
                  رقم الهاتف *
                </span>
                <input
                  type="text"
                  required
                  value={newCustomerPhone}
                  onChange={(e) => setNewCustomerPhone(e.target.value)}
                  placeholder="010xxxxxxxx"
                  className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface font-mono"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="font-bold text-on-surface-variant">
                  البريد الإلكتروني
                </span>
                <input
                  type="email"
                  value={newCustomerEmail}
                  onChange={(e) => setNewCustomerEmail(e.target.value)}
                  placeholder="client@roknrawqan.com"
                  className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="font-bold text-on-surface-variant">
                  نوع الحساب
                </span>
                <select
                  value={newCustomerRole}
                  onChange={(e) =>
                    setNewCustomerRole(e.target.value as CustomerRole)
                  }
                  className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
                >
                  <option value="CUSTOMER">عميل متجر</option>
                  <option value="WHOLESALE">تاجر جملة / موزع</option>
                  <option value="VIP">عضو روقان VIP</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="font-bold text-on-surface-variant">
                  نسبة خصم الجملة العام (%)
                </span>
                <input
                  type="number"
                  min="0"
                  max="90"
                  value={newCustomerDiscountPct}
                  onChange={(e) => setNewCustomerDiscountPct(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-primary-container font-mono font-bold"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="font-bold text-on-surface-variant">
                  رصيد المحفظة الافتتاحي (ج.م)
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={newCustomerBalance}
                  onChange={(e) => setNewCustomerBalance(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="font-bold text-on-surface-variant">
                  مستوى الولاء
                </span>
                <select
                  value={newCustomerTier}
                  onChange={(e) => setNewCustomerTier(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
                >
                  <option value="">بدون مستوى</option>
                  {modalLoyaltyTiers.map((t) => (
                    <option key={t.id} value={t.nameEn || t.nameAr}>
                      {t.nameAr}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-2 pt-2 sm:col-span-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newCustomerEnableApi}
                  onChange={(e) => setNewCustomerEnableApi(e.target.checked)}
                  className="w-4 h-4 accent-[#00d66c]"
                />
                <span className="font-bold text-[#00d66c]">
                  تفعيل شريحة API وتوليد API TOKEN خاص بالحساب فوراً
                </span>
              </label>

              <label className="flex items-center gap-2 sm:col-span-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newCustomerKyc}
                  onChange={(e) => setNewCustomerKyc(e.target.checked)}
                  className="w-4 h-4 accent-primary-container"
                />
                <span className="font-bold text-on-surface">
                  حساب موثق الهوية (KYC Verified)
                </span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-surface-container-high text-xs font-bold text-on-surface-variant cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-primary-container text-on-primary-container text-xs font-black cursor-pointer"
              >
                إنشاء الحساب وتوليد التوكن
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
