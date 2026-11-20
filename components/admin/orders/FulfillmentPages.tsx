"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { OrderStatusBadge } from "@/components/admin/orders/OrdersManagement";
import {
  deleteAdminFulfillmentRule,
  FULFILLMENT_METHOD_LABELS,
  getAdminFulfillmentRules,
  getAdminOrders,
  ORDER_STATUS_LABELS,
  saveAdminFulfillmentRule,
  syncAdminOrders,
  transitionAdminOrder,
} from "@/lib/mock/admin-orders";
import type { AdminOrderStatus, FulfillmentRule } from "@/lib/types/admin-orders";

export function FulfillmentQueue() {
  const [tick, setTick] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const reload = useCallback(async () => {
    setSyncing(true);
    try {
      await syncAdminOrders();
      setTick((v) => v + 1);
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const orders = useMemo(() => getAdminOrders(), [tick]);
  const pendingCount = orders.filter((o) => o.status === "pending_review").length;
  const processingCount = orders.filter((o) => o.status === "processing").length;
  const failedCount = orders.filter(
    (o) => o.status === "failed" || o.status === "rejected"
  ).length;
  const manualCount = orders.filter(
    (o) => o.fulfillmentMethod === "manual"
  ).length;
  const autoCount = orders.filter(
    (o) => o.fulfillmentMethod === "automatic"
  ).length;

  const queueItems = orders.filter(
    (o) =>
      o.status === "pending_review" ||
      o.status === "processing" ||
      o.status === "failed"
  );

  const handleTransition = (id: string, next: AdminOrderStatus) => {
    if (transitionAdminOrder(id, next)) {
      showToast(`تم تحديث الطلب #${id} إلى (${ORDER_STATUS_LABELS[next]})`);
      setTick((v) => v + 1);
    }
  };

  return (
    <div className="space-y-6 text-on-surface">
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-6 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl bg-surface-container-high/95 text-on-surface text-body-md shadow-2xl backdrop-blur-md border border-tertiary/40"
        >
          <span className="material-symbols-outlined text-[18px] text-tertiary">
            check_circle
          </span>
          <span>{toast}</span>
        </div>
      )}

      {/* Header Banner */}
      <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-space-md bg-surface-container/70 p-space-md rounded-2xl shadow-xl backdrop-blur-xl relative overflow-hidden border border-surface-container-highest/30">
        <div className="absolute -right-16 -top-16 w-48 h-48 rounded-full bg-primary-container/10 blur-3xl pointer-events-none" />
        <div className="flex flex-col gap-space-xs relative z-10">
          <div className="flex items-center gap-2 text-label-sm text-secondary">
            <Link href="/admin" className="hover:text-primary-container">
              الرئيسية
            </Link>
            <span>/</span>
            <Link href="/admin/orders" className="hover:text-primary-container">
              الطلبات
            </Link>
            <span>/</span>
            <span className="text-primary-container font-bold">
              طابور التنفيذ
            </span>
          </div>

          <div className="flex items-center gap-space-sm flex-wrap mt-1">
            <h1 className="font-headline-md text-headline-md text-on-surface font-extrabold tracking-tight">
              طابور التنفيذ المباشر
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary-container font-label-sm text-[11px] font-bold">
              <span className="w-2 h-2 rounded-full bg-primary-container animate-pulse" />
              <span>{queueItems.length} مهام نشطة</span>
            </span>
          </div>
          <p className="font-body-md text-body-md text-secondary">
            متابعة حية للطلبات المعلقة وقيد التنفيذ والمتعثرة مع إجراءات سريعة مباشرة لفريق الإدارة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 relative z-10 shrink-0">
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-surface-container-high text-secondary hover:text-on-surface border border-surface-container-highest/50 font-label-md text-label-md font-bold"
          >
            <span className="material-symbols-outlined text-[18px]">
              arrow_back
            </span>
            <span>كل الطلبات</span>
          </Link>
        </div>
      </section>

      {/* 4 Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            title: "بانتظار المراجعة",
            href: "/admin/orders/review",
            detail: "طلبات تحتاج اعتماد أو مراجعة مشرف",
            count: pendingCount,
            tone: "text-primary-container",
            icon: "pending_actions",
          },
          {
            title: "قيد التنفيذ",
            href: "/admin/orders/processing",
            detail: "طلبات قيد الشحن عبر API أو يدوياً",
            count: processingCount,
            tone: "text-secondary",
            icon: "autorenew",
          },
          {
            title: "طلبات فاشلة / مرفوضة",
            href: "/admin/orders/failed",
            detail: "طلبات تحتاج إعادة محاولة أو استرداد",
            count: failedCount,
            tone: "text-error",
            icon: "error",
          },
          {
            title: "توزيع يدوي / تلقائي",
            href: "/admin/orders",
            detail: `${manualCount} يدوي • ${autoCount} تلقائي (API)`,
            count: orders.length,
            tone: "text-tertiary",
            icon: "bolt",
          },
        ].map((card) => (
          <Link
            key={card.title}
            href={card.href}
            className="group relative overflow-hidden rounded-2xl border border-surface-container-highest/50 bg-surface-container-low p-5 shadow-lg transition hover:border-primary-container/40 hover:-translate-y-0.5"
          >
            <div className="flex items-center justify-between">
              <span
                className={`text-3xl font-black tabular-nums ${card.tone}`}
              >
                {String(card.count).padStart(2, "0")}
              </span>
              <span
                className={`material-symbols-outlined text-[24px] ${card.tone}`}
              >
                {card.icon}
              </span>
            </div>
            <h2 className="mt-3 font-bold text-title-md text-on-surface">
              {card.title}
            </h2>
            <p className="mt-1 text-label-sm text-secondary">{card.detail}</p>
            <span className="mt-4 inline-flex items-center gap-1 font-label-md text-label-md font-bold text-primary-container group-hover:underline">
              <span>فتح القائمة</span>
              <span>←</span>
            </span>
          </Link>
        ))}
      </div>

      {/* Active Queue Table */}
      <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 shadow-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-surface-container-highest/40 pb-4">
          <div>
            <h2 className="font-title-md text-title-md font-bold text-on-surface">
              المهام النشطة في الطابور
            </h2>
            <p className="mt-0.5 text-label-sm text-secondary">
              عرض كل الطلبات التي تنتظر إجراءً تنفيذياً فورياً من فريق الإدارة
            </p>
          </div>
          <span className="rounded-full border border-primary-container/35 bg-primary-container/15 px-3 py-1 font-label-sm text-xs font-bold text-primary-container">
            {queueItems.length} طلب نشط
          </span>
        </div>

        {queueItems.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <span className="material-symbols-outlined text-tertiary text-[36px]">
              check_circle
            </span>
            <p className="font-bold text-title-md text-on-surface">
              الطابور فارغ حالياً
            </p>
            <p className="text-body-md text-secondary">
              جميع الطلبات مكتملة ومستقرة، وستظهر أي طلبات جديدة أو متعثرة هنا تلقائياً.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead className="border-b border-surface-container-highest/40 bg-surface-container text-secondary font-label-sm text-label-sm">
                <tr>
                  <th className="px-4 py-3.5">رقم الطلب</th>
                  <th className="px-4 py-3.5">العميل</th>
                  <th className="px-4 py-3.5">المنتج / الباقة</th>
                  <th className="px-4 py-3.5">بيانات الشحن</th>
                  <th className="px-4 py-3.5">الطريقة والمزود</th>
                  <th className="px-4 py-3.5">الحالة</th>
                  <th className="px-4 py-3.5">إجراء سريع</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-highest/25 font-body-md text-body-md">
                {queueItems.map((order) => (
                  <tr
                    key={order.id}
                    className="hover:bg-surface-container-high/35 transition-colors"
                  >
                    <td className="px-4 py-3.5 font-mono font-bold text-primary-container">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="hover:underline"
                      >
                        #{order.id}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-on-surface">
                        {order.customerName}
                      </div>
                      <div className="text-[11px] text-secondary">
                        {order.customerPhone}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-bold text-on-surface">
                        {order.productName}
                      </span>
                      {order.packageName && (
                        <span className="block text-[11px] text-tertiary font-bold">
                          {order.packageName}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-secondary">
                      {order.customerInputs[0] ? (
                        <span>
                          {order.customerInputs[0].label}:{" "}
                          <strong className="text-on-surface">
                            {order.customerInputs[0].value}
                          </strong>
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-label-sm text-secondary">
                      <div>
                        {FULFILLMENT_METHOD_LABELS[order.fulfillmentMethod]}
                      </div>
                      {order.providerName && (
                        <div className="text-[10px] text-primary-container">
                          {order.providerName}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {order.status === "pending_review" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleTransition(order.id, "processing")
                            }
                            className="inline-flex items-center gap-1 rounded-xl bg-primary-container px-2.5 py-1.5 font-label-sm text-[11px] font-bold text-on-primary-container cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]">
                              play_arrow
                            </span>
                            <span>بدء التنفيذ</span>
                          </button>
                        )}
                        {order.status === "processing" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleTransition(order.id, "completed")
                            }
                            className="inline-flex items-center gap-1 rounded-xl bg-tertiary-container px-2.5 py-1.5 font-label-sm text-[11px] font-bold text-on-tertiary-container cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]">
                              task_alt
                            </span>
                            <span>إتمام</span>
                          </button>
                        )}
                        {order.status === "failed" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleTransition(order.id, "processing")
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-primary-container/40 bg-primary-container/15 px-2.5 py-1.5 font-label-sm text-[11px] font-bold text-primary-container cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]">
                              replay
                            </span>
                            <span>إعادة المحاولة</span>
                          </button>
                        )}
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="inline-flex items-center gap-1 rounded-xl bg-surface-container-high border border-surface-container-highest px-2.5 py-1.5 font-label-sm text-[11px] font-bold text-on-surface hover:text-primary-container"
                        >
                          <span className="material-symbols-outlined text-[15px]">
                            visibility
                          </span>
                          <span>تفاصيل</span>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function FulfillmentRules() {
  const [tick, setTick] = useState(0);
  const [editing, setEditing] = useState<FulfillmentRule | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rules = useMemo(() => getAdminFulfillmentRules(), [tick]);

  const handleSave = (rule: FulfillmentRule) => {
    if (!rule.name.trim()) {
      showToast("يرجى إدخال اسم قاعدة التنفيذ");
      return;
    }
    saveAdminFulfillmentRule(rule);
    setEditing(null);
    setTick((v) => v + 1);
    showToast("تم حفظ قاعدة التنفيذ بنجاح");
  };

  return (
    <div className="space-y-6 text-on-surface">
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-6 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl bg-surface-container-high/95 text-on-surface text-body-md shadow-2xl backdrop-blur-md border border-tertiary/40"
        >
          <span className="material-symbols-outlined text-[18px] text-tertiary">
            check_circle
          </span>
          <span>{toast}</span>
        </div>
      )}

      {/* Header Banner */}
      <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-space-md bg-surface-container/70 p-space-md rounded-2xl shadow-xl backdrop-blur-xl relative overflow-hidden border border-surface-container-highest/30">
        <div className="flex flex-col gap-space-xs relative z-10">
          <div className="flex items-center gap-2 text-label-sm text-secondary">
            <Link href="/admin" className="hover:text-primary-container">
              الرئيسية
            </Link>
            <span>/</span>
            <Link href="/admin/orders" className="hover:text-primary-container">
              الطلبات
            </Link>
            <span>/</span>
            <span className="text-primary-container font-bold">
              قواعد التنفيذ والحالات
            </span>
          </div>

          <h1 className="font-headline-md text-headline-md text-on-surface font-extrabold tracking-tight mt-1">
            قواعد التنفيذ والحالات
          </h1>
          <p className="font-body-md text-body-md text-secondary">
            تحكم كامل في قواعد مهلة المعالجة وإعادة المحاولة والإلغاء والاسترداد المطبقة على الطلبات.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 relative z-10">
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-surface-container-high text-secondary hover:text-on-surface border border-surface-container-highest/50 font-label-md text-label-md font-bold"
          >
            <span className="material-symbols-outlined text-[18px]">
              arrow_back
            </span>
            <span>العودة للطلبات</span>
          </Link>

          <button
            type="button"
            onClick={() =>
              setEditing({
                id: "",
                name: "",
                method: "manual",
                retry: true,
                cancellation: true,
                refund: true,
                timeout: 24,
                active: true,
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-label-md text-label-md font-bold shadow-[0_0_18px_rgba(255,196,0,0.28)] hover:brightness-105 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>إضافة قاعدة جديدة</span>
          </button>
        </div>
      </section>

      {/* 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-surface-container-highest/50 bg-surface-container-low p-4">
          <div className="flex items-center justify-between">
            <span className="text-label-md text-secondary">إجمالي القواعد</span>
            <span className="material-symbols-outlined text-primary-container text-[20px]">
              rule_settings
            </span>
          </div>
          <p className="mt-1.5 text-2xl font-black text-on-surface">
            {rules.length}
          </p>
        </div>

        <div className="rounded-2xl border border-surface-container-highest/50 bg-surface-container-low p-4">
          <div className="flex items-center justify-between">
            <span className="text-label-md text-secondary">
              القواعد المفعلة
            </span>
            <span className="material-symbols-outlined text-tertiary text-[20px]">
              check_circle
            </span>
          </div>
          <p className="mt-1.5 text-2xl font-black text-tertiary">
            {rules.filter((r) => r.active).length}
          </p>
        </div>

        <div className="rounded-2xl border border-surface-container-highest/50 bg-surface-container-low p-4">
          <div className="flex items-center justify-between">
            <span className="text-label-md text-secondary">
              تسمح بالاسترداد للمحفظة
            </span>
            <span className="material-symbols-outlined text-primary-container text-[20px]">
              currency_exchange
            </span>
          </div>
          <p className="mt-1.5 text-2xl font-black text-primary-container">
            {rules.filter((r) => r.refund).length}
          </p>
        </div>
      </div>

      {/* Rules List */}
      <div className="flex flex-col gap-4">
        {rules.map((rule) => (
          <div
            key={rule.id}
            className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-5 shadow-lg flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-bold text-title-md text-on-surface">
                  {rule.name}
                </h2>
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-label-sm text-[10px] font-bold ${
                    rule.active
                      ? "border-tertiary/35 bg-tertiary/15 text-tertiary"
                      : "border-surface-container-highest bg-surface-container-high text-secondary"
                  }`}
                >
                  {rule.active ? "مفعلة" : "معطلة"}
                </span>
              </div>
              <p className="mt-1.5 flex items-center gap-1.5 text-label-sm text-secondary">
                <span className="material-symbols-outlined text-[15px] text-primary-container">
                  schedule
                </span>
                <span>
                  الطريقة: {FULFILLMENT_METHOD_LABELS[rule.method]} • مهلة
                  المعالجة: {rule.timeout} ساعة
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-label-sm text-[11px]">
              <span className="rounded-xl border border-surface-container-highest bg-surface-container px-3 py-1.5 text-on-surface">
                إعادة المحاولة: {rule.retry ? "مسموحة" : "ممنوعة"}
              </span>
              <span className="rounded-xl border border-surface-container-highest bg-surface-container px-3 py-1.5 text-on-surface">
                الإلغاء: {rule.cancellation ? "مسموح" : "ممنوع"}
              </span>
              <span className="rounded-xl border border-surface-container-highest bg-surface-container px-3 py-1.5 text-on-surface">
                الاسترداد: {rule.refund ? "مسموح" : "ممنوع"}
              </span>
              <button
                type="button"
                onClick={() => setEditing(rule)}
                className="inline-flex items-center gap-1 rounded-xl bg-surface-container-high border border-surface-container-highest px-3 py-1.5 font-bold text-on-surface hover:text-primary-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]">
                  edit
                </span>
                <span>تعديل</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteAdminFulfillmentRule(rule.id);
                  setTick((v) => v + 1);
                  showToast("تم حذف قاعدة التنفيذ");
                }}
                aria-label="حذف القاعدة"
                className="w-8 h-8 rounded-xl bg-error-container/30 text-error hover:bg-error-container/50 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">
                  delete
                </span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <RuleFormModal
          rule={editing}
          onCancel={() => setEditing(null)}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

function RuleFormModal({
  rule,
  onCancel,
  onSave,
}: {
  rule: FulfillmentRule;
  onCancel: () => void;
  onSave: (rule: FulfillmentRule) => void;
}) {
  const [form, setForm] = useState(rule);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-surface-container-highest bg-surface-container p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-surface-container-highest/50 pb-3">
          <h2 className="font-title-md text-title-md font-bold text-on-surface">
            {form.id ? "تعديل قاعدة التنفيذ" : "إضافة قاعدة تنفيذ جديدة"}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            className="w-8 h-8 rounded-xl bg-surface-container-high text-secondary hover:text-on-surface flex items-center justify-center cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-2 text-label-md text-secondary sm:col-span-2">
            اسم القاعدة *
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="مثال: التنفيذ التلقائي لشدات ببجي..."
              className="h-10 rounded-xl border border-surface-container-highest bg-surface-container-low px-3.5 text-body-md text-on-surface focus:outline-none focus:ring-1 focus:ring-primary-container"
            />
          </label>

          <label className="flex flex-col gap-2 text-label-md text-secondary">
            طريقة التنفيذ
            <select
              value={form.method}
              onChange={(e) =>
                setForm({
                  ...form,
                  method: e.target.value as FulfillmentRule["method"],
                })
              }
              className="h-10 rounded-xl border border-surface-container-highest bg-surface-container-low px-3 text-body-md text-on-surface focus:outline-none focus:ring-1 focus:ring-primary-container"
            >
              <option value="manual">تنفيذ يدوي</option>
              <option value="automatic">تنفيذ تلقائي (API)</option>
            </select>
          </label>

          <label className="flex flex-col gap-2 text-label-md text-secondary">
            مهلة المعالجة (بالساعات)
            <input
              type="number"
              min={1}
              value={form.timeout}
              onChange={(e) =>
                setForm({ ...form, timeout: Number(e.target.value) })
              }
              className="h-10 rounded-xl border border-surface-container-highest bg-surface-container-low px-3.5 text-body-md text-on-surface focus:outline-none focus:ring-1 focus:ring-primary-container"
            />
          </label>

          <label className="flex items-center gap-2.5 rounded-xl border border-surface-container-highest bg-surface-container-low p-3 text-label-md text-on-surface cursor-pointer">
            <input
              type="checkbox"
              checked={form.retry}
              onChange={(e) => setForm({ ...form, retry: e.target.checked })}
              className="accent-primary-container w-4 h-4"
            />
            السماح بإعادة المحاولة
          </label>

          <label className="flex items-center gap-2.5 rounded-xl border border-surface-container-highest bg-surface-container-low p-3 text-label-md text-on-surface cursor-pointer">
            <input
              type="checkbox"
              checked={form.cancellation}
              onChange={(e) =>
                setForm({ ...form, cancellation: e.target.checked })
              }
              className="accent-primary-container w-4 h-4"
            />
            السماح بالإلغاء
          </label>

          <label className="flex items-center gap-2.5 rounded-xl border border-surface-container-highest bg-surface-container-low p-3 text-label-md text-on-surface cursor-pointer">
            <input
              type="checkbox"
              checked={form.refund}
              onChange={(e) => setForm({ ...form, refund: e.target.checked })}
              className="accent-primary-container w-4 h-4"
            />
            السماح بالاسترداد للمحفظة
          </label>

          <label className="flex items-center gap-2.5 rounded-xl border border-surface-container-highest bg-surface-container-low p-3 text-label-md text-on-surface cursor-pointer">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="accent-primary-container w-4 h-4"
            />
            القاعدة مفعلة
          </label>
        </div>

        <div className="mt-6 flex justify-end gap-2.5 border-t border-surface-container-highest/50 pt-4">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl bg-surface-container-high px-4 py-2 font-label-md font-bold text-on-surface hover:bg-surface-bright cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={() => onSave(form)}
            className="rounded-xl bg-primary-container px-4 py-2 font-label-md font-bold text-on-primary-container hover:brightness-105 cursor-pointer"
          >
            حفظ القاعدة
          </button>
        </div>
      </div>
    </div>
  );
}
