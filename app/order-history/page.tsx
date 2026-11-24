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
import { AUTH_INVALIDATED_EVENT } from "@/lib/api/customer-client";
import {
  fetchMyOrdersApi,
  getCustomerOrderStatusAr,
  type CustomerOrderItem,
  type CustomerOrderStatus,
} from "@/lib/api/customer-orders";
import type { DemoUser } from "@/types/store";

type OrderStatusFilter = "all" | "completed" | "in_progress" | "rejected";
type OrderSourceFilter = "all" | "automatic" | "manual";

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
  CustomerOrderStatus,
  { label: string; cls: string }
> = {
  completed: {
    label: "مكتمل",
    cls: "bg-tertiary/15 text-tertiary border-tertiary/30",
  },
  processing: {
    label: "قيد التنفيذ",
    cls: "bg-primary-container/15 text-primary-container border-primary-container/30",
  },
  provider_unknown: {
    label: "قيد التنفيذ",
    cls: "bg-primary-container/15 text-primary-container border-primary-container/30",
  },
  pending_review: {
    label: "قيد المراجعة",
    cls: "bg-secondary/15 text-secondary border-secondary/30",
  },
  needs_admin_review: {
    label: "قيد المراجعة",
    cls: "bg-secondary/15 text-secondary border-secondary/30",
  },
  rejected: {
    label: "فشل واسترجاع الرصيد",
    cls: "bg-error/15 text-error border-error/30",
  },
  failed: {
    label: "فشل واسترجاع الرصيد",
    cls: "bg-error/15 text-error border-error/30",
  },
  cancelled: {
    label: "ملغي",
    cls: "bg-surface-container-high text-on-surface-variant border-surface-container-highest",
  },
  refunded: {
    label: "فشل واسترجاع الرصيد",
    cls: "bg-secondary/15 text-secondary border-secondary/30",
  },
};

