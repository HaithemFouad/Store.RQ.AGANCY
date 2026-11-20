"use client";

import { useEffect, useMemo, useState } from "react";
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
import { getCustomers } from "@/lib/data/customers";
import { getDepositRequests } from "@/lib/data/wallet-finance";
import { getAdminOrders } from "@/lib/mock/admin-orders";

type DateRangeKey = "today" | "7days" | "30days" | "year";

const SALES_SERIES: Record<
  DateRangeKey,
  Array<{ label: string; sales: number; profit: number; deposits: number }>
> = {
  today: [
    { label: "08:00", sales: 1200, profit: 190, deposits: 1500 },
    { label: "12:00", sales: 3450, profit: 540, deposits: 4200 },
    { label: "16:00", sales: 4900, profit: 780, deposits: 5600 },
    { label: "20:00", sales: 7800, profit: 1240, deposits: 8900 },
    { label: "23:59", sales: 9420, profit: 1510, deposits: 10200 },
  ],
  "7days": [
    { label: "السبت", sales: 14200, profit: 2270, deposits: 16500 },
    { label: "الأحد", sales: 16800, profit: 2680, deposits: 19200 },
    { label: "الإثنين", sales: 15400, profit: 2460, deposits: 17100 },
    { label: "الثلاثاء", sales: 19600, profit: 3130, deposits: 22000 },
    { label: "الأربعاء", sales: 21300, profit: 3400, deposits: 24500 },
    { label: "الخميس", sales: 25800, profit: 4120, deposits: 28900 },
    { label: "الجمعة", sales: 28400, profit: 4540, deposits: 31200 },
  ],
  "30days": [
    { label: "الأسبوع 1", sales: 92400, profit: 14780, deposits: 104000 },
    { label: "الأسبوع 2", sales: 108600, profit: 17370, deposits: 118500 },
    { label: "الأسبوع 3", sales: 121900, profit: 19500, deposits: 134000 },
    { label: "الأسبوع 4", sales: 146500, profit: 23440, deposits: 159200 },
  ],
  year: [
    { label: "Q1", sales: 980000, profit: 156800, deposits: 1050000 },
    { label: "Q2", sales: 1240000, profit: 198400, deposits: 1320000 },
    { label: "Q3", sales: 1510000, profit: 241600, deposits: 1640000 },
    { label: "Q4", sales: 1890000, profit: 302400, deposits: 2010000 },
  ],
};

const money = (v: number) =>
  `${Number(v || 0).toLocaleString("en-US", { maximumFractionDigits: 2 })} ج.م`;

export function ReportsManagement() {
  const [initialLoading, setInitialLoading] = useState(true);
  const [range, setRange] = useState<DateRangeKey>("30days");
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setInitialLoading(false), 220);
    return () => clearTimeout(timer);
  }, []);

  const orders = useMemo(() => getAdminOrders(), []);
  const deposits = useMemo(() => getDepositRequests(), []);
  const customers = useMemo(() => getCustomers(), []);

  const series = SALES_SERIES[range];

  const totalSales = series.reduce((s, x) => s + x.sales, 0);
  const totalProfit = series.reduce((s, x) => s + x.profit, 0);
  const totalDeposits = series.reduce((s, x) => s + x.deposits, 0);
  const profitMarginPct =
    totalSales > 0 ? ((totalProfit / totalSales) * 100).toFixed(1) : "0";

  const providerPerf = useMemo(() => {
    const map = new Map<
      string,
      { provider: string; orders: number; completed: number; revenue: number }
    >();
    for (const o of orders) {
      const key = o.providerName || "تنفيذ يدوي";
      const cur = map.get(key) || {
        provider: key,
        orders: 0,
        completed: 0,
        revenue: 0,
      };
      cur.orders += 1;
      if (o.status === "completed") cur.completed += 1;
      cur.revenue += o.finalPrice;
      map.set(key, cur);
    }
    return Array.from(map.values());
  }, [orders]);

  const paymentGatewaysPerf = useMemo(() => {
    const map = new Map<
      string,
      { method: string; count: number; approvedAmount: number }
    >();
    for (const d of deposits) {
      const cur = map.get(d.paymentMethod) || {
        method: d.paymentMethod,
        count: 0,
        approvedAmount: 0,
      };
      cur.count += 1;
      if (d.status === "approved") cur.approvedAmount += d.amount;
      map.set(d.paymentMethod, cur);
    }
    return Array.from(map.values());
  }, [deposits]);

  const handleExportCsv = () => {
    const headers = ["الفترة", "المبيعات (ج.م)", "صافي الربح (ج.م)", "الإيداعات (ج.م)"];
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
                onClick={() => setRange(k)}
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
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
            {deposits.length} طلب إيداع مسجل حالياً
          </span>
        </div>

        <div className="rounded-2xl bg-surface-container-low border border-primary-container/25 p-4 space-y-1 shadow-lg">
          <span className="text-xs text-on-surface-variant font-bold">
            إجمالي العملاء والموزعين
          </span>
          <strong className="block font-headline-md text-xl md:text-2xl font-black text-primary-container tabular-nums">
            {customers.length} عميل
          </strong>
          <span className="text-[11px] text-on-surface-variant">
            {orders.length} طلبات نشطة وأرشيف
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
              {providerPerf.map((p) => (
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
              ))}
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
              {paymentGatewaysPerf.map((g) => (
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
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
