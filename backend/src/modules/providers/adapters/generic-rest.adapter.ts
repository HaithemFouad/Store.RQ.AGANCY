import { Injectable } from '@nestjs/common';
import type { ProviderAdapterType } from '../schemas/service-provider.schema';
import { normalizeRawProviderCatalogItem } from './catalog-item.helper';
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

  async fetchCatalog(
    ctx: ProviderAdapterContext,
  ): Promise<ProviderCatalogProduct[]> {
    const endpoint = ctx.endpoints.products || '/api/products';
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
          `خطأ أثناء جلب المنتجات (HTTP ${res.status}).`,
          { statusCode: res.status },
        );
      }
      const raw = (await res.json()) as unknown;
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
      return list.map((item) => normalizeRawProviderCatalogItem(item));
    } finally {
      clearTimeout(timer);
    }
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
}

@Injectable()
export class SmmV2Adapter extends ConfigurableRestAdapter {
  constructor() {
    super('smm_v2');
  }
}

@Injectable()
export class CustomRestAdapter extends ConfigurableRestAdapter {
  constructor() {
    super('custom_rest');
  }
}
