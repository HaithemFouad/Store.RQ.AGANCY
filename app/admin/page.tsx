"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAdminShell } from "@/components/admin/AdminShellProvider";
import { AdminCharts } from "@/components/admin/AdminCharts";
import { AdminPageSkeleton } from "@/components/admin/AdminStateFeedback";
import { AdminStatusBadge } from "@/components/admin/AdminStatusBadge";
import {
  AdminDashboardApiError,
  EMPTY_DASHBOARD_OVERVIEW,
  fetchAdminDashboardOverview,
  type AdminDashboardOverview,
} from "@/lib/api/admin-dashboard";
import type { PendingDepositRow } from "@/lib/mock/admin-overview";

export default function AdminOverviewPage() {
  const { searchQuery, dateRange, comparePrevious, refreshTick } =
    useAdminShell();

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [overview, setOverview] = useState<AdminDashboardOverview>(
    EMPTY_DASHBOARD_OVERVIEW
  );
  const [recentOrdersFilter, setRecentOrdersFilter] = useState("");
  const [receiptModalDeposit, setReceiptModalDeposit] =
    useState<PendingDepositRow | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await fetchAdminDashboardOverview(dateRange);
      setOverview(data);
    } catch (err) {
      setOverview(EMPTY_DASHBOARD_OVERVIEW);
      if (err instanceof AdminDashboardApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("تعذر الاتصال بالخادم لتحميل بيانات لوحة التحكم.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [dateRange]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard, refreshTick]);

  const kpis = overview.kpis;
  const pendingDeposits = overview.pendingDeposits;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const filteredRecentOrders = useMemo(() => {
    const query = (recentOrdersFilter || searchQuery).trim().toLowerCase();
    if (!query) return overview.recentOrders;
    return overview.recentOrders.filter(
      (row) =>
        row.orderId.toLowerCase().includes(query) ||
        row.productName.toLowerCase().includes(query) ||
        row.customerName.toLowerCase().includes(query) ||
        row.productMeta.toLowerCase().includes(query)
    );
  }, [overview.recentOrders, recentOrdersFilter, searchQuery]);

  const handleApproveDeposit = (dep: PendingDepositRow) => {
    setReceiptModalDeposit(null);
    showToast(
      `إجراء اعتماد الإيداع ${dep.depositId} يتطلب ربط واجهة الإيداعات بالخادم`
    );
  };

  const handleRejectDeposit = (dep: PendingDepositRow) => {
    setReceiptModalDeposit(null);
    showToast(
      `إجراء رفض الإيداع ${dep.depositId} يتطلب ربط واجهة الإيداعات بالخادم`
    );
  };

  if (isLoading) {
    return <AdminPageSkeleton variant="dashboard" />;
  }

  return (
    <div className="flex flex-col w-full space-y-space-lg text-on-surface">
      {/* Floating Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 left-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-surface-container-high/95 text-on-surface text-body-md font-body-md shadow-2xl backdrop-blur-md border border-primary-container/30"
        >
          <span className="material-symbols-outlined text-[18px] text-primary-container">
            check_circle
          </span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* TOP ACTION & METRICS BANNER */}
      <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-space-md bg-surface-container/70 p-space-md rounded-2xl shadow-xl backdrop-blur-xl relative overflow-hidden border border-surface-container-highest/30">
        <div className="absolute -right-16 -top-16 w-48 h-48 rounded-full bg-primary-container/10 blur-3xl pointer-events-none" />
        <div className="flex flex-col gap-space-xs relative z-10">
          <div className="flex items-center gap-space-sm flex-wrap">
            <h1 className="font-headline-md text-headline-md text-on-surface font-extrabold tracking-tight">
              نظرة عامة على الأداء والمبيعات
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-tertiary-container/15 text-tertiary font-label-sm text-label-sm">
              <span className="w-2 h-2 rounded-full bg-tertiary" />
              <span>
                {overview.lastUpdatedAt
                  ? `آخر تحديث: ${new Date(overview.lastUpdatedAt).toLocaleTimeString("ar-EG")}`
                  : "بانتظار البيانات الحية من الخادم"}
              </span>
            </span>
          </div>
          <p className="font-body-md text-body-md text-secondary">
            متابعة لحظية ومؤشرات دقيقة لأداء متجر ركن روقان، شحن الألعاب الفوري
            وإدارة الإيداعات والسيولة
          </p>
        </div>

        {/* Export */}
        <div className="flex flex-wrap items-center gap-space-sm relative z-10">
          <button
            type="button"
            onClick={() =>
              showToast(
                "جاري تصدير التقرير المالي والإحصائي بصيغة Excel & PDF..."
              )
            }
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-container text-on-primary-container font-label-md text-label-md font-bold shadow-[0_0_15px_rgba(255,196,0,0.3)] hover:opacity-95 transition-opacity cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">
              download
            </span>
            <span>تصدير التقرير</span>
          </button>
        </div>
      </section>

      {/* SKELETON LOADING VIEW */}
      {isLoading && (
        <div className="flex flex-col space-y-space-lg animate-pulse" aria-busy="true">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-space-md">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className="h-32 rounded-2xl bg-surface-container-high"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md">
            <div className="lg:col-span-8 h-80 rounded-2xl bg-surface-container-high" />
            <div className="lg:col-span-4 h-80 rounded-2xl bg-surface-container-high" />
          </div>
          <div className="h-64 rounded-2xl bg-surface-container-high" />
        </div>
      )}

      {/* ERROR STATE VIEW */}
      {!isLoading && errorMessage && (
        <div
          role="alert"
          className="p-space-md rounded-2xl bg-error-container/25 border border-error/40 text-error flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-xs font-bold">
            <span className="material-symbols-outlined text-[20px] shrink-0">
              error
            </span>
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="px-4 py-2 rounded-xl bg-error text-on-error font-label-sm text-xs font-bold hover:opacity-90 cursor-pointer shrink-0"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* ACTIVE DASHBOARD VIEW */}
      {!isLoading && !errorMessage && (
        <>
          {/* 10 KPI CARDS (2 ROWS OF 5 CARDS) */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-space-md">
            {/* 1: Total Sales */}
            <div className="flex flex-col justify-between p-space-md rounded-2xl bg-surface-container-low shadow-xl relative overflow-hidden hover:-translate-y-0.5 transition-transform duration-300 border border-surface-container-highest/30">
              <div className="flex items-center justify-between">
                <span className="font-label-md text-label-md text-secondary">
                  إجمالي المبيعات (ج.م)
                </span>
                <span className="w-8 h-8 rounded-xl bg-primary-container/20 text-primary-container flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">
                    payments
                  </span>
                </span>
              </div>
              <div className="mt-space-sm">
                <div className="font-headline-lg text-2xl font-black text-on-surface tracking-tight">
                  {kpis.totalSalesEgp.toLocaleString("en-US")}{" "}
                  <span className="font-label-md text-sm text-primary-container">
                    ج.م
                  </span>
                </div>
                <div className="flex items-center justify-between mt-2">
                  <span className="inline-flex items-center gap-1 font-label-sm text-label-sm text-tertiary">
                    <span className="material-symbols-outlined text-[14px]">
                      trending_up
                    </span>
                    {kpis.salesDeltaPct}
                  </span>
                  <span className="font-label-sm text-label-sm text-secondary">
                    طلبات مكتملة فقط
                  </span>
                </div>
              </div>
            </div>

            {/* 2: Net Profit (Highlighted with #FFC400 glow & margin badge) */}
            <div className="flex flex-col justify-between p-space-md rounded-2xl bg-surface-container-high shadow-[0_0_25px_rgba(255,196,0,0.22)] relative overflow-hidden hover:-translate-y-0.5 transition-transform duration-300 border border-primary-container/40">
              <div className="absolute inset-x-0 top-0 h-1 bg-primary-container shadow-[0_0_12px_#ffc400]" />
              <div className="flex items-center justify-between">
                <span className="font-label-md text-label-md text-primary-container font-bold">
                  صافي الربح المحقق
                </span>
                <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label-sm text-[10px] font-black">
                  مميز ★
                </span>
              </div>
              <div className="mt-space-sm">
                <div className="font-headline-lg text-2xl font-black text-primary tracking-tight">
                  {kpis.netProfitEgp.toLocaleString("en-US")}{" "}
                  <span className="font-label-md text-sm text-primary-container">
                    ج.م
                  </span>
                </div>
                <div className="flex items-center justify-between mt-2">
                  <span className="inline-flex items-center gap-1 font-label-sm text-label-sm text-tertiary">
                    <span className="material-symbols-outlined text-[14px]">
                      arrow_upward
                    </span>
                    {kpis.profitDeltaPct}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-primary-container/20 text-primary-container font-label-sm text-[10px] font-bold">
                    هامش ربح {kpis.profitMarginPct}%
                  </span>
                </div>
              </div>
            </div>

            {/* 3: Orders Count */}
            <div className="flex flex-col justify-between p-space-md rounded-2xl bg-surface-container-low shadow-md hover:-translate-y-0.5 transition-transform duration-300 border border-surface-container-highest/30">
              <div className="flex items-center justify-between">
                <span className="font-label-md text-label-md text-secondary">
                  إجمالي عدد الطلبات
                </span>
                <span className="w-8 h-8 rounded-xl bg-surface-container-high text-secondary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">
                    shopping_cart
                  </span>
                </span>
              </div>
              <div className="mt-space-sm">
                <div className="font-headline-md text-headline-md font-bold text-on-surface">
                  {kpis.ordersCount.toLocaleString("en-US")}{" "}
                  <span className="font-label-sm text-label-sm text-secondary">
                    طلب
                  </span>
                </div>
                <div className="flex items-center gap-1 mt-1 text-tertiary font-label-sm text-label-sm">
                  <span className="material-symbols-outlined text-[14px]">
                    trending_up
                  </span>
                  <span>{kpis.ordersDeltaText}</span>
                </div>
              </div>
              <div className="mt-space-sm w-full bg-surface-container-highest rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-tertiary-container h-full rounded-full"
                  style={{ width: `${Math.min(100, Math.max(0, kpis.ordersCompletionPct))}%` }}
                />
              </div>
            </div>

            {/* 4: Completed Orders */}
            <div className="flex flex-col justify-between p-space-md rounded-2xl bg-surface-container-low shadow-md hover:-translate-y-0.5 transition-transform duration-300 border border-surface-container-highest/30">
              <div className="flex items-center justify-between">
                <span className="font-label-md text-label-md text-secondary">
                  طلبات مكتملة بنجاح
                </span>
                <span className="w-8 h-8 rounded-xl bg-tertiary/10 text-tertiary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">
                    task_alt
                  </span>
                </span>
              </div>
              <div className="mt-space-sm">
                <div className="font-headline-md text-headline-md font-bold text-tertiary">
                  {kpis.completedOrders.toLocaleString("en-US")}{" "}
                  <span className="font-label-sm text-label-sm text-secondary">
                    طلب
                  </span>
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="font-label-sm text-label-sm text-secondary">
                    نسبة النجاح
                  </span>
                  <span className="font-label-sm text-label-sm text-tertiary font-bold">
                    {kpis.completedRatePct}
                  </span>
                </div>
              </div>
              <span className="mt-space-sm px-2 py-0.5 rounded-full bg-tertiary/15 text-tertiary font-label-sm text-[10px] w-full text-center">
                معدل تسليم فوري قياسي
              </span>
            </div>

            {/* 5: In-Progress Orders */}
            <div className="flex flex-col justify-between p-space-md rounded-2xl bg-surface-container-low shadow-md hover:-translate-y-0.5 transition-transform duration-300 border border-surface-container-highest/30">
              <div className="flex items-center justify-between">
                <span className="font-label-md text-label-md text-secondary">
                  طلبات قيد التنفيذ
                </span>
                <span className="w-8 h-8 rounded-xl bg-secondary/15 text-secondary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">
                    autorenew
                  </span>
                </span>
              </div>
              <div className="mt-space-sm">
                <div className="font-headline-md text-headline-md font-bold text-secondary">
                  {kpis.inProgressOrders}{" "}
                  <span className="font-label-sm text-label-sm text-secondary">
                    جارية
                  </span>
                </div>
                <div className="flex items-center gap-1 mt-1 text-secondary font-label-sm text-label-sm">
                  <span className="w-2 h-2 rounded-full bg-secondary" />
                  <span>معالجة آلية عبر API</span>
                </div>
              </div>
              <div className="mt-space-sm flex items-center justify-between text-secondary font-label-sm text-[10px]">
                <span>{kpis.avgFulfillmentText}</span>
                <span className="material-symbols-outlined text-[14px]">
                  bolt
                </span>
              </div>
            </div>

            {/* 6: Failed Orders */}
            <div className="flex flex-col justify-between p-space-md rounded-2xl bg-surface-container-low shadow-md hover:-translate-y-0.5 transition-transform duration-300 border border-surface-container-highest/30">
              <div className="flex items-center justify-between">
                <span className="font-label-md text-label-md text-secondary">
                  طلبات فاشلة
                </span>
                <span className="w-8 h-8 rounded-xl bg-error/15 text-error flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">
                    error
                  </span>
                </span>
              </div>
              <div className="mt-space-sm">
                <div className="font-headline-md text-headline-md font-bold text-error">
                  {kpis.failedOrders}{" "}
                  <span className="font-label-sm text-label-sm text-secondary">
                    طلب
                  </span>
                </div>
                <div className="flex items-center gap-1 mt-1 text-tertiary font-label-sm text-label-sm">
                  <span className="material-symbols-outlined text-[14px]">
                    trending_down
                  </span>
                  <span>{kpis.failedDeltaText}</span>
                </div>
              </div>
              <span className="mt-space-sm font-label-sm text-[10px] text-secondary">
                الطلبات المتعثرة في الفترة
              </span>
            </div>

            {/* 7: Pending Deposits */}
            <div className="flex flex-col justify-between p-space-md rounded-2xl bg-surface-container-low shadow-md hover:-translate-y-0.5 transition-transform duration-300 border border-surface-container-highest/30">
              <div className="flex items-center justify-between">
                <span className="font-label-md text-label-md text-secondary">
                  إيداعات قيد المراجعة
                </span>
                <span className="w-8 h-8 rounded-xl bg-primary-container/20 text-primary-container flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">
                    pending_actions
                  </span>
                </span>
              </div>
              <div className="mt-space-sm">
                <div className="font-headline-md text-headline-md font-bold text-primary-container">
                  {pendingDeposits.length}{" "}
                  <span className="font-label-sm text-label-sm text-secondary">
                    إيداعات
                  </span>
                </div>
                <div className="flex items-center justify-between mt-1 text-secondary font-label-sm text-label-sm">
                  <span>إجمالي القيمة:</span>
                  <span className="font-bold text-on-surface">
                    {kpis.pendingDepositsValueEgp.toLocaleString("en-US")} ج.م
                  </span>
                </div>
              </div>
              <span className="mt-space-sm px-2 py-0.5 rounded-full bg-primary-container/15 text-primary-container font-label-sm text-[10px] w-full text-center font-bold">
                تحتاج اعتماد فوري
              </span>
            </div>

            {/* 8: New Customers */}
            <div className="flex flex-col justify-between p-space-md rounded-2xl bg-surface-container-low shadow-md hover:-translate-y-0.5 transition-transform duration-300 border border-surface-container-highest/30">
              <div className="flex items-center justify-between">
                <span className="font-label-md text-label-md text-secondary">
                  عملاء جدد
                </span>
                <span className="w-8 h-8 rounded-xl bg-surface-container-high text-secondary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">
                    person_add
                  </span>
                </span>
              </div>
              <div className="mt-space-sm">
                <div className="font-headline-md text-headline-md font-bold text-on-surface">
                  +{kpis.newCustomers}{" "}
                  <span className="font-label-sm text-label-sm text-secondary">
                    عميل
                  </span>
                </div>
                <div className="flex items-center gap-1 mt-1 text-tertiary font-label-sm text-label-sm">
                  <span className="material-symbols-outlined text-[14px]">
                    north_east
                  </span>
                  <span>{kpis.newCustomersDeltaPct}</span>
                </div>
              </div>
              <span className="mt-space-sm font-label-sm text-[10px] text-secondary">
                إجمالي المسجلين في الفترة
              </span>
            </div>

            {/* 9: Average Order Value */}
            <div className="flex flex-col justify-between p-space-md rounded-2xl bg-surface-container-low shadow-md hover:-translate-y-0.5 transition-transform duration-300 border border-surface-container-highest/30">
              <div className="flex items-center justify-between">
                <span className="font-label-md text-label-md text-secondary">
                  متوسط قيمة الطلب
                </span>
                <span className="w-8 h-8 rounded-xl bg-surface-container-high text-secondary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">
                    shopping_basket
                  </span>
                </span>
              </div>
              <div className="mt-space-sm">
                <div className="font-headline-md text-headline-md font-bold text-on-surface">
                  {kpis.avgOrderValueEgp}{" "}
                  <span className="font-label-sm text-label-sm text-secondary">
                    ج.م
                  </span>
                </div>
                <div className="flex items-center gap-1 mt-1 text-tertiary font-label-sm text-label-sm">
                  <span className="material-symbols-outlined text-[14px]">
                    arrow_upward
                  </span>
                  <span>{kpis.avgOrderDeltaPct} زيادة متدرجة</span>
                </div>
              </div>
              <span className="mt-space-sm font-label-sm text-[10px] text-secondary">
                سلة الشراء الأكثر نمواً
              </span>
            </div>

            {/* 10: Total Wallets Balances */}
            <div className="flex flex-col justify-between p-space-md rounded-2xl bg-surface-container-low shadow-md hover:-translate-y-0.5 transition-transform duration-300 border border-surface-container-highest/30">
              <div className="flex items-center justify-between">
                <span className="font-label-md text-label-md text-secondary">
                  إجمالي أرصدة المحافظ
                </span>
                <span className="w-8 h-8 rounded-xl bg-tertiary/10 text-tertiary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">
                    account_balance_wallet
                  </span>
                </span>
              </div>
              <div className="mt-space-sm">
                <div className="font-headline-md text-headline-md font-bold text-on-surface">
                  {kpis.totalWalletsBalanceEgp.toLocaleString("en-US")}{" "}
                  <span className="font-label-sm text-label-sm text-secondary">
                    ج.م
                  </span>
                </div>
                <div className="flex items-center justify-between mt-1 text-secondary font-label-sm text-label-sm">
                  <span>سيولة فورية</span>
                  <span className="text-tertiary font-bold">جاهزة للشراء</span>
                </div>
              </div>
              <span className="mt-space-sm font-label-sm text-[10px] text-secondary">
                ضمانات بنكية وإيداعات معتمدة
              </span>
            </div>
          </section>

          {/* CHARTS SECTION (Recharts) */}
          <AdminCharts
            timeSeriesByGranularity={overview.timeSeriesByGranularity}
            ordersByStatus={overview.ordersByStatus}
            salesBySection={overview.salesBySection}
            depositsByMethod={overview.depositsByMethod}
            totalSalesEgp={kpis.totalSalesEgp}
            totalOrdersCount={kpis.ordersCount}
            totalWalletsEgp={kpis.totalWalletsBalanceEgp}
            comparePrevious={comparePrevious}
          />

          {/* OPERATIONAL ACTION TABLES ROW */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-space-md">
            {/* Panel 1: Orders Needing Attention (7 cols) */}
            <div className="lg:col-span-7 p-space-md rounded-2xl bg-surface-container-low shadow-xl flex flex-col justify-between border border-surface-container-highest/30">
              <div>
                <div className="flex items-center justify-between pb-space-sm border-b border-surface-container-highest/40">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-error animate-ping" />
                    <h2 className="font-title-md text-title-md font-bold text-on-surface">
                      طلبات تحتاج انتباه ومعالجة فورية
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container font-label-sm text-[10px] font-bold">
                      {overview.attentionOrders.length} معلقة
                    </span>
                  </div>
                  <Link
                    href="/admin/orders/queue"
                    className="text-secondary hover:text-primary-container font-label-sm text-label-sm cursor-pointer"
                  >
                    عرض كل المتعثرات ←
                  </Link>
                </div>

                <div className="overflow-x-auto mt-space-sm">
                  <table className="w-full text-right border-collapse">
                    <thead>
                      <tr className="text-secondary font-label-sm text-label-sm border-b border-surface-container-highest/30">
                        <th className="py-2.5 px-3">رقم الطلب</th>
                        <th className="py-2.5 px-3">المنتج / الخدمة</th>
                        <th className="py-2.5 px-3">العميل</th>
                        <th className="py-2.5 px-3">المبلغ</th>
                        <th className="py-2.5 px-3">سبب التعثر</th>
                        <th className="py-2.5 px-3">منذ</th>
                        <th className="py-2.5 px-3 text-center">الإجراء</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-container-highest/20 font-body-md text-body-md">
                      {overview.attentionOrders.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-8 text-center text-secondary text-xs"
                          >
                            لا توجد طلبات متعثرة أو بانتظار الانتباه حالياً
                          </td>
                        </tr>
                      ) : (
                        overview.attentionOrders.map((row) => (
                        <tr
                          key={row.orderId}
                          className="hover:bg-surface-container-high/40 transition-colors"
                        >
                          <td
                            dir="ltr"
                            className="py-3 px-3 font-mono font-bold text-primary-container text-right"
                          >
                            {row.orderId}
                          </td>
                          <td className="py-3 px-3 font-bold text-on-surface">
                            {row.productName}
                          </td>
                          <td className="py-3 px-3">
                            <div className="text-on-surface font-medium leading-tight">
                              {row.customerName}
                            </div>
                            <div className="text-secondary font-label-sm text-[10px]">
                              {row.customerMeta}
                            </div>
                          </td>
                          <td className="py-3 px-3 font-bold text-on-surface">
                            {row.amountEgp} ج.م
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center gap-1 font-label-sm text-[11px] px-2 py-0.5 rounded-md ${
                                row.issueTone === "error"
                                  ? "text-error bg-error-container/30"
                                  : "text-[#F5B942] bg-[#F5B942]/15"
                              }`}
                            >
                              <span className="material-symbols-outlined text-[12px]">
                                {row.issueIcon}
                              </span>
                              <span>{row.issueLabel}</span>
                            </span>
                          </td>
                          <td className="py-3 px-3 text-secondary font-label-sm text-[11px]">
                            {row.sinceText}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <Link
                                href={`/admin/orders/${row.orderId.replace(/^#/, "")}`}
                                title="عرض التفاصيل"
                                className="p-1 rounded-lg bg-surface-container-high hover:bg-surface-bright text-secondary hover:text-on-surface cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[16px]">
                                  visibility
                                </span>
                              </Link>
                              <button
                                type="button"
                                onClick={() =>
                                  showToast(
                                    `تم تنفيذ إجراء (${row.primaryActionLabel}) للطلب ${row.orderId}`
                                  )
                                }
                                className="px-2 py-1 rounded-lg bg-primary-container text-on-primary-container font-label-sm text-[11px] font-bold hover:opacity-90 cursor-pointer whitespace-nowrap"
                              >
                                {row.primaryActionLabel}
                              </button>
                            </div>
                          </td>
                        </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Panel 2: Pending Deposits Approval Panel (5 cols) */}
            <div className="lg:col-span-5 p-space-md rounded-2xl bg-surface-container-low shadow-xl flex flex-col justify-between border border-surface-container-highest/30">
              <div>
                <div className="flex items-center justify-between pb-space-sm border-b border-surface-container-highest/40">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[20px] text-primary-container">
                      mark_email_unread
                    </span>
                    <h2 className="font-title-md text-title-md font-bold text-on-surface">
                      إيداعات بانتظار المراجعة والاعتماد
                    </h2>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label-sm text-[10px] font-bold">
                    {pendingDeposits.length} طلبات
                  </span>
                </div>

                {/* Business Rule Security Note */}
                <div className="mt-space-sm p-2.5 rounded-xl bg-surface-container-high/70 flex items-start gap-2 text-secondary font-label-sm text-[11px]">
                  <span className="material-symbols-outlined text-[16px] text-primary-container mt-0.5 shrink-0">
                    info
                  </span>
                  <span>
                    تنبيه أمني: الإيداع المعلق لا يضاف لمحفظة العميل حتى القبول
                    والاعتماد الرسمي ومطابقة رسالة البنك.
                  </span>
                </div>

                <div className="space-y-space-sm mt-space-sm">
                  {pendingDeposits.length > 0 ? (
                    pendingDeposits.map((dep) => (
                      <div
                        key={dep.depositId}
                        className="p-space-sm rounded-xl bg-surface-container-high/60 flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                dir="ltr"
                                className="font-mono font-bold text-primary-container"
                                title={dep.depositId}
                              >
                                {dep.depositNumber
                                  ? `#${dep.depositNumber}`
                                  : dep.depositId}
                              </span>
                              <span className="font-bold text-on-surface">
                                {dep.customerName}
                              </span>
                            </div>
                            <div className="font-label-sm text-[10px] text-secondary mt-0.5">
                              {dep.methodSubtitle}
                            </div>
                          </div>
                          <div className="text-left">
                            <div className="font-bold text-tertiary font-title-md text-title-md">
                              {dep.amountEgp.toLocaleString("en-US")} ج.م
                            </div>
                            <div className="font-label-sm text-[10px] text-secondary">
                              {dep.sinceText}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1 border-t border-surface-container-highest/30">
                          <button
                            type="button"
                            onClick={() => setReceiptModalDeposit(dep)}
                            className="inline-flex items-center gap-1 font-label-sm text-[11px] text-secondary hover:text-on-surface cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[14px]">
                              receipt
                            </span>
                            <span>معاينة الإيصال</span>
                          </button>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleRejectDeposit(dep)}
                              className="px-2.5 py-1 rounded-lg bg-error-container text-on-error-container font-label-sm text-label-sm font-bold hover:opacity-90 cursor-pointer"
                            >
                              رفض
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApproveDeposit(dep)}
                              className="px-3 py-1 rounded-lg bg-tertiary-container text-on-tertiary-container font-label-sm text-label-sm font-bold shadow-md hover:opacity-90 cursor-pointer"
                            >
                              قبول واعتماد
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-6 text-center rounded-xl bg-surface-container-high/30 text-secondary text-xs">
                      لا توجد إيداعات معلقة بانتظار المراجعة حالياً
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* RECENT ORDERS COMPREHENSIVE TABLE */}
          <section className="p-space-md rounded-2xl bg-surface-container-low shadow-xl border border-surface-container-highest/30">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-space-sm pb-space-sm border-b border-surface-container-highest/40">
              <div>
                <h2 className="font-title-md text-title-md font-bold text-on-surface">
                  آخر الطلبات المنفذة في المتجر
                </h2>
                <p className="font-label-sm text-label-sm text-secondary">
                  سجل لحظي بجميع عمليات الشحن والبطاقات الصادرة آلياً ويدوياً
                </p>
              </div>
              <div className="flex items-center gap-space-xs">
                <input
                  type="text"
                  value={recentOrdersFilter}
                  onChange={(e) => setRecentOrdersFilter(e.target.value)}
                  placeholder="فلترة سريعة للطلبات..."
                  className="px-3 py-1.5 rounded-xl bg-surface-container text-on-surface font-body-md text-body-md placeholder:text-secondary focus:outline-none focus:ring-1 focus:ring-primary-container"
                />
                {recentOrdersFilter && (
                  <button
                    type="button"
                    onClick={() => setRecentOrdersFilter("")}
                    className="px-3 py-1.5 rounded-xl bg-surface-container-high text-on-surface font-label-md text-label-md hover:bg-surface-bright cursor-pointer"
                  >
                    مسح
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto mt-space-sm">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="text-secondary font-label-sm text-label-sm border-b border-surface-container-highest/30">
                    <th className="py-2.5 px-3">رقم الطلب</th>
                    <th className="py-2.5 px-3">المنتج والخدمة</th>
                    <th className="py-2.5 px-3">العميل</th>
                    <th className="py-2.5 px-3">التاريخ والوقت</th>
                    <th className="py-2.5 px-3">المبلغ</th>
                    <th className="py-2.5 px-3">المصدر</th>
                    <th className="py-2.5 px-3">طريقة التسليم</th>
                    <th className="py-2.5 px-3">الحالة</th>
                    <th className="py-2.5 px-3 text-center">تفاصيل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container-highest/20 font-body-md text-body-md">
                  {filteredRecentOrders.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-8 text-center text-secondary text-xs"
                      >
                        {recentOrdersFilter || searchQuery
                          ? "لا توجد طلبات مطابقة لنتيجة البحث"
                          : "لا توجد طلبات منفذة مسجلة بعد"}
                      </td>
                    </tr>
                  ) : (
                    filteredRecentOrders.map((row) => (
                    <tr
                      key={row.orderId}
                      className="hover:bg-surface-container-high/30 transition-colors"
                    >
                      <td
                        dir="ltr"
                        className="py-3 px-3 font-mono font-bold text-primary-container text-right"
                      >
                        {row.orderId}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-on-surface">
                          {row.productName}
                        </div>
                        <div className="font-label-sm text-[10px] text-secondary">
                          {row.productMeta}
                        </div>
                      </td>
                      <td className="py-3 px-3">{row.customerName}</td>
                      <td className="py-3 px-3 text-secondary font-label-sm text-[11px]">
                        {row.dateTime}
                      </td>
                      <td className="py-3 px-3 font-bold text-on-surface">
                        {row.amountEgp} ج.م
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded bg-surface-container-high font-label-sm text-[10px] text-secondary">
                          {row.source}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-xs text-secondary">
                        {row.deliveryMethod}
                      </td>
                      <td className="py-3 px-3">
                        <AdminStatusBadge status={row.status} />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <Link
                          href={`/admin/orders/${row.orderId.replace(/^#/, "")}`}
                          aria-label={`تفاصيل ${row.orderId}`}
                          className="p-1 text-secondary hover:text-primary-container inline-flex items-center justify-center"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            visibility
                          </span>
                        </Link>
                      </td>
                    </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* RANKINGS ROW: TOP SELLING PRODUCTS (8 COLS) + TOP CUSTOMERS (4 COLS) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-space-md">
            <div className="lg:col-span-8 p-space-md rounded-2xl bg-surface-container-low shadow-xl border border-surface-container-highest/30">
              <div className="flex items-center justify-between pb-space-sm border-b border-surface-container-highest/40 mb-space-sm">
                <h2 className="font-title-md text-title-md font-bold text-on-surface">
                  المنتجات الأكثر مبيعاً
                </h2>
                <span className="font-label-sm text-label-sm text-primary-container font-bold">
                  أعلى 5 منتجات طلباً
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="text-secondary font-label-sm text-label-sm border-b border-surface-container-highest/30">
                      <th className="py-2 px-3">المنتج</th>
                      <th className="py-2 px-3">القسم</th>
                      <th className="py-2 px-3">عدد الطلبات</th>
                      <th className="py-2 px-3">الإيرادات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-container-highest/20 font-body-md text-body-md">
                    {overview.topProducts.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-8 text-center text-secondary text-xs"
                        >
                          لا توجد مبيعات منتجات مسجلة بعد
                        </td>
                      </tr>
                    ) : (
                      overview.topProducts.map((prod) => (
                      <tr
                        key={prod.id}
                        className="hover:bg-surface-container-high/30 transition-colors"
                      >
                        <td className="py-2.5 px-3 font-bold text-on-surface">
                          {prod.name}
                        </td>
                        <td className="py-2.5 px-3 text-secondary text-xs">
                          {prod.category}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-tertiary">
                          {prod.ordersCount}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-primary-container">
                          {prod.revenueEgp.toLocaleString("en-US")} ج.م
                        </td>
                      </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-4 p-space-md rounded-2xl bg-surface-container-low shadow-xl border border-surface-container-highest/30">
              <div className="flex items-center justify-between pb-space-sm border-b border-surface-container-highest/40 mb-space-sm">
                <h2 className="font-title-md text-title-md font-bold text-on-surface">
                  أفضل العملاء
                </h2>
                <span className="font-label-sm text-label-sm text-secondary">
                  حسب المشتريات المكتملة
                </span>
              </div>
              <div className="space-y-2.5">
                {overview.topCustomers.length === 0 ? (
                  <div className="p-6 text-center rounded-xl bg-surface-container-high/30 text-secondary text-xs">
                    لا توجد مشتريات مكتملة للعملاء بعد
                  </div>
                ) : (
                  overview.topCustomers.map((cust) => (
                  <div
                    key={cust.id}
                    className="p-3 rounded-xl bg-surface-container-high/50 flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-on-surface">
                          {cust.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            cust.tier === "VIP"
                              ? "bg-primary-container text-on-primary-container"
                              : cust.tier === "GOLD"
                                ? "bg-primary-container/20 text-primary-container"
                                : "bg-secondary-container text-secondary"
                          }`}
                        >
                          {cust.tier}
                        </span>
                      </div>
                      <span className="text-[11px] text-secondary">
                        {cust.ordersCount} طلباً مكتملاً
                      </span>
                    </div>
                    <strong className="text-sm text-tertiary">
                      {cust.totalSpentEgp.toLocaleString("en-US")} ج.م
                    </strong>
                  </div>
                  ))
                )}
              </div>
            </div>
          </section>

          {/* SIDE WIDGETS ROW: LEVELS DISTRIBUTION + PROVIDERS STATUS + RECENT ACTIVITY */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-space-md">
            {/* Widget 1: Customer Levels Distribution */}
            <div className="p-space-md rounded-2xl bg-surface-container-low shadow-xl border border-surface-container-highest/30 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-title-md text-title-md font-bold text-on-surface">
                  توزيع مستويات العملاء
                </h3>
                <span className="text-[10px] text-secondary">
                  تُحتسب من المشتريات فقط
                </span>
              </div>
              <div className="space-y-3">
                {overview.customerLevels.length === 0 ? (
                  <div className="p-6 text-center rounded-xl bg-surface-container-high/30 text-secondary text-xs">
                    لا توجد بيانات لتوزيع المستويات بعد
                  </div>
                ) : (
                  overview.customerLevels.map((lvl) => (
                  <div key={lvl.tier}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-bold text-on-surface">
                        {lvl.labelAr}
                      </span>
                      <span className="text-secondary">
                        {lvl.usersCount.toLocaleString("en-US")} عميل (
                        {lvl.sharePct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-surface-container-high overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${lvl.sharePct}%`,
                          backgroundColor: lvl.color,
                        }}
                      />
                    </div>
                  </div>
                  ))
                )}
              </div>
            </div>

            {/* Widget 2: Provider Status (Placeholder Only) */}
            <div className="p-space-md rounded-2xl bg-surface-container-low shadow-xl border border-surface-container-highest/30 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-title-md text-title-md font-bold text-on-surface">
                  حالة المزودين
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded bg-surface-container-high text-secondary">
                  مراقبة الحالة
                </span>
              </div>
              <div className="space-y-2.5">
                {overview.providerStatuses.length === 0 ? (
                  <div className="p-6 text-center rounded-xl bg-surface-container-high/30 text-secondary text-xs">
                    لا توجد مزودات متصلة مسجلة حالياً
                  </div>
                ) : (
                  overview.providerStatuses.map((prov) => (
                  <div
                    key={prov.id}
                    className="p-2.5 rounded-xl bg-surface-container-high/50 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-bold text-on-surface">
                        {prov.name}
                      </div>
                      <span className="text-[10px] text-secondary">
                        {prov.category}
                      </span>
                    </div>
                    <div className="text-left">
                      <span
                        className={`inline-flex items-center gap-1 font-bold ${
                          prov.status === "online"
                            ? "text-[#00C978]"
                            : "text-[#F5B942]"
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            prov.status === "online"
                              ? "bg-[#00C978]"
                              : "bg-[#F5B942]"
                          }`}
                        />
                        {prov.status === "online" ? "متصل" : "بطء طفيف"}
                      </span>
                      <div
                        dir="ltr"
                        className="text-[10px] text-secondary mt-0.5"
                      >
                        {prov.latencyMs}ms
                      </div>
                    </div>
                  </div>
                  ))
                )}
              </div>
            </div>

            {/* Widget 3: Recent Activity Feed */}
            <div className="p-space-md rounded-2xl bg-surface-container-low shadow-xl border border-surface-container-highest/30 space-y-3">
              <h3 className="font-title-md text-title-md font-bold text-on-surface">
                نشاط حديث
              </h3>
              <div className="space-y-2.5">
                {overview.recentActivities.length === 0 ? (
                  <div className="p-6 text-center rounded-xl bg-surface-container-high/30 text-secondary text-xs">
                    لا توجد نشاطات حديثة مسجلة بعد
                  </div>
                ) : (
                  overview.recentActivities.map((act) => {
                  const toneClasses =
                    act.tone === "mint"
                      ? "bg-[#00C978]/15 text-[#00C978]"
                      : act.tone === "gold"
                        ? "bg-primary-container/20 text-primary-container"
                        : "bg-[#EF4444]/15 text-[#EF4444]";

                  return (
                    <div
                      key={act.id}
                      className="flex items-start gap-2.5 p-2 rounded-xl bg-surface-container-high/40"
                    >
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${toneClasses}`}
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          {act.icon}
                        </span>
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-on-surface leading-snug">
                          {act.title}
                        </p>
                        <span className="text-[10px] text-secondary">
                          {act.timeText}
                        </span>
                      </div>
                    </div>
                  );
                  })
                )}
              </div>
            </div>
          </section>
        </>
      )}

      {/* RECEIPT PREVIEW MODAL */}
      {receiptModalDeposit && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/80 backdrop-blur-md p-space-md"
          onClick={() => setReceiptModalDeposit(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-surface-container-low rounded-2xl p-space-md shadow-2xl border border-surface-container-highest/50"
          >
            <div className="flex items-center justify-between pb-space-sm border-b border-surface-container-highest/40">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary-container text-[22px]">
                  receipt_long
                </span>
                <h3 className="font-title-md text-title-md font-bold text-on-surface">
                  إيصال التحويل البنكي
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModalDeposit(null)}
                aria-label="إغلاق"
                className="p-1 rounded-lg text-secondary hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            <div className="space-y-space-sm my-space-md">
              <div className="p-3 rounded-xl bg-surface-container-high/60 space-y-2 text-xs">
                <div className="flex justify-between text-secondary">
                  <span>رقم الإيداع:</span>
                  <span
                    dir="ltr"
                    className="font-mono font-bold text-primary-container"
                    title={receiptModalDeposit.depositId}
                  >
                    {receiptModalDeposit.depositNumber
                      ? `#${receiptModalDeposit.depositNumber}`
                      : receiptModalDeposit.depositId}
                  </span>
                </div>
                <div className="flex justify-between text-secondary">
                  <span>اسم العميل:</span>
                  <span className="font-bold text-on-surface">
                    {receiptModalDeposit.customerName}
                  </span>
                </div>
                <div className="flex justify-between text-secondary">
                  <span>المبلغ المحول:</span>
                  <span className="font-bold text-tertiary text-sm">
                    {receiptModalDeposit.amountEgp.toLocaleString("en-US")} ج.م
                  </span>
                </div>
                <div className="flex justify-between text-secondary">
                  <span>وسيلة التحويل:</span>
                  <span className="text-on-surface font-semibold">
                    {receiptModalDeposit.methodName}
                  </span>
                </div>
                <div className="flex justify-between text-secondary">
                  <span>الرقم المرجعي / الرسالة:</span>
                  <span dir="ltr" className="font-mono text-on-surface">
                    {receiptModalDeposit.referenceCode}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-space-sm pt-space-xs">
              <button
                type="button"
                onClick={() => handleApproveDeposit(receiptModalDeposit)}
                className="flex-1 py-2.5 rounded-xl bg-tertiary-container text-on-tertiary-container font-label-md text-label-md font-bold text-center shadow-md cursor-pointer"
              >
                اعتماد وإيداع بالمحفظة
              </button>
              <button
                type="button"
                onClick={() => handleRejectDeposit(receiptModalDeposit)}
                className="px-4 py-2.5 rounded-xl bg-error-container text-on-error-container font-label-md text-label-md font-bold text-center cursor-pointer"
              >
                رفض
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
