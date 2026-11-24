import { BadRequestException, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  normalizeDecimalInput,
  parseDecimalToScaled,
} from '../../common/utils/provider-pricing-decimal.util';
import {
  CbeReferenceRate,
  type CbeReferenceRateDocument,
  type CbeRateStatus,
} from './schemas/cbe-reference-rate.schema';

export interface ReferenceRateResponse {
  rate: string | null;
  rateType: string;
  rateDate: string | null;
  source: string;
  fetchedAt: Date | null;
  stale: boolean;
  previousRate: string | null;
  status: CbeRateStatus;
  reason: string | null;
}

export interface RateSourceFetchResult {
  rate: string;
  rateType: string;
  rateDate: string; // YYYY-MM-DD
  source: string;
  staleFromSource?: boolean;
}

export interface IRateSource {
  readonly sourceName: string;
  fetchLatestRate(): Promise<RateSourceFetchResult>;
}

const MAX_JUMP_BPS = 500n; // 5.00% = 500 / 10000
const BPS_DENOM = 10000n;
const CACHE_TTL_MS = 10 * 60 * 1000;
const FETCH_TIMEOUT_MS = 8000;
const MAX_RETRIES = 2;
const MAX_STALE_CALENDAR_DAYS = 4;

/**
 * Checks if `rateDateStr` (YYYY-MM-DD) is older than `maxCalendarDays` (default 4)
 * calendar days relative to `now`. Example: Sunday morning with Thursday rateDate = 3 days -> NOT stale.
 */
export function isRateDateOlderThanCalendarDays(
  rateDateStr: string | null | undefined,
  now: Date = new Date(),
  maxCalendarDays = MAX_STALE_CALENDAR_DAYS,
): boolean {
  if (!rateDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(rateDateStr)) {
    return true;
  }
  const rateTime = new Date(`${rateDateStr}T00:00:00Z`);
  if (Number.isNaN(rateTime.getTime())) return true;

  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  if (rateTime >= todayUtc) return false;

  const diffDays = Math.floor(
    (todayUtc.getTime() - rateTime.getTime()) / (24 * 60 * 60 * 1000),
  );
  return diffDays > maxCalendarDays;
}

export function getCairoDateAndHour(now: Date = new Date()): {
  cairoDate: string;
  cairoHour: number;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? '';
  const cairoDate = `${get('year')}-${get('month')}-${get('day')}`;
  const cairoHour = parseInt(get('hour'), 10);
  return {
    cairoDate,
    cairoHour: Number.isFinite(cairoHour) ? cairoHour : 0,
  };
}

export function exceedsFivePercentJump(
  oldRateStr: string,
  newRateStr: string,
): boolean {
  const oldScaled = parseDecimalToScaled(oldRateStr, 'oldRate').scaled;
  const newScaled = parseDecimalToScaled(newRateStr, 'newRate').scaled;
  if (oldScaled <= 0n || newScaled <= 0n) return false;
  const diff =
    newScaled >= oldScaled ? newScaled - oldScaled : oldScaled - newScaled;
  return diff * BPS_DENOM > oldScaled * MAX_JUMP_BPS;
}

/**
 * Builds the AllRatesToday CBE endpoint URL safely:
 * - If pathname ends with `/latest`, treats it as a full endpoint URL (no path duplication).
 * - Otherwise treats it as a Base URL and appends `/api/v1/central-bank/cbe/latest`.
 * - Always sets `source=USD` and `target=EGP` without adding any rate_type override param.
 */
export function buildCbeEndpointUrl(rawEnvUrl: string): string {
  const parsed = new URL(rawEnvUrl.trim());
  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  if (!cleanPath.endsWith('/latest')) {
    parsed.pathname = `${cleanPath}/api/v1/central-bank/cbe/latest`;
  } else {
    parsed.pathname = cleanPath;
  }
  parsed.searchParams.set('source', 'USD');
  parsed.searchParams.set('target', 'EGP');
  return parsed.toString();
}

