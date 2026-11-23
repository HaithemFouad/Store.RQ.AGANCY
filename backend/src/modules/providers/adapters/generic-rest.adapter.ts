import { Injectable } from '@nestjs/common';
import type { ProviderAdapterType } from '../schemas/service-provider.schema';
import {
  normalizeRawProviderCatalogItem,
  resolveCatalogItemPricing,
} from './catalog-item.helper';
import {
  type IProviderAdapter,
  ProviderAdapterError,
  type ProviderAdapterContext,
  type ProviderBalanceResult,
  type ProviderCatalogProduct,
  type ProviderCreateOrderInput,
  type ProviderCreateOrderResult,
  type ProviderOrderStatusItem,
  type ProviderProfileResult,
  type ProviderWebhookEvent,
} from './provider-adapter.interface';

export class ConfigurableRestAdapter implements IProviderAdapter {
  constructor(readonly adapterType: ProviderAdapterType) {}

  private buildHeaders(ctx: ProviderAdapterContext): Record<string, string> {
    const token =
      ctx.credentials.apiToken?.trim() || ctx.credentials.apiKey?.trim() || '';
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (!token) return headers;

    if (ctx.authType === 'bearer') {
      headers[ctx.authParamName || 'Authorization'] = `Bearer ${token}`;
    } else if (ctx.authType === 'api-token') {
      headers[ctx.authParamName || 'api-token'] = token;
    }
    return headers;
  }

