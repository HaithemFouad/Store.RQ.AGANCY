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

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

export async function fetchAdminDashboardOverview(
  dateRange: AdminDateRange
): Promise<AdminDashboardOverview> {
  const response = await fetch(
    `${API_BASE_URL}/admin/dashboard/overview?range=${encodeURIComponent(dateRange)}`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
    }
  );

  // Analytics endpoint is not yet implemented in Phase 1; return clean empty state.
  if (response.status === 404) {
    return EMPTY_DASHBOARD_OVERVIEW;
  }

  if (!response.ok) {
    let message = "تعذر تحميل بيانات لوحة التحكم من الخادم.";
    try {
      const body = (await response.json()) as { message?: string | string[] };
      if (typeof body.message === "string" && body.message.trim()) {
        message = body.message;
      } else if (Array.isArray(body.message) && body.message.length > 0) {
        message = body.message[0];
      }
    } catch {
      // ignore
    }
    throw new AdminDashboardApiError(message, response.status);
  }

  return (await response.json()) as AdminDashboardOverview;
}
