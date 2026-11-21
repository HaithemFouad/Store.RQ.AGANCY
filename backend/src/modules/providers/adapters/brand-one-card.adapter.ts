import { Injectable, Logger } from '@nestjs/common';
import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import {
  type IProviderAdapter,
  type NormalizedProviderOrderStatus,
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

const DEFAULT_BASE_URL = 'https://api.brand-one-card.com';

@Injectable()
export class BrandOneCardAdapter implements IProviderAdapter {
  readonly adapterType = 'technorex_compatible' as const;
  private readonly logger = new Logger(BrandOneCardAdapter.name);

  private getToken(ctx: ProviderAdapterContext): string {
    const token =
      ctx.credentials.apiToken?.trim() || ctx.credentials.apiKey?.trim() || '';
    if (!token) {
      throw new ProviderAdapterError(
        'مفتاح API Token غير مهيأ لهذا المزود.',
        { statusCode: 400, isRetryable: false },
      );
    }
    return token;
  }

  private getBaseUrl(ctx: ProviderAdapterContext): string {
    return (ctx.baseUrl?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, '');
  }

  private sanitizeErrorMessage(msg: string, token: string): string {
    if (!token) return msg;
    return msg.split(token).join('[REDACTED]');
  }

  private normalizeOrderStatus(rawStatus: unknown): NormalizedProviderOrderStatus {
    const val = String(rawStatus ?? '')
      .trim()
      .toLowerCase();
    if (
      val === 'accept' ||
      val === 'accepted' ||
      val === 'completed' ||
      val === 'success'
    ) {
      return 'accepted';
    }
    if (
      val === 'reject' ||
      val === 'rejected' ||
      val === 'failed' ||
      val === 'cancelled' ||
      val === 'error'
    ) {
      return 'rejected';
    }
    return 'pending';
  }

  private extractJsonError(data: unknown, token: string): string | null {
    if (!data || typeof data !== 'object') return null;
    const obj = data as Record<string, unknown>;

    const statusVal = String(obj.status ?? '').toLowerCase();
    if (
      obj.ok === false ||
      obj.success === false ||
      statusVal === 'error' ||
      statusVal === 'fail' ||
      statusVal === 'failed'
    ) {
      const msg =
        (typeof obj.message === 'string' && obj.message) ||
        (typeof obj.error === 'string' && obj.error) ||
        (typeof obj.msg === 'string' && obj.msg) ||
        'رفض المزود تنفيذ الطلب.';
      return this.sanitizeErrorMessage(msg, token);
    }

    if (typeof obj.error === 'string' && obj.error.trim()) {
      return this.sanitizeErrorMessage(obj.error.trim(), token);
    }

    return null;
  }

  private async requestJson<T = unknown>(
    ctx: ProviderAdapterContext,
    method: 'GET' | 'POST',
    path: string,
    body?: Record<string, unknown>,
  ): Promise<T> {
    const token = this.getToken(ctx);
    const baseUrl = this.getBaseUrl(ctx);
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = `${baseUrl}${normalizedPath}`;
    const timeoutMs = ctx.timeoutMs > 0 ? ctx.timeoutMs : 15000;
    const headerName = ctx.authParamName?.trim() || 'api-token';
    const authHeaderValue =
      ctx.authType === 'bearer' && !token.toLowerCase().startsWith('bearer ')
        ? `Bearer ${token}`
        : token;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method,
        headers: {
          [headerName]: authHeaderValue,
          Accept: 'application/json',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: controller.signal,
      });

      if (response.status === 429) {
        const retryAfterHeader = response.headers.get('retry-after');
        const retryAfterSeconds = retryAfterHeader
          ? parseInt(retryAfterHeader, 10)
          : undefined;
        throw new ProviderAdapterError(
          'تم تجاوز الحد المسموح للطلبات لدى المزود (Rate Limit).',
          {
            statusCode: 429,
            isRetryable: true,
            isRateLimit: true,
            retryAfterSeconds: Number.isFinite(retryAfterSeconds)
              ? retryAfterSeconds
              : undefined,
          },
        );
      }

      if (response.status === 401 || response.status === 403) {
        throw new ProviderAdapterError(
          'فشل التحقق من مفتاح المصادقة لدى المزود.',
          { statusCode: response.status, isRetryable: false },
        );
      }

      const text = await response.text();
      let parsed: unknown = null;
      if (text) {
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = { rawText: text };
        }
      }

      if (!response.ok) {
        const jsonErr = this.extractJsonError(parsed, token);
        throw new ProviderAdapterError(
          jsonErr || `خطأ من خادم المزود (HTTP ${response.status}).`,
          {
            statusCode: response.status,
            isRetryable: response.status >= 500,
          },
        );
      }

      const jsonError = this.extractJsonError(parsed, token);
      if (jsonError) {
        throw new ProviderAdapterError(jsonError, {
          statusCode: 422,
          isRetryable: false,
        });
      }

      return parsed as T;
    } catch (err) {
      if (err instanceof ProviderAdapterError) {
        throw err;
      }

      if (
        controller.signal.aborted ||
        (typeof err === 'object' &&
          err !== null &&
          (err as { name?: string }).name === 'AbortError')
      ) {
        throw new ProviderAdapterError(
          `انتهت مهلة الاتصال بالمزود (${timeoutMs}ms).`,
          { statusCode: 504, isRetryable: true, isTimeout: true },
        );
      }

      const rawMsg = err instanceof Error ? err.message : 'Network error';
      this.logger.warn(
        `Provider [${ctx.code}] request failed on ${method} ${normalizedPath}: ${this.sanitizeErrorMessage(rawMsg, token)}`,
      );
      throw new ProviderAdapterError('تعذر الاتصال بخادم المزود.', {
        statusCode: 502,
        isRetryable: true,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  async checkConnection(ctx: ProviderAdapterContext): Promise<{
    ok: boolean;
    message: string;
    balance?: string;
    currency?: string;
  }> {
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
        message:
          err instanceof Error ? err.message : 'فشل فحص الاتصال بالمزود.',
      };
    }
  }

  async fetchProfile(
    ctx: ProviderAdapterContext,
  ): Promise<ProviderProfileResult> {
    const endpoint = ctx.endpoints.profile || '/client/api/profile';
    const raw = await this.requestJson<Record<string, unknown>>(
      ctx,
      'GET',
      endpoint,
    );
    const data =
      raw?.data && typeof raw.data === 'object'
        ? (raw.data as Record<string, unknown>)
        : raw;

    return {
      email: typeof data?.email === 'string' ? data.email : undefined,
      username:
        typeof data?.username === 'string'
          ? data.username
          : typeof data?.name === 'string'
            ? data.name
            : undefined,
      balance: String(data?.balance ?? '0'),
      currency:
        typeof data?.currency === 'string' ? data.currency : undefined,
      raw,
    };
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

  private normalizeCatalogArray(raw: unknown): ProviderCatalogProduct[] {
    let container: unknown = raw;
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const obj = raw as Record<string, unknown>;
      const nestedData =
        obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)
          ? (obj.data as Record<string, unknown>)
          : null;
      container =
        obj.products ??
        (Array.isArray(obj.data) ? obj.data : undefined) ??
        nestedData?.products ??
        nestedData?.items ??
        obj.items ??
        [];
    }

    if (!Array.isArray(container)) return [];

    return container.map((item) => {
      const obj = (item || {}) as Record<string, unknown>;
      let availability: 'available' | 'unavailable' | 'unknown' = 'unknown';
      if (obj.available !== undefined) {
        availability = obj.available ? 'available' : 'unavailable';
      } else if (obj.in_stock !== undefined) {
        availability = obj.in_stock ? 'available' : 'unavailable';
      } else if (obj.status !== undefined) {
        const s = String(obj.status).trim().toLowerCase();
        if (
          ['inactive', 'unavailable', 'disabled', 'out_of_stock'].includes(s)
        ) {
          availability = 'unavailable';
        } else if (
          ['active', 'available', 'enabled', 'in_stock'].includes(s)
        ) {
          availability = 'available';
        }
      }

      return {
        externalId: String(obj.id ?? obj.product_id ?? ''),
        name: String(obj.name ?? obj.title ?? ''),
        categoryId:
          obj.category_id !== undefined ? String(obj.category_id) : undefined,
        categoryLabel:
          typeof obj.category_name === 'string'
            ? obj.category_name
            : typeof obj.category === 'string'
              ? obj.category
              : undefined,
        price:
          obj.price !== undefined && !Number.isNaN(Number(obj.price))
            ? Number(obj.price)
            : undefined,
        currency:
          typeof obj.currency === 'string' ? obj.currency : undefined,
        available: availability !== 'unavailable',
        availability,
        params: Array.isArray(obj.params)
          ? obj.params.map((p) => String(p))
          : undefined,
        raw: obj,
      };
    });
  }

  private extractPaginationMeta(raw: unknown): {
    hasNext: boolean;
    nextPage?: number;
  } {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { hasNext: false };
    }
    const obj = raw as Record<string, unknown>;
    const pagination =
      (obj.pagination as Record<string, unknown> | undefined) ??
      (obj.meta as Record<string, unknown> | undefined);

    if (typeof obj.next_page === 'number' && obj.next_page > 1) {
      return { hasNext: true, nextPage: obj.next_page };
    }
    if (pagination) {
      const current = Number(pagination.current_page ?? pagination.page ?? 1);
      const last = Number(pagination.last_page ?? pagination.total_pages ?? 1);
      if (Number.isFinite(current) && Number.isFinite(last) && current < last) {
        return { hasNext: true, nextPage: current + 1 };
      }
    }
    return { hasNext: false };
  }

  async fetchCatalog(
    ctx: ProviderAdapterContext,
  ): Promise<ProviderCatalogProduct[]> {
    const baseEndpoint = ctx.endpoints.products || '/client/api/products';
    const firstRaw = await this.requestJson<unknown>(ctx, 'GET', baseEndpoint);
    const results = this.normalizeCatalogArray(firstRaw);

    let meta = this.extractPaginationMeta(firstRaw);
    let safety = 0;
    while (meta.hasNext && meta.nextPage && safety < 50) {
      safety += 1;
      const sep = baseEndpoint.includes('?') ? '&' : '?';
      const pagedEndpoint = `${baseEndpoint}${sep}page=${meta.nextPage}`;
      const nextRaw = await this.requestJson<unknown>(
        ctx,
        'GET',
        pagedEndpoint,
      );
      const pageItems = this.normalizeCatalogArray(nextRaw);
      if (pageItems.length === 0) break;
      results.push(...pageItems);
      meta = this.extractPaginationMeta(nextRaw);
    }

    return results;
  }

  async fetchProductDetails(
    ctx: ProviderAdapterContext,
    categoryId: string,
  ): Promise<ProviderCatalogProduct[]> {
    const path = `/client/api/content/${encodeURIComponent(categoryId)}`;
    const raw = await this.requestJson<unknown>(ctx, 'GET', path);
    return this.normalizeCatalogArray(raw);
  }

  async createOrder(
    ctx: ProviderAdapterContext,
    input: ProviderCreateOrderInput,
  ): Promise<ProviderCreateOrderResult> {
    // Reuse caller-provided orderUuid on timeout retry; never generate a new UUID for the same attempt
    const orderUuid = input.orderUuid?.trim() || randomUUID();
    const template =
      ctx.endpoints.order || '/client/api/newOrder/{productId}/params';
    const path = template.replace(
      '{productId}',
      encodeURIComponent(input.externalProductId),
    );

    const payload: Record<string, unknown> = {
      order_uuid: orderUuid,
      qty: input.qty,
      ...(input.params ?? {}),
    };

    const raw = await this.requestJson<Record<string, unknown>>(
      ctx,
      'POST',
      path,
      payload,
    );
    const data =
      raw?.data && typeof raw.data === 'object'
        ? (raw.data as Record<string, unknown>)
        : raw;

    const status = this.normalizeOrderStatus(data?.status ?? raw?.status);
    const providerOrderId =
      data?.order_id !== undefined
        ? String(data.order_id)
        : data?.id !== undefined
          ? String(data.id)
          : undefined;

    return {
      ok: status !== 'rejected',
      orderUuid:
        typeof data?.order_uuid === 'string' ? data.order_uuid : orderUuid,
      providerOrderId,
      status,
      message:
        typeof data?.message === 'string'
          ? data.message
          : typeof raw?.message === 'string'
            ? raw.message
            : undefined,
      raw,
    };
  }

  async checkOrderStatus(
    ctx: ProviderAdapterContext,
    query: { orderIds?: string[]; orderUuids?: string[] },
  ): Promise<ProviderOrderStatusItem[]> {
    const basePath = ctx.endpoints.status || '/client/api/check';
    const params = new URLSearchParams();

    if (query.orderUuids && query.orderUuids.length > 0) {
      params.set('uuid', '1');
      params.set('orders', JSON.stringify(query.orderUuids));
    } else if (query.orderIds && query.orderIds.length > 0) {
      params.set('orders', JSON.stringify(query.orderIds));
    } else {
      return [];
    }

    const separator = basePath.includes('?') ? '&' : '?';
    const raw = await this.requestJson<unknown>(
      ctx,
      'GET',
      `${basePath}${separator}${params.toString()}`,
    );

    const list =
      raw && typeof raw === 'object' && !Array.isArray(raw)
        ? ((raw as Record<string, unknown>).orders ??
          (raw as Record<string, unknown>).data ??
          [])
        : raw;

    if (!Array.isArray(list)) return [];

    return list.map((entry) => {
      const obj = (entry || {}) as Record<string, unknown>;
      return {
        providerOrderId:
          obj.order_id !== undefined
            ? String(obj.order_id)
            : obj.id !== undefined
              ? String(obj.id)
              : undefined,
        orderUuid:
          typeof obj.order_uuid === 'string'
            ? obj.order_uuid
            : typeof obj.uuid === 'string'
              ? obj.uuid
              : undefined,
        status: this.normalizeOrderStatus(obj.status),
        message: typeof obj.message === 'string' ? obj.message : undefined,
        deliveredCode:
          typeof obj.code === 'string'
            ? obj.code
            : typeof obj.replay === 'string'
              ? obj.replay
              : undefined,
        raw: obj,
      };
    });
  }

  verifyWebhookSignature(
    headers: Record<string, string | string[] | undefined>,
    rawBody: Buffer | string,
    webhookSecret: string,
  ): boolean {
    const sigHeader =
      headers['x-signature'] ??
      headers['x-webhook-signature'] ??
      headers['x-hub-signature-256'];
    const provided = Array.isArray(sigHeader) ? sigHeader[0] : sigHeader;
    if (!provided || !webhookSecret) return false;

    const normalizedProvided = provided.replace(/^sha256=/i, '').trim();
    const expected = createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    const a = Buffer.from(normalizedProvided, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  }

  parseWebhookEvent(body: unknown): ProviderWebhookEvent {
    const obj = (body && typeof body === 'object' ? body : {}) as Record<
      string,
      unknown
    >;
    return {
      eventId:
        obj.event_id !== undefined ? String(obj.event_id) : undefined,
      providerOrderId:
        obj.order_id !== undefined ? String(obj.order_id) : undefined,
      orderUuid:
        typeof obj.order_uuid === 'string' ? obj.order_uuid : undefined,
      status: this.normalizeOrderStatus(obj.status),
      message: typeof obj.message === 'string' ? obj.message : undefined,
      raw: body,
    };
  }
}
