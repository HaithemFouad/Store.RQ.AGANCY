import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  CustomerDeposit,
  type CustomerDepositDocument,
} from '../customers/schemas/customer-deposit.schema';
import {
  CustomerOrder,
  type CustomerOrderDocument,
} from '../customers/schemas/customer-order.schema';
import {
  Customer,
  type CustomerDocument,
} from '../customers/schemas/customer.schema';
import type { ReportRangeKey } from './dto/reports.dto';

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
  range: ReportRangeKey;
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

interface BucketDef {
  label: string;
  start: Date;
  end: Date;
}

const ARABIC_WEEKDAYS = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

@Injectable()
export class ReportsService {
  constructor(
    @InjectModel(CustomerOrder.name)
    private readonly orderModel: Model<CustomerOrderDocument>,
    @InjectModel(CustomerDeposit.name)
    private readonly depositModel: Model<CustomerDepositDocument>,
    @InjectModel(Customer.name)
    private readonly customerModel: Model<CustomerDocument>,
  ) {}

  private buildBuckets(range: ReportRangeKey, now: Date): {
    rangeStart: Date;
    rangeEnd: Date;
    buckets: BucketDef[];
  } {
    if (range === 'today') {
      const startOfDay = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        0,
        0,
        0,
        0,
      );
      const endOfDay = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        23,
        59,
        59,
        999,
      );
      const hourRanges: Array<[string, number, number]> = [
        ['04:00', 0, 4],
        ['08:00', 4, 8],
        ['12:00', 8, 12],
        ['16:00', 12, 16],
        ['20:00', 16, 20],
        ['23:59', 20, 24],
      ];
      const buckets: BucketDef[] = hourRanges.map(([label, hStart, hEnd]) => ({
        label,
        start: new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          hStart,
          0,
          0,
          0,
        ),
        end: new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          hEnd,
          0,
          0,
          0,
        ),
      }));
      return { rangeStart: startOfDay, rangeEnd: endOfDay, buckets };
    }

    if (range === '7days') {
      const buckets: BucketDef[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() - i,
          0,
          0,
          0,
          0,
        );
        const next = new Date(
          d.getFullYear(),
          d.getMonth(),
          d.getDate() + 1,
          0,
          0,
          0,
          0,
        );
        buckets.push({
          label: ARABIC_WEEKDAYS[d.getDay()],
          start: d,
          end: next,
        });
      }
      return {
        rangeStart: buckets[0].start,
        rangeEnd: buckets[buckets.length - 1].end,
        buckets,
      };
    }

    if (range === 'year') {
      const y = now.getFullYear();
      const buckets: BucketDef[] = [0, 1, 2, 3].map((q) => ({
        label: `Q${q + 1}`,
        start: new Date(y, q * 3, 1, 0, 0, 0, 0),
        end: new Date(y, q * 3 + 3, 1, 0, 0, 0, 0),
      }));
      return {
        rangeStart: buckets[0].start,
        rangeEnd: buckets[3].end,
        buckets,
      };
    }

    // Default: '30days' -> 4 buckets covering last 30 days
    const end = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      0,
      0,
    );
    const start = new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
    const stepMs = (end.getTime() - start.getTime()) / 4;
    const buckets: BucketDef[] = [0, 1, 2, 3].map((idx) => ({
      label: `الأسبوع ${idx + 1}`,
      start: new Date(start.getTime() + idx * stepMs),
      end: new Date(start.getTime() + (idx + 1) * stepMs),
    }));
    return { rangeStart: start, rangeEnd: end, buckets };
  }

  async getOverview(
    range: ReportRangeKey = '30days',
  ): Promise<AdminReportsOverview> {
    const now = new Date();
    const { rangeStart, rangeEnd, buckets } = this.buildBuckets(range, now);

    const rangeStartMs = rangeStart.getTime();
    const rangeEndMs = rangeEnd.getTime();

    const [allOrders, allDeposits, totalCustomers] = await Promise.all([
      this.orderModel
        .find()
        .select('finalPrice status fulfillmentMethod createdAt')
        .lean()
        .exec(),
      this.depositModel
        .find()
        .select('amount paymentMethod status createdAt')
        .lean()
        .exec(),
      this.customerModel.countDocuments().exec(),
    ]);

    const orders = allOrders.filter((o) => {
      const ts = new Date(o.createdAt).getTime();
      return ts >= rangeStartMs && ts < rangeEndMs;
    });

    const deposits = allDeposits.filter((d) => {
      const ts = new Date(d.createdAt).getTime();
      return ts >= rangeStartMs && ts < rangeEndMs;
    });

    const series: ReportSeriesPoint[] = buckets.map((bucket) => {
      const bStart = bucket.start.getTime();
      const bEnd = bucket.end.getTime();

      let sales = 0;
      for (const o of orders) {
        const ts = new Date(o.createdAt).getTime();
        if (ts >= bStart && ts < bEnd && o.status === 'completed') {
          sales += o.finalPrice || 0;
        }
      }

      let bucketDeposits = 0;
      for (const d of deposits) {
        const ts = new Date(d.createdAt).getTime();
        if (ts >= bStart && ts < bEnd && d.status === 'approved') {
          bucketDeposits += d.amount || 0;
        }
      }

      return {
        label: bucket.label,
        sales: Math.round(sales * 100) / 100,
        profit: 0,
        deposits: Math.round(bucketDeposits * 100) / 100,
      };
    });

    const totalSales =
      Math.round(series.reduce((sum, item) => sum + item.sales, 0) * 100) / 100;
    const totalProfit =
      Math.round(series.reduce((sum, item) => sum + item.profit, 0) * 100) /
      100;
    const totalDeposits =
      Math.round(series.reduce((sum, item) => sum + item.deposits, 0) * 100) /
      100;
    const profitMarginPct =
      totalSales > 0
        ? Math.round((totalProfit / totalSales) * 1000) / 10
        : 0;

    const providerMap = new Map<string, ProviderPerformanceRow>();
    for (const o of orders) {
      const providerName =
        o.fulfillmentMethod === 'automatic'
          ? 'شحن تلقائي (API)'
          : 'تنفيذ يدوي';
      const cur = providerMap.get(providerName) || {
        provider: providerName,
        orders: 0,
        completed: 0,
        revenue: 0,
      };
      cur.orders += 1;
      if (o.status === 'completed') {
        cur.completed += 1;
        cur.revenue += o.finalPrice || 0;
      }
      providerMap.set(providerName, cur);
    }

    const gatewayMap = new Map<string, PaymentGatewayPerformanceRow>();
    for (const d of deposits) {
      const methodName = d.paymentMethod || 'غير محدد';
      const cur = gatewayMap.get(methodName) || {
        method: methodName,
        count: 0,
        approvedAmount: 0,
      };
      cur.count += 1;
      if (d.status === 'approved') {
        cur.approvedAmount += d.amount || 0;
      }
      gatewayMap.set(methodName, cur);
    }

    return {
      range,
      kpis: {
        totalSales,
        totalProfit,
        profitMarginPct,
        totalDeposits,
        depositsCount: deposits.length,
        totalCustomers,
        ordersCount: orders.length,
      },
      series,
      providerPerf: Array.from(providerMap.values()),
      paymentGatewaysPerf: Array.from(gatewayMap.values()),
    };
  }
}