export default function OrderHistoryPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sidebarUser, setSidebarUser] = useState<DemoUser | undefined>(
    undefined
  );
  const [orders, setOrders] = useState<CustomerOrderItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<OrderSourceFilter>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastText(msg);
    setTimeout(() => {
      setToastText((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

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
      const items = await fetchMyOrdersApi();
      setOrders(items);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "تعذر تحميل سجل الطلبات."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCopyText = async (value: string) => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(value);
        showToast("تم النسخ إلى الحافظة بنجاح");
      }
    } catch {
      // ignore
    }
  };

  const filteredOrders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return orders.filter((ord) => {
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "completed" && ord.status === "completed") ||
        (statusFilter === "in_progress" &&
          (ord.status === "pending_review" || ord.status === "processing")) ||
        (statusFilter === "rejected" &&
          (ord.status === "rejected" ||
            ord.status === "failed" ||
            ord.status === "cancelled" ||
            ord.status === "refunded"));
      const matchesSource =
        sourceFilter === "all" || ord.fulfillmentMethod === sourceFilter;
      const matchesQuery =
        !query ||
        ord.orderNumber.toLowerCase().includes(query) ||
        ord.productName.toLowerCase().includes(query) ||
        ord.packageName.toLowerCase().includes(query);
      return matchesStatus && matchesSource && matchesQuery;
    });
  }, [orders, searchQuery, statusFilter, sourceFilter]);

  const completedCount = useMemo(
    () => orders.filter((o) => o.status === "completed").length,
    [orders]
  );

  const inProgressCount = useMemo(
    () =>
      orders.filter(
        (o) => o.status === "pending_review" || o.status === "processing"
      ).length,
    [orders]
  );

  return (
    <UserPageLayout user={sidebarUser}>
      {toastText && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-surface-container-high border border-primary-container/40 text-on-surface text-xs font-headline-md shadow-2xl flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-primary-container text-[18px]">
            check_circle
          </span>
          <span>{toastText}</span>
        </div>
      )}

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
            مشترياتي وسجل الطلبات
          </span>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-secondary-container to-surface-container border border-primary-container/40 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(255,196,0,0.2)]">
              <span className="material-symbols-outlined text-primary-container text-[26px]">
                shopping_bag
              </span>
            </div>
            <div>
              <h1 className="font-headline-lg text-2xl md:text-3xl font-extrabold text-on-surface tracking-tight">
                مشترياتي وسجل الطلبات
              </h1>
              <p className="text-xs md:text-sm text-on-surface-variant mt-1">
                تتبع جميع طلبات الشحن والبطاقات الرقمية وحالة تنفيذها أولاً
                بأول.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start md:self-auto">
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              title="تحديث الطلبات"
              className="p-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high border border-secondary-container/40 text-on-surface-variant hover:text-on-surface transition-all cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[20px]">
                refresh
              </span>
            </button>
            <Link
              href={USER_ROUTES.homeUser}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black shadow-[0_0_18px_rgba(255,196,0,0.25)]"
            >
              <span className="material-symbols-outlined text-[18px]">
                storefront
              </span>
              <span>تصفح المتجر</span>
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Summary */}
      {!loading && !loadError && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-4">
            <span className="text-xs text-on-surface-variant">
              إجمالي الطلبات
            </span>
            <strong className="block font-mono text-xl font-black text-on-surface mt-1">
              {orders.length}
            </strong>
          </div>
          <div className="rounded-2xl bg-surface-container-low border border-tertiary/30 p-4">
            <span className="text-xs text-on-surface-variant">
              الطلبات المكتملة
            </span>
            <strong className="block font-mono text-xl font-black text-tertiary mt-1">
              {completedCount}
            </strong>
          </div>
          <div className="rounded-2xl bg-surface-container-low border border-primary-container/30 p-4">
            <span className="text-xs text-on-surface-variant">
              قيد التنفيذ والمراجعة
            </span>
            <strong className="block font-mono text-xl font-black text-primary-container mt-1">
              {inProgressCount}
            </strong>
          </div>
        </div>
      )}

      {/* Filters */}
      {!loading && !loadError && orders.length > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["all", "الكل"],
                ["completed", "المكتملة"],
                ["in_progress", "قيد التنفيذ"],
                ["rejected", "مرفوضة / مستردة"],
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
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث برقم الطلب أو المنتج..."
              className="h-10 px-3.5 rounded-xl bg-surface-container border border-surface-container-highest text-xs text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container"
            />
            <select
              value={sourceFilter}
              onChange={(e) =>
                setSourceFilter(e.target.value as OrderSourceFilter)
              }
              aria-label="تصفية حسب نوع التنفيذ"
              className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-xs text-on-surface focus:outline-none cursor-pointer"
            >
              <option value="all">كل طرق التنفيذ</option>
              <option value="automatic">شحن آلي</option>
              <option value="manual">تنفيذ يدوي</option>
            </select>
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
      ) : orders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-primary-container/30 bg-surface-container-low p-12 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container">
            <span className="material-symbols-outlined text-[34px]">
              shopping_bag
            </span>
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="font-headline-md text-base font-black text-on-surface">
              لا توجد طلبات مسجلة حتى الآن
            </h2>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              عند إتمام أي طلب شراء أو شحن من المتجر، سيظهر هنا مع تفاصيله
              وحالة تنفيذه لحظة بلحظة.
            </p>
          </div>
          <Link
            href={USER_ROUTES.homeUser}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black"
          >
            <span className="material-symbols-outlined text-[18px]">
              storefront
            </span>
            <span>تصفح المتجر</span>
          </Link>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="rounded-2xl bg-surface-container p-10 text-center space-y-2">
          <p className="font-bold text-sm text-on-surface">
            لا توجد طلبات مطابقة لبحثك
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setStatusFilter("all");
              setSourceFilter("all");
            }}
            className="px-4 py-2 rounded-xl bg-primary-container text-on-primary-container text-xs font-bold cursor-pointer"
          >
            عرض جميع الطلبات
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((ord) => {
            const meta = STATUS_META[ord.status] ?? STATUS_META.pending_review;
            const isExpanded = expandedId === ord.id;
            const unit = ord.currency === "EGP" ? "ج.م" : ord.currency;
            return (
              <div
                key={ord.id}
                className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 overflow-hidden shadow-lg"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : ord.id)}
                  className="w-full p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 text-right hover:bg-surface-container/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container shrink-0">
                      <span className="material-symbols-outlined text-[22px]">
                        shopping_bag
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-on-surface">
                          {ord.productName}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${meta.cls}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-on-surface-variant mt-0.5 flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-primary-container font-bold">
                          {ord.orderNumber}
                        </span>
                        {ord.packageName && <span>• {ord.packageName}</span>}
                        <span>
                          • {new Date(ord.createdAt).toLocaleString("ar-EG")}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-left">
                      <strong className="block font-mono text-base font-black text-on-surface">
                        {ord.finalPrice.toLocaleString("en-US")} {unit}
                      </strong>
                      <span className="text-[10px] text-on-surface-variant">
                        الكمية: {ord.quantity} •{" "}
                        {ord.fulfillmentMethod === "automatic"
                          ? "شحن آلي"
                          : "تنفيذ يدوي"}
                      </span>
                    </div>
                    <span className="material-symbols-outlined text-on-surface-variant text-[20px]">
                      {isExpanded ? "expand_less" : "expand_more"}
                    </span>
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-5 pb-5 pt-3 border-t border-surface-container-highest/30 space-y-3 text-xs bg-surface-container/30">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <span className="block text-on-surface-variant text-[11px]">
                          القسم
                        </span>
                        <strong className="text-on-surface">
                          {ord.category}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-on-surface-variant text-[11px]">
                          السعر الأصلي
                        </span>
                        <strong className="font-mono text-on-surface">
                          {ord.originalPrice} {unit}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-on-surface-variant text-[11px]">
                          الخصم
                        </span>
                        <strong className="font-mono text-tertiary">
                          {ord.discount} {unit}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-on-surface-variant text-[11px]">
                          رقم الطلب
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyText(ord.orderNumber)}
                          className="font-mono font-bold text-primary-container hover:underline cursor-pointer"
                        >
                          {ord.orderNumber} (نسخ)
                        </button>
                      </div>
                    </div>

                    {ord.notes.length > 0 && (
                      <div className="rounded-xl bg-surface-container-lowest/70 p-3 space-y-1">
                        <span className="block text-[11px] font-bold text-on-surface-variant">
                          ملاحظات التنفيذ:
                        </span>
                        {ord.notes.map((n, idx) => (
                          <p key={idx} className="text-on-surface">
                            • {n}
                          </p>
                        ))}
                      </div>
                    )}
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
