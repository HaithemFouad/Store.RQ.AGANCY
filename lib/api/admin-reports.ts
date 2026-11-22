import { adminFetch, parseApiErrorMessage } from "@/lib/api/admin-client";

export type ReportDateRangeKey = "today" | "7days" | "30days" | "year";

export interface ReportSeriesPoint {
  label: string;
  sales: number;
  profit: number;
  deposits: number;
}

export interface ProviderPerformanceRow {
  provider: string;
  orders: number;
  completed: number;
  revenue: number;
}

export interface PaymentGatewayPerformanceRow {
  method: string;
  count: number;
  approvedAmount: number;
}

export interface AdminReportsOverview {
  range: ReportDateRangeKey;
  kpis: {
    totalSales: number;
    totalProfit: number;
    profitMarginPct: number;
    totalDeposits: number;
    depositsCount: number;
    totalCustomers: number;
    ordersCount: number;
  };
  series: ReportSeriesPoint[];
  providerPerf: ProviderPerformanceRow[];
  paymentGatewaysPerf: PaymentGatewayPerformanceRow[];
}

export class AdminReportsApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AdminReportsApiError";
    this.statusCode = statusCode;
  }
}

export async function fetchAdminReportsOverviewApi(
  range: ReportDateRangeKey
): Promise<AdminReportsOverview> {
  const response = await adminFetch(
    `/admin/reports/overview?range=${encodeURIComponent(range)}`
  );
  if (!response.ok) {
    throw new AdminReportsApiError(
      await parseApiErrorMessage(response),
      response.status
    );
  }
  return (await response.json()) as AdminReportsOverview;
}