  private buildUrl(ctx: ProviderAdapterContext, path: string): string {
    const base = ctx.baseUrl.replace(/\/+$/, '');
    const normPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${base}${normPath}`);
    if (ctx.authType === 'query') {
      const token =
        ctx.credentials.apiToken?.trim() ||
        ctx.credentials.apiKey?.trim() ||
        '';
      if (token) {
        url.searchParams.set(ctx.authParamName || 'key', token);
      }
    }
    return url.toString();
  }

  async checkConnection(ctx: ProviderAdapterContext): Promise<{
    ok: boolean;
    message: string;
    balance?: string;
    currency?: string;
  }> {
    if (!ctx.baseUrl.trim()) {
      return { ok: false, message: 'يرجى ضبط Base URL قبل فحص الاتصال.' };
    }
    try {
      const profile = await this.fetchProfile(ctx);
      return {
        ok: true,
        message: 'تم التحقق من الاتصال بالمزود بنجاح.',
        balance: profile.balance,
        currency: profile.currency,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'فشل الاتصال بالمزود.',
      };
    }
  }

  async fetchProfile(
    ctx: ProviderAdapterContext,
  ): Promise<ProviderProfileResult> {
    const endpoint = ctx.endpoints.profile || '/api/profile';
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      ctx.timeoutMs > 0 ? ctx.timeoutMs : 15000,
    );
    try {
      const res = await fetch(this.buildUrl(ctx, endpoint), {
        method: 'GET',
        headers: this.buildHeaders(ctx),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new ProviderAdapterError(
          `خطأ من خادم المزود (HTTP ${res.status}).`,
          { statusCode: res.status, isRetryable: res.status >= 500 },
        );
      }
      const raw = (await res.json()) as Record<string, unknown>;
      return {
        balance: String(raw?.balance ?? '0'),
        currency:
          typeof raw?.currency === 'string' ? raw.currency : undefined,
        raw,
      };
    } catch (err) {
      if (err instanceof ProviderAdapterError) throw err;
      throw new ProviderAdapterError('تعذر الاتصال بخادم المزود.', {
        statusCode: 502,
        isRetryable: true,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  async fetchBalance(
    ctx: ProviderAdapterContext,
  ): Promise<ProviderBalanceResult> {
    const profile = await this.fetchProfile(ctx);
    return {
      balance: profile.balance,
      currency: profile.currency,
      raw: profile.raw,
    };
  }

  protected getDefaultCurrency(): string | null {
    return null;
  }

  protected getDefaultPricingMode():
    | 'AUTO_FROM_PRODUCT'
    | 'PER_1000_PRICE'
    | 'FIXED_PACKAGE_PRICE'
    | 'UNIT_PRICE' {
    return 'AUTO_FROM_PRODUCT';
  }

  protected async fetchJson(
    ctx: ProviderAdapterContext,
    endpoint: string,
  ): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      ctx.timeoutMs > 0 ? ctx.timeoutMs : 15000,
    );
    try {
      const res = await fetch(this.buildUrl(ctx, endpoint), {
        method: 'GET',
        headers: this.buildHeaders(ctx),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new ProviderAdapterError(
          `خطأ أثناء جلب البيانات من المزود (HTTP ${res.status}).`,
          { statusCode: res.status },
        );
      }
      return (await res.json()) as unknown;
    } finally {
      clearTimeout(timer);
    }
  }

  async fetchCatalog(
    ctx: ProviderAdapterContext,
  ): Promise<ProviderCatalogProduct[]> {
    const endpoint = ctx.endpoints.products || '/api/products';
    const raw = await this.fetchJson(ctx, endpoint);
    let list: unknown = [];
    if (Array.isArray(raw)) {
      list = raw;
    } else if (raw && typeof raw === 'object') {
      const obj = raw as Record<string, unknown>;
      const nested =
        obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)
          ? (obj.data as Record<string, unknown>)
          : null;
      list =
        obj.products ??
        obj.services ??
        obj.items ??
        (Array.isArray(obj.data) ? obj.data : undefined) ??
        nested?.products ??
        nested?.services ??
        nested?.items ??
        [];
    }
    if (!Array.isArray(list)) return [];
    return list.map((item) => {
      const normalized = normalizeRawProviderCatalogItem(item);
      const pricing = resolveCatalogItemPricing(normalized, {
        ctx,
        adapterDefaultCurrency: this.getDefaultCurrency(),
        adapterDefaultPricingMode: this.getDefaultPricingMode(),
      });
      return {
        ...normalized,
        currency: pricing.currency ?? undefined,
        pricingType: pricing.pricingType,
        quantityMode: pricing.quantityMode,
        pricingStatus: pricing.pricingStatus,
      };
    });
  }

  async createOrder(
    _ctx: ProviderAdapterContext,
    _input: ProviderCreateOrderInput,
  ): Promise<ProviderCreateOrderResult> {
    throw new ProviderAdapterError(
      `Adapter (${this.adapterType}) order dispatch is not yet specialized.`,
      { statusCode: 501 },
    );
  }

  async checkOrderStatus(): Promise<ProviderOrderStatusItem[]> {
    return [];
  }

  verifyWebhookSignature(): boolean {
    return false;
  }

  parseWebhookEvent(body: unknown): ProviderWebhookEvent {
    return { status: 'pending', raw: body };
  }
}

@Injectable()
export class Top1StoreAdapter extends ConfigurableRestAdapter {
  constructor() {
    super('top1store');
  }

  protected override getDefaultCurrency(): string | null {
    return 'USD';
  }

  protected override getDefaultPricingMode() {
    return 'AUTO_FROM_PRODUCT' as const;
  }

  /**
   * Optional category enrichment via `/client/api/content/{category_id}`.
   * Deduplicates requests per category_id and gracefully falls back if any category request fails.
   */
  override async fetchCatalog(
    ctx: ProviderAdapterContext,
  ): Promise<ProviderCatalogProduct[]> {
    const baseProducts = await super.fetchCatalog(ctx);
    const parentIds = Array.from(
      new Set(
        baseProducts
          .map((p) => {
            const rawObj =
              p.raw && typeof p.raw === 'object'
                ? (p.raw as Record<string, unknown>)
                : null;
            const pid = rawObj?.parent_id ?? p.categoryId;
            return pid !== undefined && pid !== null && String(pid).trim() !== ''
              ? String(pid).trim()
              : null;
          })
          .filter((v): v is string => Boolean(v)),
      ),
    );

    if (parentIds.length === 0) {
      return baseProducts;
    }

    // Deduplicated per-category enrichment map (capped concurrency, safe on failure)
    const enrichmentByProductId = new Map<string, Record<string, unknown>>();
    const inFlight = new Map<string, Promise<void>>();

    const loadCategory = (catId: string) => {
      if (inFlight.has(catId)) return inFlight.get(catId)!;
      const promise = (async () => {
        try {
          const raw = await this.fetchJson(ctx, `/client/api/content/${encodeURIComponent(catId)}`);
          const list = Array.isArray(raw)
            ? raw
            : ((raw as Record<string, unknown>)?.products ??
              (raw as Record<string, unknown>)?.data ??
              []);
          if (Array.isArray(list)) {
            for (const entry of list) {
              if (entry && typeof entry === 'object') {
                const rec = entry as Record<string, unknown>;
                const extId = String(rec.id ?? rec.product_id ?? '').trim();
                if (extId) {
                  enrichmentByProductId.set(extId, rec);
                }
              }
            }
          }
        } catch {
          // Graceful fallback: never corrupt base product catalog if secondary endpoint fails
        }
      })();
      inFlight.set(catId, promise);
      return promise;
    };

    // Fetch up to 15 categories in small batches to avoid hammering provider API
    const batchSize = 5;
    for (let i = 0; i < Math.min(parentIds.length, 25); i += batchSize) {
      await Promise.all(parentIds.slice(i, i + batchSize).map(loadCategory));
    }

    if (enrichmentByProductId.size === 0) {
      return baseProducts;
    }

    return baseProducts.map((prod) => {
      const extra = enrichmentByProductId.get(prod.externalId);
      if (!extra) return prod;
      const mergedRaw = {
        ...(prod.raw && typeof prod.raw === 'object' ? (prod.raw as Record<string, unknown>) : {}),
        ...(extra.base_price !== undefined ? { base_price: extra.base_price } : {}),
      };
      return {
        ...prod,
        raw: mergedRaw,
      };
    });
  }
}

@Injectable()
export class SmmV2Adapter extends ConfigurableRestAdapter {
  constructor() {
    super('smm_v2');
  }

  protected override getDefaultPricingMode() {
    return 'PER_1000_PRICE' as const;
  }
}

@Injectable()
export class CustomRestAdapter extends ConfigurableRestAdapter {
  constructor() {
    super('custom_rest');
  }
}
