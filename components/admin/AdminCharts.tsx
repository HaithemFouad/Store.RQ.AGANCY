"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  DepositMethodItem,
  OrderStatusSlice,
  SectionSalesItem,
  TimeSeriesPoint,
} from "@/lib/mock/admin-overview";

interface AdminChartsProps {
  timeSeriesByGranularity: Record<
    "daily" | "weekly" | "monthly",
    TimeSeriesPoint[]
  >;
  ordersByStatus: OrderStatusSlice[];
  salesBySection: SectionSalesItem[];
  depositsByMethod: DepositMethodItem[];
  totalSalesEgp: number;
  totalOrdersCount: number;
  totalWalletsEgp: number;
  comparePrevious: boolean;
}

export function AdminCharts({
  timeSeriesByGranularity,
  ordersByStatus,
  salesBySection,
  depositsByMethod,
  totalSalesEgp,
  totalOrdersCount,
  totalWalletsEgp,
  comparePrevious,
}: AdminChartsProps) {
  const [metric, setMetric] = useState<"sales" | "profit" | "orders">("sales");
  const [granularity, setGranularity] = useState<
    "daily" | "weekly" | "monthly"
  >("weekly");

  const activeSeries = timeSeriesByGranularity[granularity];

  const metricLabel =
    metric === "sales"
      ? "المبيعات (ج.م)"
      : metric === "profit"
        ? "صافي الربح (ج.م)"
        : "عدد الطلبات";

  const metricColor =
    metric === "sales"
      ? "#ffc400"
      : metric === "profit"
        ? "#00C978"
        : "#d4bcf5";

  return (
    <div className="space-y-space-md">
      {/* Primary Charts Row: Area/Line (8 cols) + Donut (4 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-space-md">
        {/* Chart 1: Sales / Profit / Orders Over Time */}
        <div className="lg:col-span-8 flex flex-col justify-between p-space-md rounded-2xl bg-surface-container-low shadow-xl border border-surface-container-highest/30">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-space-sm pb-space-sm border-b border-surface-container-highest/40">
            <div>
              <h2 className="font-title-md text-title-md font-bold text-on-surface">
                المبيعات والأرباح عبر الوقت
              </h2>
              <p className="font-label-sm text-label-sm text-secondary">
                تتبع نمو الإيرادات اليومية وتوزيع الأرباح الحقيقية
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-space-xs">
              {/* Metric Toggle */}
              <div className="inline-flex p-1 rounded-xl bg-surface-container-high text-secondary">
                {(
                  [
                    { id: "sales", label: "المبيعات" },
                    { id: "profit", label: "صافي الربح" },
                    { id: "orders", label: "الطلبات" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMetric(item.id)}
                    className={`px-2.5 py-1 rounded-lg font-label-sm text-label-sm transition-all cursor-pointer ${
                      metric === item.id
                        ? "bg-primary-container text-on-primary-container font-bold"
                        : "hover:text-on-surface"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Granularity Toggle */}
              <div className="inline-flex p-1 rounded-xl bg-surface-container-high text-secondary">
                {(
                  [
                    { id: "daily", label: "يومي" },
                    { id: "weekly", label: "أسبوعي" },
                    { id: "monthly", label: "شهري" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setGranularity(item.id)}
                    className={`px-2 py-1 rounded-lg font-label-sm text-label-sm transition-all cursor-pointer ${
                      granularity === item.id
                        ? "bg-surface-container-highest text-on-surface font-bold"
                        : "hover:text-on-surface"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-space-md py-space-sm text-secondary font-label-sm text-label-sm">
            <div className="flex items-center gap-2">
              <span
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: metricColor }}
              />
              <span className="text-on-surface font-bold">
                {metricLabel}: {totalSalesEgp.toLocaleString("en-US")} ج.م
              </span>
            </div>
            {comparePrevious && (
              <div className="flex items-center gap-2">
                <span className="w-4 border-t-2 border-dashed border-secondary" />
                <span>الفترة السابقة (مقارنة)</span>
              </div>
            )}
          </div>

          <div className="w-full h-64" dir="ltr">
            {activeSeries.length === 0 ? (
              <div
                dir="rtl"
                className="w-full h-full rounded-xl bg-surface-container-high/30 border border-surface-container-highest/30 flex flex-col items-center justify-center gap-2 text-secondary text-xs"
              >
                <span className="material-symbols-outlined text-[28px] text-secondary/70">
                  show_chart
                </span>
                <span>لا توجد بيانات زمنية مسجلة لهذه الفترة</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={activeSeries}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="adminMetricGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor={metricColor}
                      stopOpacity={0.35}
                    />
                    <stop
                      offset="100%"
                      stopColor={metricColor}
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="#333151"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  stroke="#9c8f78"
                  tick={{ fill: "#d4bcf5", fontSize: 11 }}
                />
                <YAxis
                  stroke="#9c8f78"
                  tick={{ fill: "#d4bcf5", fontSize: 11 }}
                  width={54}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#282645",
                    borderColor: "#513d6d",
                    borderRadius: "12px",
                    color: "#e3dfff",
                    fontSize: "12px",
                  }}
                />
                {comparePrevious && metric === "sales" && (
                  <Area
                    type="monotone"
                    dataKey="previousSales"
                    name="الفترة السابقة"
                    stroke="#8E8AAB"
                    strokeDasharray="4 4"
                    fill="none"
                    strokeWidth={2}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey={metric}
                  name={metricLabel}
                  stroke={metricColor}
                  fill="url(#adminMetricGradient)"
                  strokeWidth={3}
                />
              </AreaChart>
            </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Chart 2: Orders by Status Donut (4 cols) */}
        <div className="lg:col-span-4 flex flex-col justify-between p-space-md rounded-2xl bg-surface-container-low shadow-xl border border-surface-container-highest/30">
          <div className="flex items-center justify-between pb-space-sm border-b border-surface-container-highest/40">
            <div>
              <h2 className="font-title-md text-title-md font-bold text-on-surface">
                الطلبات حسب الحالة
              </h2>
              <p className="font-label-sm text-label-sm text-secondary">
                إجمالي {totalOrdersCount.toLocaleString("en-US")} طلب في الفترة
              </p>
            </div>
            <span className="material-symbols-outlined text-secondary text-[20px]">
              donut_large
            </span>
          </div>

          <div className="relative h-48 w-full my-space-xs" dir="ltr">
            {ordersByStatus.length === 0 ? (
              <div
                dir="rtl"
                className="w-full h-full rounded-xl bg-surface-container-high/30 border border-surface-container-highest/30 flex flex-col items-center justify-center gap-1.5 text-secondary text-xs"
              >
                <span className="material-symbols-outlined text-[26px] text-secondary/70">
                  donut_large
                </span>
                <span>لا توجد طلبات في هذه الفترة</span>
              </div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={ordersByStatus}
                  dataKey="count"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={76}
                  paddingAngle={2}
                  stroke="none"
                >
                  {ordersByStatus.map((entry) => (
                    <Cell key={entry.status} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#282645",
                    borderColor: "#513d6d",
                    borderRadius: "10px",
                    color: "#e3dfff",
                    fontSize: "12px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
              <span className="font-headline-md text-headline-md font-extrabold text-on-surface leading-tight">
                {totalOrdersCount.toLocaleString("en-US")}
              </span>
              <span className="font-label-sm text-label-sm text-secondary">
                إجمالي الطلبات
              </span>
            </div>
              </>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 text-secondary font-label-sm text-label-sm">
            {ordersByStatus.length === 0 ? (
              <div className="col-span-2 p-2.5 text-center rounded-lg bg-surface-container-high/40 text-xs">
                لا توجد حالات لعرضها
              </div>
            ) : (
              ordersByStatus.map((slice) => (
              <div
                key={slice.status}
                className="flex items-center justify-between p-1.5 rounded-lg bg-surface-container-high/60"
              >
                <span className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span>{slice.label}</span>
                </span>
                <span className="font-bold text-on-surface">
                  {slice.count.toLocaleString("en-US")}
                </span>
              </div>
            ))
            )}
          </div>
        </div>
      </section>

      {/* Secondary Charts Row: Sales by Section & Deposits by Payment Method */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
        <div className="p-space-md rounded-2xl bg-surface-container-low shadow-md flex flex-col justify-between border border-surface-container-highest/30">
          <div className="flex items-center justify-between mb-space-sm">
            <h3 className="font-title-md text-title-md font-bold text-on-surface">
              المبيعات حسب القسم الرئيسي
            </h3>
            <span className="font-label-sm text-label-sm text-secondary">
              إجمالي {totalSalesEgp.toLocaleString("en-US")} ج.م
            </span>
          </div>
          <div className="space-y-3">
            {salesBySection.length === 0 ? (
              <div className="p-6 text-center rounded-xl bg-surface-container-high/30 text-secondary text-xs">
                لا توجد مبيعات مسجلة للأقسام بعد
              </div>
            ) : (
              salesBySection.map((item) => (
              <div key={item.id}>
                <div className="flex items-center justify-between font-label-md text-label-md mb-1 gap-2">
                  <span className="flex items-center gap-2 text-on-surface truncate">
                    <span
                      className={`material-symbols-outlined text-[18px] ${item.textClass}`}
                    >
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className={`font-bold shrink-0 ${item.textClass}`}>
                    {item.amountEgp.toLocaleString("en-US")} ج.م (
                    {item.sharePct}%)
                  </span>
                </div>
                <div className="w-full bg-surface-container-high rounded-full h-2.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${item.barClass}`}
                    style={{ width: `${item.sharePct}%` }}
                  />
                </div>
              </div>
            ))
            )}
          </div>
        </div>

        <div className="p-space-md rounded-2xl bg-surface-container-low shadow-md flex flex-col justify-between border border-surface-container-highest/30">
          <div className="flex items-center justify-between mb-space-sm">
            <h3 className="font-title-md text-title-md font-bold text-on-surface">
              الإيداعات حسب وسيلة الدفع
            </h3>
            <span className="font-label-sm text-label-sm text-secondary">
              {totalWalletsEgp.toLocaleString("en-US")} ج.م هذا الشهر
            </span>
          </div>
          <div className="space-y-3">
            {depositsByMethod.length === 0 ? (
              <div className="p-6 text-center rounded-xl bg-surface-container-high/30 text-secondary text-xs">
                لا توجد إيداعات مسجلة لوسائل الدفع بعد
              </div>
            ) : (
              depositsByMethod.map((method) => (
              <div key={method.id}>
                <div className="flex items-center justify-between font-label-md text-label-md mb-1 gap-2">
                  <span className="flex items-center gap-2 text-on-surface truncate">
                    <span
                      className={`w-3 h-3 rounded-full shrink-0 ${method.colorClass}`}
                    />
                    <span className="truncate">{method.label}</span>
                  </span>
                  <span className="font-bold text-on-surface shrink-0">
                    {method.amountEgp.toLocaleString("en-US")} ج.م{" "}
                    <span className="text-secondary">({method.sharePct}%)</span>
                  </span>
                </div>
                <div className="w-full bg-surface-container-high rounded-full h-2.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${method.colorClass}`}
                    style={{ width: `${method.sharePct}%` }}
                  />
                </div>
              </div>
            ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