/**
 * CbeRateSource: Fetches daily Central Bank of Egypt USD/EGP reference rates
 * via AllRatesToday (`central-bank/cbe/latest?source=USD&target=EGP`).
 *
 * TODO: Verify AllRatesToday production base URL, auth header format,
 * exact response field names, rate limits, and terms of service.
 */
@Injectable()
export class CbeRateSource implements IRateSource, OnModuleInit, OnModuleDestroy {
  readonly sourceName = 'AllRatesToday (CBE)';
  private readonly logger = new Logger(CbeRateSource.name);
  private memoryCache: { expiresAt: number; data: ReferenceRateResponse } | null =
    null;
  private scheduleTimer: ReturnType<typeof setInterval> | null = null;
  private inFlightRefresh: Promise<ReferenceRateResponse> | null = null;

  constructor(
    @InjectModel(CbeReferenceRate.name)
    private readonly rateModel: Model<CbeReferenceRateDocument>,
  ) {}

  onModuleInit(): void {
    // Immediate fetch on startup (do not wait for the first scheduled window)
    if (this.getConfiguredEndpointUrl()) {
      void this.refreshIfNewerDate();
    } else {
      this.logger.warn(
        'لم يتم جلب سعر البنك المركزي عند الإقلاع: متغير البيئة CBE_RATE_API_URL غير مضبوط.',
      );
    }

    // Check every 30 minutes, focusing refreshes in 13:00-15:00 Africa/Cairo until today's date is updated
    this.scheduleTimer = setInterval(() => {
      void this.scheduledRefresh();
    }, 30 * 60 * 1000);
    if (typeof this.scheduleTimer.unref === 'function') {
      this.scheduleTimer.unref();
    }
  }

  onModuleDestroy(): void {
    if (this.scheduleTimer) {
      clearInterval(this.scheduleTimer);
      this.scheduleTimer = null;
    }
  }

  private getConfiguredEndpointUrl(): string | null {
    const raw = process.env.CBE_RATE_API_URL?.trim();
    if (!raw) return null;
    try {
      return buildCbeEndpointUrl(raw);
    } catch {
      return null;
    }
  }

  async fetchLatestRate(): Promise<RateSourceFetchResult> {
    const url = this.getConfiguredEndpointUrl();
    if (!url) {
      throw new Error('NOT_CONFIGURED: متغير CBE_RATE_API_URL غير مضبوط.');
    }

    const apiKey = process.env.CBE_RATE_API_KEY?.trim();

    let lastReason = 'فشل الاتصال بمصدر سعر البنك المركزي.';
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        const headers: Record<string, string> = {
          Accept: 'application/json',
        };
        if (apiKey) {
          headers['Authorization'] = `Bearer ${apiKey}`;
        }

        const res = await fetch(url, {
          method: 'GET',
          headers,
          signal: controller.signal,
        });

        if (!res.ok) {
          lastReason = `استجابة HTTP ${res.status} من مصدر سعر البنك المركزي.`;
          continue;
        }

        let json: unknown;
        try {
          json = await res.json();
        } catch {
          lastReason = 'استجابة غير متوقعة (ليست JSON صالح).';
          continue;
        }

        if (!json || typeof json !== 'object' || Array.isArray(json)) {
          lastReason = 'استجابة غير متوقعة من مصدر السعر.';
          continue;
        }

        const root = json as Record<string, unknown>;
        const data =
          root.data && typeof root.data === 'object' && !Array.isArray(root.data)
            ? (root.data as Record<string, unknown>)
            : root;

        const rawRate = data.rate ?? data.value ?? data.buy ?? data.sell;
        const normalizedRate = normalizeDecimalInput(
          rawRate as string | number | undefined,
        );
        if (!normalizedRate || Number(normalizedRate) <= 0) {
          lastReason = 'استجابة غير متوقعة: قيمة السعر مفقودة أو غير صالحة.';
          continue;
        }

        const rawDate = String(
          data.rate_date ?? data.rateDate ?? data.date ?? '',
        )
          .trim()
          .slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
          lastReason = 'استجابة غير متوقعة: صيغة rate_date غير صالحة.';
          continue;
        }

