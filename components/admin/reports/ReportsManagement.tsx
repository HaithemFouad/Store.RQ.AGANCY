"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminPageSkeleton } from "@/components/admin/AdminStateFeedback";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  fetchAdminReportsOverviewApi,
  type AdminReportsOverview,
  type ReportDateRangeKey,
} from "@/lib/api/admin-reports";

type DateRangeKey = ReportDateRangeKey;

const money = (v: number) =>
  `${Number(v || 0).toLocaleString("en-US", { maximumFractionDigits: 2 })} ج.م`;

export function ReportsManagement() {
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [range, setRange] = useState<DateRangeKey>("30days");
  const [report, setReport] = useState<AdminReportsOverview | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadReport = useCallback(
    async (selectedRange: DateRangeKey, isInitial: boolean) => {
      if (isInitial) {
        setInitialLoading(true);
      } else {
        setRefreshing(true);
      }
      setLoadError(null);
      try {
        const data = await fetchAdminReportsOverviewApi(selectedRange);
        setReport(data);
      } catch (err) {
        setLoadError(
          err instanceof Error
            ? err.message
            : "تعذر تحميل بيانات التقارير المالية."
        );
      } finally {
        setInitialLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadReport(range, report === null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range, loadReport]);

  const series = report?.series ?? [];
  const totalSales = report?.kpis.totalSales ?? 0;
  const totalProfit = report?.kpis.totalProfit ?? 0;
  const totalDeposits = report?.kpis.totalDeposits ?? 0;
  const profitMarginPct = String(report?.kpis.profitMarginPct ?? 0);
  const depositsCount = report?.kpis.depositsCount ?? 0;
  const totalCustomers = report?.kpis.totalCustomers ?? 0;
  const ordersCount = report?.kpis.ordersCount ?? 0;
  const providerPerf = report?.providerPerf ?? [];
  const paymentGatewaysPerf = report?.paymentGatewaysPerf ?? [];

  const handleExportCsv = () => {
    const headers = [
      "الفترة",
      "المبيعات (ج.م)",
      "صافي الربح (ج.م)",
      "الإيداعات (ج.م)",
    ];
    const rows = series.map((r) => [r.label, r.sales, r.profit, r.deposits]);
    const csv =
      "\uFEFF" +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rokn-financial-report-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    setToast("تم تصدير التقرير المالي بصيغة CSV بنجاح");
    setTimeout(() => setToast(null), 3500);
  };

  if (initialLoading) {
    return <AdminPageSkeleton variant="dashboard" />;
  }

  if (loadError && !report) {
    return (
      <div className="rounded-3xl border border-error/30 bg-surface-container-low p-10 text-center space-y-4">
        <span className="material-symbols-outlined text-[40px] text-error">
          error
        </span>
        <div className="space-y-1">
          <h2 className="font-headline-md text-base font-black text-on-surface">
            تعذر تحميل مركز التقارير
          </h2>
          <p className="text-xs text-on-surface-variant max-w-md mx-auto">
            {loadError}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadReport(range, true)}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">refresh</span>
          <span>إعادة المحاولة</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-5 left-5 z-[120] flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-surface-container-high border border-tertiary/40 text-tertiary shadow-2xl text-xs font-bold">
          <span className="material-symbols-outlined text-[18px]">
            download_done
          </span>
          <span>{toast}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-l from-surface-container-high via-surface-container-low to-surface-container-lowest border border-primary-container/25 p-5 md:p-6 shadow-2xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-container/15 border border-primary-container/30 text-primary-container text-[11px] font-bold">
            <span className="material-symbols-outlined text-[15px]">
              analytics
            </span>
            <span>التقارير المالية والتحليل التشغيلي</span>
          </div>
          <h1 className="mt-1.5 font-headline-lg text-xl md:text-2xl font-black text-on-surface">
            مركز التقارير والتحليلات — ركن روقان ستور
          </h1>
          <p className="text-xs text-on-surface-variant mt-0.5">
            تحليل الإيرادات، صافي الأرباح، أداء مزودي الشحن التلقائي، وتدفقات
            الإيداع حسب البوابة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl bg-surface-container border border-surface-container-highest p-1 text-xs">
            {(
              [
                ["today", "اليوم"],
                ["7days", "7 أيام"],
                ["30days", "30 يوماً"],
                ["year", "السنة"],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                disabled={refreshing}
                onClick={() => setRange(k)}
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer disabled:opacity-60 ${
                  range === k
                    ? "bg-primary-container text-on-primary-container"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-tertiary text-on-tertiary text-xs font-black cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px]">
              download
            </span>
            <span>تصدير CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-surface-container-low border border-primary-container/25 p-4 space-y-1 shadow-lg">
          <span className="text-xs text-on-surface-variant font-bold">
            إجمالي المبيعات (الفترة المحددة)
          </span>
          <strong className="block font-headline-md text-xl md:text-2xl font-black text-on-surface tabular-nums">
            {money(totalSales)}
          </strong>
          <span className="text-[11px] text-tertiary font-bold">
            هامش ربح {profitMarginPct}%
          </span>
        </div>

        <div className="rounded-2xl bg-surface-container-low border border-tertiary/25 p-4 space-y-1 shadow-lg">
          <span className="text-xs text-on-surface-variant font-bold">
            صافي الأرباح التقديري
          </span>
          <strong className="block font-headline-md text-xl md:text-2xl font-black text-tertiary tabular-nums">
            {money(totalProfit)}
          </strong>
          <span className="text-[11px] text-on-surface-variant">
            بعد خصم تكاليف المزودين
          </span>
        </div>

        <div className="rounded-2xl bg-surface-container-low border border-secondary/25 p-4 space-y-1 shadow-lg">
          <span className="text-xs text-on-surface-variant font-bold">
            إجمالي شحن المحافظ (الإيداعات)
          </span>
          <strong className="block font-headline-md text-xl md:text-2xl font-black text-secondary tabular-nums">
            {money(totalDeposits)}
          </strong>
          <span className="text-[11px] text-on-surface-variant">
            {depositsCount} طلب إيداع مسجل حالياً
          </span>
        </div>

        <div className="rounded-2xl bg-surface-container-low border border-primary-container/25 p-4 space-y-1 shadow-lg">
          <span className="text-xs text-on-surface-variant font-bold">
            إجمالي العملاء والموزعين
          </span>
          <strong className="block font-headline-md text-xl md:text-2xl font-black text-primary-container tabular-nums">
            {totalCustomers} عميل
          </strong>
          <span className="text-[11px] text-on-surface-variant">
            {ordersCount} طلبات في الفترة المحددة
          </span>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Sales & Profit Area Chart */}
        <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 p-5 space-y-4 shadow-xl">
          <div>
            <h2 className="font-headline-md text-base font-black text-on-surface">
              منحنى المبيعات مقابل صافي الأرباح
            </h2>
            <p className="text-xs text-on-surface-variant">
              تطور الإيرادات والأرباح بالجنيه المصري
            </p>
          </div>
          <div className="h-72 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2c294c" />
                <XAxis dataKey="label" stroke="#9e9cb0" fontSize={11} />
                <YAxis stroke="#9e9cb0" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0e0d22",
                    borderColor: "#ffc400",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  name="المبيعات"
                  stroke="#ffc400"
                  fill="#ffc400"
                  fillOpacity={0.2}
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  name="صافي الربح"
                  stroke="#00d66c"
                  fill="#00d66c"
                  fillOpacity={0.25}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Deposits Volume Bar Chart */}
        <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 p-5 space-y-4 shadow-xl">
          <div>
            <h2 className="font-headline-md text-base font-black text-on-surface">
              حجم الإيداعات وشحن المحافظ
            </h2>
            <p className="text-xs text-on-surface-variant">
              مقارنة السيولة الداخلة عبر بوابات الدفع
            </p>
          </div>
          <div className="h-72 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2c294c" />
                <XAxis dataKey="label" stroke="#9e9cb0" fontSize={11} />
                <YAxis stroke="#9e9cb0" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0e0d22",
                    borderColor: "#a855f7",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="deposits"
                  name="الإيداعات"
                  fill="#a855f7"
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Breakdown Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Providers Performance */}
        <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 overflow-hidden shadow-xl">
          <div className="p-5 border-b border-surface-container-highest/40">
            <h3 className="font-headline-sm text-base font-black text-on-surface">
              تقرير أداء مزودي الخدمات
            </h3>
          </div>
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-surface-container-highest/40 bg-surface-container/60 text-on-surface-variant">
                <th className="px-4 py-3 font-bold">المزود</th>
                <th className="px-4 py-3 font-bold">الطلبات</th>
                <th className="px-4 py-3 font-bold">المكتملة</th>
                <th className="px-4 py-3 font-bold">الإيراد</th>
              </tr>
            </thead>
            <tbody>
              {providerPerf.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-8 text-center text-on-surface-variant"
                  >
                    لا توجد طلبات مسجلة في هذه الفترة.
                  </td>
                </tr>
              ) : (
                providerPerf.map((p) => (
                  <tr
                    key={p.provider}
                    className="border-b border-surface-container-highest/25"
                  >
                    <td className="px-4 py-3 font-bold text-on-surface">
                      {p.provider}
                    </td>
                    <td className="px-4 py-3">{p.orders}</td>
                    <td className="px-4 py-3 text-tertiary font-bold">
                      {p.completed}
                    </td>
                    <td className="px-4 py-3 font-black text-primary-container">
                      {money(p.revenue)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Payment Gateways Performance */}
        <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 overflow-hidden shadow-xl">
          <div className="p-5 border-b border-surface-container-highest/40">
            <h3 className="font-headline-sm text-base font-black text-on-surface">
              تقرير بوابات الإيداع والدفع
            </h3>
          </div>
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-surface-container-highest/40 bg-surface-container/60 text-on-surface-variant">
                <th className="px-4 py-3 font-bold">بوابة الدفع</th>
                <th className="px-4 py-3 font-bold">عدد الطلبات</th>
                <th className="px-4 py-3 font-bold">المبالغ المعتمدة</th>
              </tr>
            </thead>
            <tbody>
              {paymentGatewaysPerf.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className="px-4 py-8 text-center text-on-surface-variant"
                  >
                    لا توجد طلبات إيداع مسجلة في هذه الفترة.
                  </td>
                </tr>
              ) : (
                paymentGatewaysPerf.map((g) => (
                  <tr
                    key={g.method}
                    className="border-b border-surface-container-highest/25"
                  >
                    <td className="px-4 py-3 font-bold text-on-surface">
                      {g.method}
                    </td>
                    <td className="px-4 py-3">{g.count}</td>
                    <td className="px-4 py-3 font-black text-tertiary">
                      {money(g.approvedAmount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
