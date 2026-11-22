"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAdminShell } from "@/components/admin/AdminShellProvider";
import { AdminPageSkeleton } from "@/components/admin/AdminStateFeedback";
import {
  addAdminOrderNoteApi,
  AdminOrdersApiError,
  canTransitionOrder,
  dispatchAdminOrderViaProviderApi,
  EMPTY_ADMIN_ORDER_COUNTS,
  fetchAdminOrderByIdApi,
  fetchAdminOrdersApi,
  FULFILLMENT_METHOD_LABELS,
  ORDER_STATUS_LABELS,
  syncAdminOrderStatusViaProviderApi,
  transitionAdminOrderApi,
} from "@/lib/api/admin-orders";
import type { AdminOrder, AdminOrderStatus } from "@/lib/types/admin-orders";

const STATUS_BADGE_MAP: Record<
  AdminOrderStatus,
  { label: string; className: string; icon: string }
> = {
  pending_review: {
    label: ORDER_STATUS_LABELS.pending_review,
    className:
      "bg-primary-container/15 text-primary-container border border-primary-container/35",
    icon: "pending_actions",
  },
  processing: {
    label: ORDER_STATUS_LABELS.processing,
    className:
      "bg-secondary/15 text-secondary border border-secondary/35",
    icon: "autorenew",
  },
  completed: {
    label: ORDER_STATUS_LABELS.completed,
    className:
      "bg-tertiary/15 text-tertiary border border-tertiary/35",
    icon: "task_alt",
  },
  rejected: {
    label: ORDER_STATUS_LABELS.rejected,
    className:
      "bg-error-container/40 text-error border border-error/40",
    icon: "block",
  },
  failed: {
    label: ORDER_STATUS_LABELS.failed,
    className:
      "bg-error-container/40 text-error border border-error/40",
    icon: "error",
  },
  cancelled: {
    label: ORDER_STATUS_LABELS.cancelled,
    className:
      "bg-surface-container-highest text-on-surface-variant border border-surface-container-highest",
    icon: "cancel",
  },
  refunded: {
    label: ORDER_STATUS_LABELS.refunded,
    className:
      "bg-secondary-container/60 text-secondary border border-secondary/40",
    icon: "currency_exchange",
  },
};

export function OrderStatusBadge({ status }: { status: AdminOrderStatus }) {
  const cfg = STATUS_BADGE_MAP[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-label-sm text-[11px] font-bold whitespace-nowrap ${cfg.className}`}
    >
      <span className="material-symbols-outlined text-[13px]">{cfg.icon}</span>
      <span>{cfg.label}</span>
    </span>
  );
}

export function formatAdminOrderDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const year = date.getUTCFullYear();
  const hour24 = date.getUTCHours();
  const minute = String(date.getUTCMinutes()).padStart(2, "0");
  const period = hour24 >= 12 ? "م" : "ص";
  const hour12 = hour24 % 12 || 12;
  const toArabicDigits = (text: string | number) =>
    String(text).replace(/\d/g, (digit) => "٠١٢٣٤٥٦٧٨٩"[Number(digit)]);
  return `${toArabicDigits(day)}‏/${toArabicDigits(month)}‏/${toArabicDigits(year)}، ${toArabicDigits(hour12)}:${toArabicDigits(minute)} ${period}`;
}

function ActionButton({
  label,
  onClick,
  tone = "gold",
  icon = "check_circle",
  disabled = false,
}: {
  label: string;
  onClick: () => void;
  tone?: "gold" | "mint" | "red" | "muted";
  icon?: string;
  disabled?: boolean;
}) {
  const toneClass =
    tone === "gold"
      ? "bg-primary-container text-on-primary-container shadow-[0_6px_18px_rgba(255,196,0,0.22)] hover:brightness-105"
      : tone === "mint"
        ? "bg-tertiary-container text-on-tertiary-container shadow-[0_6px_18px_rgba(68,232,147,0.22)] hover:brightness-105"
        : tone === "red"
          ? "border border-error/35 bg-error-container/30 text-error hover:bg-error-container/50"
          : "border border-surface-container-highest bg-surface-container-high text-on-surface hover:bg-surface-bright";

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-label-md text-[11px] font-bold transition cursor-pointer disabled:opacity-50 ${toneClass}`}
    >
      <span className="material-symbols-outlined text-[16px]">{icon}</span>
      <span>{label}</span>
    </button>
  );
}

interface ConfirmTransitionModalProps {
  open: boolean;
  orderId: string;
  nextStatus: AdminOrderStatus | null;
  onCancel: () => void;
  onConfirm: () => void;
}

function ConfirmTransitionModal({
  open,
  orderId,
  nextStatus,
  onCancel,
  onConfirm,
}: ConfirmTransitionModalProps) {
  if (!open || !nextStatus) return null;

  const isDestructive =
    nextStatus === "rejected" ||
    nextStatus === "failed" ||
    nextStatus === "cancelled" ||
    nextStatus === "refunded";

  const description =
    nextStatus === "refunded"
      ? `سيتم تغيير حالة الطلب (${orderId}) إلى "مسترد" وإعادة قيمة الطلب كاملة إلى محفظة العميل في ركن روقان ستور. هل تريد المتابعة؟`
      : `سيتم تحديث حالة الطلب (${orderId}) إلى "${ORDER_STATUS_LABELS[nextStatus]}". هل تريد تأكيد الإجراء؟`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-container-lowest/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-surface-container border border-surface-container-highest shadow-2xl overflow-hidden"
      >
        <div className="p-5 border-b border-surface-container-highest/50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                isDestructive
                  ? "bg-error-container/40 text-error"
                  : "bg-primary-container/15 text-primary-container"
              }`}
            >
              <span className="material-symbols-outlined text-[22px]">
                {isDestructive ? "warning" : "verified"}
              </span>
            </div>
            <h3 className="font-bold text-title-md text-on-surface">
              تأكيد تحديث حالة الطلب
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-secondary hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="p-5">
          <p className="text-body-md text-secondary leading-relaxed">
            {description}
          </p>
        </div>

        <div className="p-4 bg-surface-container-low border-t border-surface-container-highest/40 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface font-bold text-label-md hover:bg-surface-bright transition-colors cursor-pointer"
          >
            تراجع
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded-xl font-bold text-label-md transition-colors cursor-pointer ${
              isDestructive
                ? "bg-error text-on-error hover:brightness-105"
                : "bg-primary-container text-on-primary-container hover:brightness-105"
            }`}
          >
            تأكيد الإجراء
          </button>
        </div>
      </div>
    </div>
  );
}

