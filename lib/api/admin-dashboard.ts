import type {
  AdminActivityItem,
  AdminDateRange,
  AttentionOrderRow,
  CustomerLevelDistribution,
  DepositMethodItem,
  OrderStatusSlice,
  PendingDepositRow,
  ProviderStatusItem,
  RecentOrderRow,
  SectionSalesItem,
  TimeSeriesPoint,
  TopCustomerRow,
  TopProductRow,
} from "@/lib/mock/admin-overview";

export interface DashboardKpis {
  totalSalesEgp: number;
  salesDeltaPct: string;
  netProfitEgp: number;
  profitDeltaPct: string;
  profitMarginPct: number;
  ordersCount: number;
  ordersCompletionPct: number;
  ordersDeltaText: string;
  completedOrders: number;
  completedRatePct: string;
  inProgressOrders: number;
  avgFulfillmentText: string;
  failedOrders: number;
  failedDeltaText: string;
  pendingDepositsCount: number;
  pendingDepositsValueEgp: number;
  newCustomers: number;
  newCustomersDeltaPct: string;
  avgOrderValueEgp: number;
  avgOrderDeltaPct: string;
  totalWalletsBalanceEgp: number;
}

export interface AdminDashboardOverview {
  kpis: DashboardKpis;
  timeSeriesByGranularity: Record<
    "daily" | "weekly" | "monthly",
    TimeSeriesPoint[]
  >;
  ordersByStatus: OrderStatusSlice[];
  salesBySection: SectionSalesItem[];
  depositsByMethod: DepositMethodItem[];
  attentionOrders: AttentionOrderRow[];
  pendingDeposits: PendingDepositRow[];
  recentOrders: RecentOrderRow[];
  topProducts: TopProductRow[];
  topCustomers: TopCustomerRow[];
  customerLevels: CustomerLevelDistribution[];
  providerStatuses: ProviderStatusItem[];
  recentActivities: AdminActivityItem[];
  lastUpdatedAt: string | null;
}

export const EMPTY_DASHBOARD_OVERVIEW: AdminDashboardOverview = {
  kpis: {
    totalSalesEgp: 0,
    salesDeltaPct: "0%",
    netProfitEgp: 0,
    profitDeltaPct: "0%",
    profitMarginPct: 0,
    ordersCount: 0,
    ordersCompletionPct: 0,
    ordersDeltaText: "لا توجد بيانات مقارنة",
    completedOrders: 0,
    completedRatePct: "0%",
    inProgressOrders: 0,
    avgFulfillmentText: "لا توجد بيانات",
    failedOrders: 0,
    failedDeltaText: "0%",
    pendingDepositsCount: 0,
    pendingDepositsValueEgp: 0,
    newCustomers: 0,
    newCustomersDeltaPct: "0%",
    avgOrderValueEgp: 0,
    avgOrderDeltaPct: "0%",
    totalWalletsBalanceEgp: 0,
  },
  timeSeriesByGranularity: {
    daily: [],
    weekly: [],
    monthly: [],
  },
  ordersByStatus: [],
  salesBySection: [],
  depositsByMethod: [],
  attentionOrders: [],
  pendingDeposits: [],
  recentOrders: [],
  topProducts: [],
  topCustomers: [],
  customerLevels: [],
  providerStatuses: [],
  recentActivities: [],
  lastUpdatedAt: null,
};

export class AdminDashboardApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AdminDashboardApiError";
    this.statusCode = statusCode;
  }
}

import { adminFetch, parseApiErrorMessage } from "@/lib/api/admin-client";

export async function fetchAdminDashboardOverview(
  dateRange: AdminDateRange
): Promise<AdminDashboardOverview> {
  const response = await adminFetch(
    `/admin/dashboard/overview?range=${encodeURIComponent(dateRange)}`,
    { method: "GET" }
  );

  // Analytics endpoint is not yet implemented in Phase 1; return clean empty state.
  if (response.status === 404) {
    return EMPTY_DASHBOARD_OVERVIEW;
  }

  if (!response.ok) {
    const message = await parseApiErrorMessage(
      response,
      "تعذر تحميل بيانات لوحة التحكم من الخادم."
    );
    throw new AdminDashboardApiError(message, response.status);
  }

  const data = (await response.json()) as Partial<AdminDashboardOverview>;
  return {
    ...EMPTY_DASHBOARD_OVERVIEW,
    ...data,
    kpis: {
      ...EMPTY_DASHBOARD_OVERVIEW.kpis,
      ...(data.kpis ?? {}),
    },
    timeSeriesByGranularity: {
      ...EMPTY_DASHBOARD_OVERVIEW.timeSeriesByGranularity,
      ...(data.timeSeriesByGranularity ?? {}),
    },
  };
}