        const rawRateType = String(
          data.rate_type ?? data.rateType ?? 'buy',
        )
          .trim()
          .toLowerCase();

        return {
          rate: normalizedRate,
          rateType: rawRateType || 'buy',
          rateDate: rawDate,
          source: this.sourceName,
          staleFromSource: Boolean(data.stale === true),
        };
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          lastReason = 'انتهت مهلة الاتصال بمصدر سعر البنك المركزي (Timeout).';
        } else {
          lastReason = 'تعذر الوصول إلى مصدر سعر البنك المركزي.';
        }
      } finally {
        clearTimeout(timer);
      }
    }

    throw new Error(lastReason);
  }

  async scheduledRefresh(): Promise<void> {
    if (!this.getConfiguredEndpointUrl()) return;

    const { cairoDate, cairoHour } = getCairoDateAndHour();
    // Focus checks during 13:00-15:00 Africa/Cairo
    if (cairoHour < 13 || cairoHour > 15) {
      return;
    }

    const existing = await this.rateModel
      .findOne({ singletonKey: 'USD_EGP' })
      .exec();
    // Stop checking once today's rateDate is already stored
    if (existing?.rateDate && existing.rateDate >= cairoDate) {
      return;
    }

    await this.refreshIfNewerDate();
  }

  refreshIfNewerDate(): Promise<ReferenceRateResponse> {
    if (this.inFlightRefresh) {
      return this.inFlightRefresh;
    }
    this.inFlightRefresh = this.executeRefresh().finally(() => {
      this.inFlightRefresh = null;
    });
    return this.inFlightRefresh;
  }

  private async executeRefresh(): Promise<ReferenceRateResponse> {
    const existing = await this.rateModel
      .findOne({ singletonKey: 'USD_EGP' })
      .exec();
    const now = new Date();

    if (!this.getConfiguredEndpointUrl()) {
      const reason = 'متغير CBE_RATE_API_URL غير مضبوط.';
      if (existing?.rate) {
        return this.toResponse(existing, now, true, reason);
      }
      return {
        rate: null,
        rateType: 'buy',
        rateDate: null,
        source: this.sourceName,
        fetchedAt: null,
        stale: true,
        previousRate: null,
        status: 'not_configured',
        reason,
      };
    }

    try {
      const fresh = await this.fetchLatestRate();

      // Do NOT write if rate_date has not changed or is older
      if (existing?.rateDate && fresh.rateDate <= existing.rateDate) {
        this.logger.log(
          `فحص سعر البنك المركزي: لم يتغير التاريخ (${fresh.rateDate})، السعر الحالي ${existing.rate}.`,
        );
        const res = this.toResponse(existing, now, Boolean(fresh.staleFromSource));
        this.memoryCache = { expiresAt: Date.now() + CACHE_TTL_MS, data: res };
        return res;
      }

      // 5% jump guard only when a previous rate already exists
      if (existing?.rate && exceedsFivePercentJump(existing.rate, fresh.rate)) {
        const warning = `تم تجاهل تحديث سعر البنك المركزي (${fresh.rate}) لتجاوزه عتبة القفزة (5%) مقارنة بالسعر المخزن (${existing.rate}).`;
        this.logger.warn(warning);
        existing.lastWarning = warning;
        await existing.save();
        const res = this.toResponse(existing, now, false, warning);
        this.memoryCache = { expiresAt: Date.now() + CACHE_TTL_MS, data: res };
        return res;
      }

      const isStale =
        Boolean(fresh.staleFromSource) ||
        isRateDateOlderThanCalendarDays(fresh.rateDate, now);

      const updated = await this.rateModel
        .findOneAndUpdate(
          { singletonKey: 'USD_EGP' },
          {
            $set: {
              previousRate: existing?.rate ?? null,
              rate: fresh.rate,
              rateType: fresh.rateType,
              rateDate: fresh.rateDate,
              source: fresh.source,
              fetchedAt: now,
              status: isStale ? 'stale' : 'ok',
              lastWarning: null,
            },
          },
          { upsert: true, new: true },
        )
        .exec();

      this.logger.log(
        `تم تحديث سعر البنك المركزي بنجاح: rate_date=${fresh.rateDate}, rate=${fresh.rate}, rate_type=${fresh.rateType}.`,
      );

      const res = this.toResponse(updated, now, isStale);
      this.memoryCache = { expiresAt: Date.now() + CACHE_TTL_MS, data: res };
      return res;
    } catch (err) {
      const reason =
        err instanceof Error && err.message
          ? err.message
          : 'فشل جلب سعر البنك المركزي.';
      this.logger.warn(`فشل جلب سعر البنك المركزي: ${reason}`);

      if (existing?.rate) {
        existing.status = 'stale';
        existing.lastWarning = reason;
        await existing.save();
        const res = this.toResponse(existing, now, true, reason);
        this.memoryCache = { expiresAt: Date.now() + CACHE_TTL_MS, data: res };
        return res;
      }

      return {
        rate: null,
        rateType: 'buy',
        rateDate: null,
        source: this.sourceName,
        fetchedAt: null,
        stale: true,
        previousRate: null,
        status: 'failed',
        reason,
      };
    }
  }

  async setManualReferenceRate(input: {
    rate: string | number;
    rateDate: string;
    rateType?: string;
  }): Promise<ReferenceRateResponse> {
    const normalizedRate = normalizeDecimalInput(input.rate);
    if (!normalizedRate || Number(normalizedRate) <= 0) {
      throw new BadRequestException('يرجى إدخال سعر صرف مرجعي صحيح أكبر من الصفر.');
    }
    const cleanDate = String(input.rateDate ?? '').trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      throw new BadRequestException('صيغة التاريخ يجب أن تكون YYYY-MM-DD.');
    }

    const existing = await this.rateModel
      .findOne({ singletonKey: 'USD_EGP' })
      .exec();
    const now = new Date();
    const isStale = isRateDateOlderThanCalendarDays(cleanDate, now);

    const updated = await this.rateModel
      .findOneAndUpdate(
        { singletonKey: 'USD_EGP' },
        {
          $set: {
            previousRate: existing?.rate ?? null,
            rate: normalizedRate,
            rateType: input.rateType?.trim().toLowerCase() || existing?.rateType || 'buy',
            rateDate: cleanDate,
            source: 'manual',
            fetchedAt: now,
            status: isStale ? 'stale' : 'ok',
            lastWarning: null,
          },
        },
        { upsert: true, new: true },
      )
      .exec();

    const res = this.toResponse(updated, now, isStale);
    this.memoryCache = { expiresAt: Date.now() + CACHE_TTL_MS, data: res };
    return res;
  }

  async getReferenceRate(): Promise<ReferenceRateResponse> {
    if (this.memoryCache && this.memoryCache.expiresAt > Date.now()) {
      return this.memoryCache.data;
    }

    const existing = await this.rateModel
      .findOne({ singletonKey: 'USD_EGP' })
      .exec();

    if (existing?.rate) {
      const res = this.toResponse(existing, new Date());
      this.memoryCache = { expiresAt: Date.now() + CACHE_TTL_MS, data: res };
      return res;
    }

    return this.refreshIfNewerDate();
  }

  private toResponse(
    doc: CbeReferenceRateDocument,
    now: Date,
    forceStale = false,
    reasonOverride?: string | null,
  ): ReferenceRateResponse {
    const olderThan4Days = isRateDateOlderThanCalendarDays(doc.rateDate, now);
    const stale = forceStale || doc.status !== 'ok' || olderThan4Days;
    const status: CbeRateStatus =
      doc.status === 'failed'
        ? 'failed'
        : stale
          ? 'stale'
          : 'ok';
    const reason =
      reasonOverride ??
      doc.lastWarning ??
      (olderThan4Days ? 'سعر البنك المركزي أقدم من 4 أيام.' : null);

    return {
      rate: doc.rate,
      rateType: doc.rateType || 'buy',
      rateDate: doc.rateDate,
      source: doc.source || this.sourceName,
      fetchedAt: doc.fetchedAt,
      stale,
      previousRate: doc.previousRate,
      status,
      reason,
    };
  }
}