export function OrdersManagement({
  initialStatus,
  initialStatuses,
  title = "جميع الطلبات",
  description = "مركز موحد لمراجعة طلبات شحن الألعاب والتطبيقات والبطاقات الرقمية وإدارة التنفيذ اليدوي والتلقائي (API).",
  detailId,
}: {
  initialStatus?: AdminOrderStatus;
  initialStatuses?: AdminOrderStatus[];
  title?: string;
  description?: string;
  detailId?: string;
}) {
  const router = useRouter();
  const { searchQuery: globalSearchQuery, refreshTick } = useAdminShell();

  const [initialLoading, setInitialLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [allOrders, setAllOrders] = useState<AdminOrder[]>([]);
  const [counts, setCounts] = useState<Record<AdminOrderStatus, number>>({
    ...EMPTY_ADMIN_ORDER_COUNTS,
  });
  const [order, setOrder] = useState<AdminOrder | undefined>(undefined);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<AdminOrderStatus | "all">(
    initialStatus || "all"
  );
  const [methodFilter, setMethodFilter] = useState<
    "all" | "manual" | "automatic"
  >("all");
  const [confirm, setConfirm] = useState<{
    id: string;
    next: AdminOrderStatus;
  } | null>(null);
  const [note, setNote] = useState("");
  const [toast, setToast] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const showToast = useCallback(
    (tone: "success" | "error", text: string) => {
      setToast({ tone, text });
      setTimeout(() => {
        setToast((prev) => (prev?.text === text ? null : prev));
      }, 4000);
    },
    []
  );

  const reload = useCallback(async () => {
    setSyncing(true);
    setErrorMessage(null);
    try {
      if (detailId) {
        const fetched = await fetchAdminOrderByIdApi(detailId);
        setOrder(fetched ?? undefined);
      } else {
        const res = await fetchAdminOrdersApi({
          status: initialStatus,
          statuses: initialStatuses,
        });
        setAllOrders(res.orders);
        setCounts(res.counts);
      }
    } catch (err) {
      setAllOrders([]);
      setCounts({ ...EMPTY_ADMIN_ORDER_COUNTS });
      setOrder(undefined);
      if (err instanceof AdminOrdersApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("تعذر الاتصال بالخادم لتحميل بيانات الطلبات.");
      }
    } finally {
      setSyncing(false);
      setInitialLoading(false);
    }
  }, [detailId, initialStatus, initialStatuses]);

  useEffect(() => {
    void reload();
  }, [reload, refreshTick]);

  const filtered = useMemo(() => {
    const effectiveQuery = (query || globalSearchQuery).trim().toLowerCase();
    return allOrders.filter((item) => {
      if (
        initialStatuses &&
        initialStatuses.length > 0 &&
        !initialStatuses.includes(item.status)
      ) {
        return false;
      }
      if (initialStatus && item.status !== initialStatus) return false;
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (methodFilter !== "all" && item.fulfillmentMethod !== methodFilter) {
        return false;
      }
      if (effectiveQuery) {
        const haystack = `${item.id} ${item.customerName} ${item.customerEmail} ${item.customerPhone} ${item.productName} ${item.packageName || ""} ${item.customerInputs.map((i) => i.value).join(" ")}`.toLowerCase();
        if (!haystack.includes(effectiveQuery)) return false;
      }
      return true;
    });
  }, [
    allOrders,
    query,
    globalSearchQuery,
    statusFilter,
    methodFilter,
    initialStatus,
    initialStatuses,
  ]);

  const mutate = (id: string, next: AdminOrderStatus) => {
    setConfirm({ id, next });
  };

  const confirmMutation = async () => {
    if (!confirm) return;
    const target = confirm;
    setConfirm(null);
    try {
      await transitionAdminOrderApi(target.id, target.next);
      showToast(
        "success",
        target.next === "refunded"
          ? `تم استرداد الطلب ${target.id} وإرجاع المبلغ لمحفظة العميل بنجاح`
          : `تم تحديث حالة الطلب ${target.id} إلى (${ORDER_STATUS_LABELS[target.next]})`
      );
      await reload();
    } catch (err) {
      showToast(
        "error",
        err instanceof AdminOrdersApiError
          ? err.message
          : "تعذر تحديث حالة الطلب. تأكد من توفر خدمة الطلبات في الخادم."
      );
    }
  };

  if (initialLoading) {
    return <AdminPageSkeleton variant={detailId ? "detail" : "table"} />;
  }

  if (detailId) {
    return (
      <>
        {toast && (
          <div
            role="status"
            className={`fixed bottom-6 left-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-2xl backdrop-blur-md border font-label-md text-body-md ${
              toast.tone === "success"
                ? "bg-surface-container-high/95 border-tertiary/40 text-on-surface"
                : "bg-error-container/90 border-error/40 text-on-error-container"
            }`}
          >
            <span
              className={`material-symbols-outlined text-[20px] ${
                toast.tone === "success" ? "text-tertiary" : "text-error"
              }`}
            >
              {toast.tone === "success" ? "check_circle" : "error"}
            </span>
            <span>{toast.text}</span>
          </div>
        )}

        <OrderDetailsView
          order={order}
          syncing={syncing}
          onRefresh={() => {
            void reload();
            showToast("success", "تم تحديث بيانات الطلب من النظام");
          }}
          onBack={() => router.push("/admin/orders")}
          onMutate={mutate}
          note={note}
          setNote={setNote}
          onChanged={() => {
            void reload();
          }}
          showToast={showToast}
        />

        <ConfirmTransitionModal
          open={Boolean(confirm)}
          orderId={confirm?.id ?? ""}
          nextStatus={confirm?.next ?? null}
          onCancel={() => setConfirm(null)}
          onConfirm={confirmMutation}
        />
      </>
    );
  }

  const statusRouteCards: Array<{
    status: AdminOrderStatus;
    href: string;
    icon: string;
    accentClass: string;
  }> = [
    {
      status: "pending_review",
      href: "/admin/orders/review",
      icon: "pending_actions",
      accentClass: "text-primary-container",
    },
    {
      status: "processing",
      href: "/admin/orders/processing",
      icon: "autorenew",
      accentClass: "text-secondary",
    },
    {
      status: "completed",
      href: "/admin/orders/completed",
      icon: "task_alt",
      accentClass: "text-tertiary",
    },
    {
      status: "rejected",
      href: "/admin/orders/failed",
      icon: "block",
      accentClass: "text-error",
    },
    {
      status: "failed",
      href: "/admin/orders/failed",
      icon: "error",
      accentClass: "text-error",
    },
    {
      status: "cancelled",
      href: "/admin/orders/cancelled",
      icon: "cancel",
      accentClass: "text-on-surface-variant",
    },
    {
      status: "refunded",
      href: "/admin/orders/refunded",
      icon: "currency_exchange",
      accentClass: "text-secondary",
    },
  ];

  return (
    <div className="space-y-6 text-on-surface">
      {/* Floating Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-6 left-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-2xl backdrop-blur-md border font-label-md text-body-md ${
            toast.tone === "success"
              ? "bg-surface-container-high/95 border-tertiary/40 text-on-surface"
              : "bg-error-container/90 border-error/40 text-on-error-container"
          }`}
        >
          <span
            className={`material-symbols-outlined text-[20px] ${
              toast.tone === "success" ? "text-tertiary" : "text-error"
            }`}
          >
            {toast.tone === "success" ? "check_circle" : "error"}
          </span>
          <span>{toast.text}</span>
        </div>
      )}

      {/* Top Page Header Banner */}
      <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-space-md bg-surface-container/70 p-space-md rounded-2xl shadow-xl backdrop-blur-xl relative overflow-hidden border border-surface-container-highest/30">
        <div className="absolute -right-16 -top-16 w-48 h-48 rounded-full bg-primary-container/10 blur-3xl pointer-events-none" />
        <div className="flex flex-col gap-space-xs relative z-10">
          <div className="flex items-center gap-2 text-label-sm text-secondary">
            <Link
              href="/admin"
              className="hover:text-primary-container transition-colors"
            >
              الرئيسية
            </Link>
            <span>/</span>
            <Link
              href="/admin/orders"
              className="hover:text-primary-container transition-colors"
            >
              الطلبات
            </Link>
            {title !== "جميع الطلبات" && (
              <>
                <span>/</span>
                <span className="text-primary-container font-bold">
                  {title}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-space-sm flex-wrap mt-1">
            <h1 className="font-headline-md text-headline-md text-on-surface font-extrabold tracking-tight">
              {title}
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary-container font-label-sm text-[11px] font-bold">
              <span className="material-symbols-outlined text-[14px]">
                shopping_bag
              </span>
              <span>{filtered.length} طلب معروض</span>
            </span>
          </div>
          <p className="font-body-md text-body-md text-secondary">
            {description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 relative z-10 shrink-0">
          <Link
            href="/admin/orders/rules"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-surface-container-high text-secondary hover:text-on-surface border border-surface-container-highest/50 font-label-md text-label-md font-bold transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">
              rule_settings
            </span>
            <span>قواعد التنفيذ</span>
          </Link>

          <Link
            href="/admin/orders/queue"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-label-md text-label-md font-bold shadow-[0_0_18px_rgba(255,196,0,0.28)] hover:brightness-105 transition-all"
          >
            <span className="material-symbols-outlined text-[18px]">
              playlist_play
            </span>
            <span>طابور التنفيذ ({counts.pending_review + counts.processing + counts.failed})</span>
          </Link>
        </div>
      </section>

      {/* 7 Status KPI Filter Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {statusRouteCards.map((card) => {
          const isCurrent =
            initialStatus === card.status ||
            (initialStatuses?.includes(card.status) ?? false) ||
            (!initialStatus &&
              !initialStatuses &&
              statusFilter === card.status);

          return (
            <Link
              key={card.status}
              href={card.href}
              className={`group relative overflow-hidden rounded-2xl border p-3.5 transition-all hover:-translate-y-0.5 ${
                isCurrent
                  ? "border-primary-container bg-surface-container-high shadow-[0_0_20px_rgba(255,196,0,0.18)]"
                  : "border-surface-container-highest/40 bg-surface-container-low hover:border-primary-container/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-label-sm text-[11px] font-bold text-secondary group-hover:text-on-surface transition-colors">
                  {ORDER_STATUS_LABELS[card.status]}
                </span>
                <span
                  className={`material-symbols-outlined text-[18px] ${card.accentClass}`}
                >
                  {card.icon}
                </span>
              </div>
              <strong className="mt-2 block font-headline-md text-2xl font-black tabular-nums text-on-surface">
                {counts[card.status]}
              </strong>
            </Link>
          );
        })}
      </div>

      {/* Sub-navigation quick links when on filtered sub-pages */}
      {(initialStatus || initialStatuses) && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-surface-container-low border border-surface-container-highest/40">
          <div className="flex items-center gap-2 text-body-md text-secondary">
            <span className="material-symbols-outlined text-primary-container text-[18px]">
              filter_alt
            </span>
            <span>
              أنت تستعرض حالياً فلتر:{" "}
              <strong className="text-on-surface">{title}</strong>
            </span>
          </div>
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-high text-primary-container font-label-md text-label-md font-bold hover:bg-surface-bright transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">
              list_alt
            </span>
            <span>عرض جميع الطلبات ({allOrders.length})</span>
          </Link>
        </div>
      )}

      {/* Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-error-container/25 border border-error/40 text-error flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-xs font-bold">
            <span className="material-symbols-outlined text-[20px] shrink-0">
              error
            </span>
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => void reload()}
            className="px-4 py-2 rounded-xl bg-error text-on-error font-label-sm text-xs font-bold hover:opacity-90 cursor-pointer shrink-0"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Search & Filters Toolbar */}
      <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-highest/50 flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-secondary text-[20px]">
            search
          </span>
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="البحث برقم الطلب (#ORD)، اسم العميل، الهاتف، المنتج، أو Player ID..."
            className="w-full h-10 pr-10 pl-3 rounded-xl bg-surface-container text-on-surface font-body-md text-body-md placeholder:text-secondary focus:outline-none focus:ring-1 focus:ring-primary-container"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!initialStatus && !initialStatuses && (
            <select
              aria-label="تصفية حسب الحالة"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as AdminOrderStatus | "all")
              }
              className="h-10 px-3.5 rounded-xl bg-surface-container text-on-surface font-label-md text-label-md border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container cursor-pointer"
            >
              <option value="all">كل الحالات ({allOrders.length})</option>
              {Object.entries(ORDER_STATUS_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label} ({counts[key as AdminOrderStatus]})
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="تصفية حسب طريقة التنفيذ"
            value={methodFilter}
            onChange={(event) =>
              setMethodFilter(
                event.target.value as "all" | "manual" | "automatic"
              )
            }
            className="h-10 px-3.5 rounded-xl bg-surface-container text-on-surface font-label-md text-label-md border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container cursor-pointer"
          >
            <option value="all">كل طرق التنفيذ</option>
            <option value="automatic">تنفيذ تلقائي (API)</option>
            <option value="manual">تنفيذ يدوي</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setQuery("");
              setStatusFilter(initialStatus || "all");
              setMethodFilter("all");
            }}
            className="h-10 inline-flex items-center gap-1.5 rounded-xl bg-surface-container-high border border-surface-container-highest px-3.5 font-label-md text-label-md font-bold text-secondary hover:text-on-surface hover:bg-surface-bright transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">
              restart_alt
            </span>
            <span>إعادة ضبط</span>
          </button>
        </div>
      </div>

      {/* Desktop Orders Table */}
      <div className="hidden lg:block rounded-2xl bg-surface-container-low border border-surface-container-highest/50 shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead className="border-b border-surface-container-highest/40 bg-surface-container text-secondary font-label-sm text-label-sm">
              <tr>
                {[
                  "رقم الطلب",
                  "العميل",
                  "المنتج / الخدمة",
                  "الباقة والبيانات",
                  "المبلغ",
                  "الحالة",
                  "طريقة التنفيذ",
                  "التاريخ",
                  "إجراءات سريعة",
                ].map((header) => (
                  <th
                    key={header}
                    className="whitespace-nowrap px-4 py-3.5 font-bold"
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-highest/25 font-body-md text-body-md">
              {filtered.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-surface-container-high/35 transition-colors"
                >
                  <td className="px-4 py-3.5 font-mono font-bold text-primary-container whitespace-nowrap">
                    <Link
                      href={`/admin/orders/${item.id}`}
                      className="hover:underline inline-flex items-center gap-1"
                    >
                      <span dir="ltr">#{item.id}</span>
                    </Link>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-on-surface">
                        {item.customerName}
                      </span>
                      {item.customerTier && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                            item.customerTier === "VIP"
                              ? "bg-primary-container text-on-primary-container"
                              : item.customerTier === "GOLD"
                                ? "bg-primary-container/20 text-primary-container"
                                : "bg-surface-container-high text-secondary"
                          }`}
                        >
                          {item.customerTier}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 font-label-sm text-[11px] text-secondary">
                      {item.customerPhone || item.customerEmail}
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="font-bold text-on-surface">
                      {item.productName}
                    </div>
                    <div className="mt-0.5 font-label-sm text-[11px] text-secondary">
                      {item.category} • {item.productType}
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="font-bold text-on-surface">
                      {item.packageName || "—"}
                    </div>
                    {item.customerInputs[0] && (
                      <div className="mt-0.5 font-mono text-[11px] text-secondary">
                        {item.customerInputs[0].label}:{" "}
                        <span className="text-on-surface">
                          {item.customerInputs[0].value}
                        </span>
                      </div>
                    )}
                  </td>

                  <td className="px-4 py-3.5 font-black text-on-surface tabular-nums whitespace-nowrap">
                    {item.finalPrice.toLocaleString("en-US")}{" "}
                    <span className="text-primary-container text-xs">
                      {item.currency}
                    </span>
                  </td>

                  <td className="px-4 py-3.5">
                    <OrderStatusBadge status={item.status} />
                  </td>

                  <td className="px-4 py-3.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-label-sm text-[11px] font-bold ${
                        item.fulfillmentMethod === "automatic"
                          ? "bg-secondary/15 text-secondary"
                          : "bg-surface-container-high text-on-surface-variant"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[13px]">
                        {item.fulfillmentMethod === "automatic"
                          ? "bolt"
                          : "engineering"}
                      </span>
                      <span>
                        {FULFILLMENT_METHOD_LABELS[item.fulfillmentMethod]}
                      </span>
                    </span>
                    {item.providerName && (
                      <div className="mt-0.5 text-[10px] text-secondary">
                        {item.providerName}
                      </div>
                    )}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3.5 font-label-sm text-[11px] text-secondary">
                    {formatAdminOrderDate(item.createdAt)}
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5">
                      {canTransitionOrder(item, "processing") && (
                        <button
                          type="button"
                          onClick={() => mutate(item.id, "processing")}
                          className="rounded-lg bg-secondary/15 border border-secondary/35 px-2.5 py-1.5 font-label-sm text-[10px] font-bold text-secondary hover:bg-secondary/25 cursor-pointer"
                        >
                          بدء التنفيذ
                        </button>
                      )}
                      {canTransitionOrder(item, "completed") && (
                        <button
                          type="button"
                          onClick={() => mutate(item.id, "completed")}
                          className="rounded-lg bg-tertiary/15 border border-tertiary/35 px-2.5 py-1.5 font-label-sm text-[10px] font-bold text-tertiary hover:bg-tertiary/25 cursor-pointer"
                        >
                          إتمام
                        </button>
                      )}
                      <Link
                        href={`/admin/orders/${item.id}`}
                        className="w-8 h-8 rounded-lg bg-surface-container-high text-secondary hover:text-primary-container hover:bg-surface-bright transition-colors flex items-center justify-center"
                        title={`عرض تفاصيل ${item.id}`}
                        aria-label={`عرض تفاصيل ${item.id}`}
                      >
                        <span className="material-symbols-outlined text-[17px]">
                          visibility
                        </span>
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filtered.length === 0 && (
            <div className="p-12 text-center space-y-2">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-surface-container-high flex items-center justify-center text-secondary">
                <span className="material-symbols-outlined text-[32px]">
                  inbox
                </span>
              </div>
              <p className="font-bold text-title-md text-on-surface">
                لا توجد طلبات مطابقة
              </p>
              <p className="text-body-md text-secondary">
                جرّب تغيير كلمات البحث أو إعادة ضبط فلاتر الحالة وطريقة التنفيذ.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Mobile & Tablet Order Cards */}
      <div className="flex flex-col gap-3 lg:hidden">
        {filtered.map((item) => (
          <MobileOrderCard key={item.id} order={item} onMutate={mutate} />
        ))}
        {filtered.length === 0 && (
          <div className="p-10 rounded-2xl bg-surface-container-low border border-dashed border-surface-container-highest text-center space-y-2">
            <span className="material-symbols-outlined text-secondary text-[32px]">
              inbox
            </span>
            <p className="font-bold text-title-md text-on-surface">
              لا توجد طلبات مطابقة
            </p>
            <p className="text-body-md text-secondary">
              جرّب تغيير البحث أو الفلاتر.
            </p>
          </div>
        )}
      </div>

      <ConfirmTransitionModal
        open={Boolean(confirm)}
        orderId={confirm?.id ?? ""}
        nextStatus={confirm?.next ?? null}
        onCancel={() => setConfirm(null)}
        onConfirm={confirmMutation}
      />
    </div>
  );
}

function MobileOrderCard({
  order,
  onMutate,
}: {
  order: AdminOrder;
  onMutate: (id: string, next: AdminOrderStatus) => void;
}) {
  return (
    <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 shadow-lg overflow-hidden">
      <div className="flex items-start justify-between gap-3 border-b border-surface-container-highest/40 p-4">
        <div>
          <Link
            href={`/admin/orders/${order.id}`}
            className="font-mono font-bold text-primary-container hover:underline"
          >
            #{order.id}
          </Link>
          <p className="mt-1 text-body-md font-bold text-on-surface">
            {order.productName}
          </p>
          <p className="text-label-sm text-secondary">
            {order.customerName} • {order.customerPhone || order.customerEmail}
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      <div className="grid grid-cols-2 gap-3 p-4 text-body-md">
        <div>
          <span className="block text-label-sm text-secondary">الباقة</span>
          <span className="mt-1 block font-bold text-on-surface">
            {order.packageName || "—"}
          </span>
        </div>
        <div>
          <span className="block text-label-sm text-secondary">المبلغ</span>
          <span className="mt-1 block font-black text-primary-container">
            {order.finalPrice.toLocaleString("en-US")} {order.currency}
          </span>
        </div>
        <div>
          <span className="block text-label-sm text-secondary">التنفيذ</span>
          <span className="mt-1 block text-on-surface">
            {FULFILLMENT_METHOD_LABELS[order.fulfillmentMethod]}
          </span>
        </div>
        <div>
          <span className="block text-label-sm text-secondary">التاريخ</span>
          <span className="mt-1 block text-label-sm text-secondary">
            {formatAdminOrderDate(order.createdAt)}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-surface-container-highest/40 p-4 bg-surface-container/40">
        <Link
          href={`/admin/orders/${order.id}`}
          className="inline-flex items-center gap-1 rounded-xl bg-surface-container-high border border-surface-container-highest px-3 py-2 font-label-md text-[11px] font-bold text-on-surface"
        >
          <span className="material-symbols-outlined text-[15px]">
            visibility
          </span>
          <span>عرض التفاصيل</span>
        </Link>
        {canTransitionOrder(order, "processing") && (
          <ActionButton
            label="بدء التنفيذ"
            icon="play_arrow"
            onClick={() => onMutate(order.id, "processing")}
          />
        )}
        {canTransitionOrder(order, "completed") && (
          <ActionButton
            label="إتمام الطلب"
            tone="mint"
            icon="task_alt"
            onClick={() => onMutate(order.id, "completed")}
          />
        )}
        {canTransitionOrder(order, "rejected") && (
          <ActionButton
            label="رفض"
            tone="red"
            icon="close"
            onClick={() => onMutate(order.id, "rejected")}
          />
        )}
      </div>
    </div>
  );
}

function OrderDetailsView({
  order,
  syncing,
  onRefresh,
  onBack,
  onMutate,
  note,
  setNote,
  onChanged,
  showToast,
}: {
  order?: AdminOrder;
  syncing: boolean;
  onRefresh: () => void;
  onBack: () => void;
  onMutate: (id: string, next: AdminOrderStatus) => void;
  note: string;
  setNote: (value: string) => void;
  onChanged: () => void;
  showToast: (tone: "success" | "error", text: string) => void;
}) {
  const [providerBusy, setProviderBusy] = useState<"dispatch" | "sync" | null>(
    null
  );
  const [customProviderQty, setCustomProviderQty] = useState<string>(() =>
    order ? String(order.providerQuantity || order.quantity || "") : ""
  );

  useEffect(() => {
    if (order) {
      setCustomProviderQty(
        String(order.providerQuantity || order.quantity || "")
      );
    }
  }, [order]);

  if (!order) {
    return (
      <div className="p-12 rounded-2xl bg-surface-container-low border border-surface-container-highest/50 text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-surface-container-high flex items-center justify-center text-secondary">
          <span className="material-symbols-outlined text-[36px]">
            search_off
          </span>
        </div>
        <div className="space-y-1">
          <h2 className="font-headline-md text-headline-md font-bold text-on-surface">
            الطلب غير موجود
          </h2>
          <p className="text-body-md text-secondary">
            {syncing
              ? "جاري مزامنة بيانات الطلب من الخادم..."
              : "تحقق من رقم الطلب أو عد إلى قائمة الطلبات الرئيسية."}
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-label-md font-bold cursor-pointer"
        >
          العودة لجميع الطلبات
        </button>
      </div>
    );
  }

  const handleSaveNote = async () => {
    if (!note.trim()) {
      showToast("error", "يرجى كتابة نص الملاحظة أولاً");
      return;
    }
    try {
      await addAdminOrderNoteApi(order.id, note);
      showToast("success", "تمت إضافة وحفظ الملاحظة الإدارية على الطلب");
      setNote("");
      onChanged();
    } catch (err) {
      showToast(
        "error",
        err instanceof AdminOrdersApiError
          ? err.message
          : "تعذر حفظ الملاحظة الإدارية."
      );
    }
  };

  return (
    <div className="space-y-6 text-on-surface">
      {/* Header Banner */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-surface-container/70 p-space-md rounded-2xl shadow-xl border border-surface-container-highest/30">
        <div>
          <div className="flex items-center gap-2 text-label-sm text-secondary">
            <Link href="/admin" className="hover:text-primary-container">
              الرئيسية
            </Link>
            <span>/</span>
            <Link href="/admin/orders" className="hover:text-primary-container">
              الطلبات
            </Link>
            <span>/</span>
            <span dir="ltr" className="text-primary-container font-mono font-bold">
              #{order.id}
            </span>
          </div>
          <div className="flex items-center gap-3 mt-1.5 flex-wrap">
            <h1
              dir="ltr"
              className="font-mono text-2xl font-black text-primary-container"
            >
              #{order.id}
            </h1>
            <OrderStatusBadge status={order.status} />
            <span className="text-label-sm text-secondary">
              تاريخ الإنشاء: {formatAdminOrderDate(order.createdAt)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl bg-surface-container-high border border-surface-container-highest px-3.5 py-2.5 font-label-md text-label-md font-bold text-secondary hover:text-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">
              arrow_back
            </span>
            <span>العودة للطلبات</span>
          </button>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        {/* Left / Main Column */}
        <div className="flex flex-col gap-5">
          {/* Status & Lifecycle Controls Card */}
          <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 shadow-xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-container-highest/40 p-5 bg-surface-container/50">
              <div>
                <p className="text-label-sm text-secondary">
                  التحكم في حالة الطلب
                </p>
                <div className="mt-1.5">
                  <OrderStatusBadge status={order.status} />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {canTransitionOrder(order, "processing") && (
                  <ActionButton
                    label="بدء التنفيذ"
                    icon="play_arrow"
                    onClick={() => onMutate(order.id, "processing")}
                  />
                )}
                {canTransitionOrder(order, "completed") && (
                  <ActionButton
                    label="إتمام الطلب"
                    tone="mint"
                    icon="task_alt"
                    onClick={() => onMutate(order.id, "completed")}
                  />
                )}
                {canTransitionOrder(order, "rejected") && (
                  <ActionButton
                    label="رفض الطلب"
                    tone="red"
                    icon="block"
                    onClick={() => onMutate(order.id, "rejected")}
                  />
                )}
                {canTransitionOrder(order, "failed") && (
                  <ActionButton
                    label="تسجيل فشل"
                    tone="red"
                    icon="error"
                    onClick={() => onMutate(order.id, "failed")}
                  />
                )}
                {canTransitionOrder(order, "cancelled") && (
                  <ActionButton
                    label="إلغاء"
                    tone="red"
                    icon="cancel"
                    onClick={() => onMutate(order.id, "cancelled")}
                  />
                )}
                {canTransitionOrder(order, "refunded") && (
                  <ActionButton
                    label="استرداد للمحفظة"
                    tone="red"
                    icon="currency_exchange"
                    onClick={() => onMutate(order.id, "refunded")}
                  />
                )}
              </div>
            </div>

            <div className="grid gap-4 p-5 sm:grid-cols-3">
              <div className="p-3.5 rounded-xl bg-surface-container border border-surface-container-highest/40">
                <span className="text-label-sm text-secondary">
                  بيانات العميل
                </span>
                <p className="mt-1 font-bold text-on-surface">
                  {order.customerName}
                </p>
                <p className="text-label-sm text-secondary mt-0.5">
                  {order.customerPhone || order.customerEmail}
                </p>
                <p className="text-[10px] text-primary-container font-mono mt-1">
                  ID: {order.customerId}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-surface-container border border-surface-container-highest/40">
                <span className="text-label-sm text-secondary">
                  المنتج والباقة
                </span>
                <p className="mt-1 font-bold text-on-surface">
                  {order.productName}
                </p>
                <p className="text-label-sm text-tertiary font-bold mt-0.5">
                  {order.packageName || order.productType}
                </p>
                <p className="text-[10px] text-secondary mt-1">
                  القسم: {order.category} • الكمية: {order.quantity}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-surface-container border border-primary-container/30">
                <span className="text-label-sm text-secondary">
                  تفاصيل الدفع
                </span>
                <p className="mt-1 text-xl font-black text-primary-container tabular-nums">
                  {order.finalPrice.toLocaleString("en-US")} {order.currency}
                </p>
                <p className="text-label-sm text-secondary mt-0.5">
                  {order.paymentMethod} •{" "}
                  <span
                    className={
                      order.paymentStatus === "paid"
                        ? "text-tertiary font-bold"
                        : "text-error font-bold"
                    }
                  >
                    {order.paymentStatus === "paid"
                      ? "مدفوع بالكامل"
                      : order.paymentStatus === "refunded"
                        ? "تم الاسترداد"
                        : order.paymentStatus}
                  </span>
                </p>
                <p
                  dir="ltr"
                  className="text-[10px] font-mono text-secondary text-right mt-1"
                >
                  {order.transactionId}
                </p>
              </div>
            </div>
          </div>

          {/* Customer Inputs Card */}
          <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 shadow-xl overflow-hidden">
            <div className="border-b border-surface-container-highest/40 p-5">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary-container text-[20px]">
                  assignment_ind
                </span>
                <h2 className="font-bold text-title-md text-on-surface">
                  بيانات العميل المدخلة للشحن
                </h2>
              </div>
              <p className="mt-1 text-label-sm text-secondary">
                المعرفات والحقول المخصصة التي أدخلها العميل أثناء إتمام الطلب
              </p>
            </div>
            <div className="grid gap-3 p-5 sm:grid-cols-2">
              {order.customerInputs.length > 0 ? (
                order.customerInputs.map((input) => (
                  <div
                    key={`${input.key}-${input.value}`}
                    className="min-w-0 rounded-xl border border-surface-container-highest/60 bg-surface-container p-3.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="block text-label-sm text-secondary">
                        {input.label}
                      </span>
                      <span className="mt-1 block break-words font-mono font-bold text-on-surface">
                        {input.value}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(input.value);
                        showToast("success", `تم نسخ (${input.value})`);
                      }}
                      title="نسخ القيمة"
                      className="w-8 h-8 rounded-lg bg-surface-container-high text-secondary hover:text-primary-container flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        content_copy
                      </span>
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-body-md text-secondary">
                  لا توجد حقول إضافية مدخلة من العميل لهذا الطلب.
                </p>
              )}
            </div>
          </div>

          {/* Timeline Card */}
          <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 shadow-xl overflow-hidden">
            <div className="border-b border-surface-container-highest/40 p-5 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary-container text-[20px]">
                history
              </span>
              <h2 className="font-bold text-title-md text-on-surface">
                السجل الزمني للطلب (Timeline)
              </h2>
            </div>
            <div className="flex flex-col gap-4 p-5">
              {order.timeline
                .slice()
                .reverse()
                .map((item) => {
                  const dotColor =
                    item.tone === "mint"
                      ? "bg-tertiary shadow-[0_0_8px_#44e893]"
                      : item.tone === "error"
                        ? "bg-error shadow-[0_0_8px_#ffb4ab]"
                        : item.tone === "purple"
                          ? "bg-secondary shadow-[0_0_8px_#d4bcf5]"
                          : "bg-primary-container shadow-[0_0_8px_#ffc400]";

                  return (
                    <div
                      key={item.id}
                      className="flex items-start gap-3 p-3 rounded-xl bg-surface-container/60 border border-surface-container-highest/30"
                    >
                      <span
                        className={`mt-1.5 w-2.5 h-2.5 shrink-0 rounded-full ${dotColor}`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-body-md font-bold text-on-surface">
                          {item.label}
                        </p>
                        <p className="mt-1 text-label-sm text-secondary">
                          {formatAdminOrderDate(item.createdAt)}
                          {item.detail ? ` • ${item.detail}` : ""}
                        </p>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>

        {/* Right / Sidebar Column */}
        <div className="flex flex-col gap-5">
          {/* Provider & Fulfillment Card */}
          <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 shadow-xl p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-surface-container-highest/40 pb-3">
              <span className="material-symbols-outlined text-primary-container text-[20px]">
                hub
              </span>
              <h2 className="font-bold text-title-md text-on-surface">
                تفاصيل التنفيذ والمزود
              </h2>
            </div>

            <div className="space-y-3 text-body-md">
              <div className="flex justify-between gap-3">
                <span className="text-secondary">طريقة التنفيذ:</span>
                <span className="font-bold text-on-surface">
                  {FULFILLMENT_METHOD_LABELS[order.fulfillmentMethod]}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-secondary">المزود المعين:</span>
                <span className="font-bold text-primary-container">
                  {order.providerName || "التنفيذ اليدوي الداخلي"}
                </span>
              </div>
              {order.providerOrderId && (
                <div className="flex justify-between gap-3">
                  <span className="text-secondary">رقم الطلب لدى المزود:</span>
                  <span
                    dir="ltr"
                    className="font-mono font-bold text-tertiary"
                  >
                    {order.providerOrderId}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <span className="text-secondary">الباقة:</span>
                <span className="font-bold text-on-surface">
                  {order.packageName || "—"}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-secondary">الكمية المطلوبة:</span>
                <span className="font-bold text-on-surface">
                  {order.quantity}
                </span>
              </div>

              {order.failureReason && (
                <div className="rounded-xl border border-error/40 bg-error-container/25 p-3 text-label-sm text-error leading-relaxed">
                  <strong>سبب الفشل من المزود:</strong> {order.failureReason}
                </div>
              )}

              {order.rejectionReason && (
                <div className="rounded-xl border border-error/40 bg-error-container/25 p-3 text-label-sm text-error leading-relaxed">
                  <strong>سبب الرفض:</strong> {order.rejectionReason}
                </div>
              )}

              <label className="block border-t border-surface-container-highest/40 pt-3 text-label-sm text-secondary">
                كمية الإرسال للمزود (Provider Qty)
                <input
                  type="number"
                  min={1}
                  dir="ltr"
                  value={customProviderQty}
                  onChange={(e) => setCustomProviderQty(e.target.value)}
                  className="mt-1.5 w-full h-10 rounded-xl border border-surface-container-highest bg-surface-container px-3 font-mono text-body-md text-on-surface focus:outline-none focus:ring-1 focus:ring-primary-container"
                />
              </label>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 border-t border-surface-container-highest/40 pt-4">
              <button
                type="button"
                disabled={providerBusy !== null}
                onClick={async () => {
                  setProviderBusy("dispatch");
                  try {
                    const overrideQty = Number(customProviderQty);
                    const res = await dispatchAdminOrderViaProviderApi(
                      order.id,
                      Number.isFinite(overrideQty) && overrideQty > 0
                        ? overrideQty
                        : undefined
                    );
                    onChanged();
                    showToast("success", res.message);
                  } catch (e) {
                    showToast(
                      "error",
                      e instanceof Error ? e.message : "تعذر الإرسال للمزود"
                    );
                  } finally {
                    setProviderBusy(null);
                  }
                }}
                className="flex-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary-container text-on-primary-container font-label-md text-[11px] font-bold shadow-[0_0_15px_rgba(255,196,0,0.22)] hover:brightness-105 disabled:opacity-50 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">
                  send
                </span>
                <span>
                  {providerBusy === "dispatch"
                    ? "جاري الإرسال..."
                    : "إرسال للتنفيذ عبر API"}
                </span>
              </button>

              <button
                type="button"
                disabled={providerBusy !== null}
                onClick={async () => {
                  setProviderBusy("sync");
                  try {
                    const res = await syncAdminOrderStatusViaProviderApi(
                      order.id
                    );
                    onChanged();
                    showToast("success", res.message);
                  } catch (e) {
                    showToast(
                      "error",
                      e instanceof Error ? e.message : "تعذر فحص الحالة"
                    );
                  } finally {
                    setProviderBusy(null);
                  }
                }}
                className="flex-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-secondary/15 border border-secondary/35 text-secondary font-label-md text-[11px] font-bold hover:bg-secondary/25 disabled:opacity-50 cursor-pointer"
              >
                <span
                  className={`material-symbols-outlined text-[16px] ${
                    providerBusy === "sync" ? "animate-spin" : ""
                  }`}
                >
                  sync
                </span>
                <span>فحص الحالة من المزود</span>
              </button>
            </div>
          </div>

          {/* Admin Notes Card */}
          <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 shadow-xl p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-surface-container-highest/40 pb-3">
              <span className="material-symbols-outlined text-primary-container text-[20px]">
                sticky_note_2
              </span>
              <h2 className="font-bold text-title-md text-on-surface">
                ملاحظات الإدارة الداخلية
              </h2>
            </div>

            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              placeholder="أضف ملاحظة داخلية للمشرفين حول هذا الطلب..."
              className="w-full resize-none rounded-xl border border-surface-container-highest bg-surface-container p-3 text-body-md text-on-surface placeholder:text-secondary focus:outline-none focus:ring-1 focus:ring-primary-container"
            />

            <button
              type="button"
              onClick={handleSaveNote}
              className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-primary-container text-on-primary-container font-label-md font-bold shadow-[0_6px_18px_rgba(255,196,0,0.22)] hover:brightness-105 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                save
              </span>
              <span>حفظ الملاحظة</span>
            </button>

            {order.adminNotes.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-surface-container-highest/40">
                {order.adminNotes.map((item, idx) => (
                  <div
                    key={`${item}-${idx}`}
                    className="rounded-xl border border-surface-container-highest/50 bg-surface-container p-3 text-label-sm text-on-surface leading-relaxed"
                  >
                    {item}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
