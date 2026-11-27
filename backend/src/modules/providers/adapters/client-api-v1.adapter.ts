import { Injectable, Logger } from '@nestjs/common';
import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import {
  normalizeRawProviderCatalogItem,
  resolveCatalogItemPricing,
} from './catalog-item.helper';
import {
  type IProviderAdapter,
  type NormalizedProviderOrderStatus,
  type ProviderAdapterCapabilities,
  ProviderAdapterError,
  type ProviderAdapterContext,
  type ProviderBalanceResult,
  type ProviderCatalogProduct,
  type ProviderCreateOrderInput,
  type ProviderCreateOrderResult,
  type ProviderMappedError,
  type ProviderOrderStatusItem,
  type ProviderProfileResult,
  type ProviderWebhookEvent,
  type ProviderWebhookParseResult,
} from './provider-adapter.interface';

const CUSTOMER_SAFE_UNAVAILABLE =
  'الخدمة غير متاحة مؤقتاً، يتم مراجعة طلبك من الفريق المختص.';
const CUSTOMER_SAFE_INVALID_INPUT =
  'تعذر تنفيذ الطلب بسبب بيانات غير صالحة أو كمية غير مدعومة.';
const CUSTOMER_SAFE_PRODUCT_UNAVAILABLE =
  'المنتج غير متاح حالياً لدى المزود، تم إرجاع المبلغ إلى محفظتك.';

/**
 * Unified adapter for the `/client/api/*` protocol used by Top1Store,
 * Gunes-Tek, and compatible digital-goods storefronts.
 */
@Injectable()
export class ClientApiV1Adapter implements IProviderAdapter {
  readonly adapterType = 'client-api-v1' as const;
  readonly capabilities: ProviderAdapterCapabilities = {
    supportsBatchCheck: true,
    supportsWebhook: false,
    supportsUuidIdempotency: true,
  };

  private readonly logger = new Logger(ClientApiV1Adapter.name);

  private getToken(ctx: ProviderAdapterContext): string {
    const token =
      ctx.credentials.apiToken?.trim() || ctx.credentials.apiKey?.trim() || '';
    if (!token) {
      throw new ProviderAdapterError('مفتاح API Token غير مهيأ لهذا المزود.', {
        statusCode: 400,
        errorCategory: 'admin_alert',
        isRetryable: false,
      });
    }
    return token;
  }

  private getBaseUrl(ctx: ProviderAdapterContext): string {
    const base = ctx.baseUrl?.trim().replace(/\/+$/, '');
    if (!base) {
      throw new ProviderAdapterError('يرجى ضبط Base URL للمزود.', {
        statusCode: 400,
        errorCategory: 'admin_alert',
        isRetryable: false,
      });
    }
    return base;
  }

  private redactSecret(msg: string, token: string): string {
    if (!token) return msg;
    return msg.split(token).join('[REDACTED]');
  }

  // TODO: Confirm with each provider (Top1Store, Gunes-Tek, etc.) whether `accept`
  // always guarantees final delivery or can transition further on manual products.
  mapStatus(rawStatus: unknown): NormalizedProviderOrderStatus {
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

  mapError(rawOrCode: unknown): ProviderMappedError {
    let code: number | undefined;
    let rawMsg = '';

    if (typeof rawOrCode === 'number') {
      code = rawOrCode;
    } else if (rawOrCode && typeof rawOrCode === 'object') {
      const obj = rawOrCode as Record<string, unknown>;
      const candidate = obj.code ?? obj.error_code ?? obj.errorCode;
      if (candidate !== undefined && Number.isFinite(Number(candidate))) {
        code = Number(candidate);
      }
      rawMsg = String(obj.message ?? obj.error ?? obj.msg ?? '');
    } else if (typeof rawOrCode === 'string') {
      rawMsg = rawOrCode;
      const match = /\b(100|105|106|107|108|109|110|111|112|113|114|120|121|122|123|130|500)\b/.exec(
        rawOrCode,
      );
      if (match) code = Number(match[1]);
    }

    switch (code) {
      case 100:
        return {
          category: 'admin_alert',
          code,
          customerMessageAr: CUSTOMER_SAFE_UNAVAILABLE,
          internalMessage: 'Insufficient provider balance (code 100)',
        };
      case 120:
      case 121:
      case 122:
        return {
          category: 'admin_alert',
          code,
          customerMessageAr: CUSTOMER_SAFE_UNAVAILABLE,
          internalMessage: `Provider API token error (code ${code})`,
        };
      case 123:
        return {
          category: 'admin_alert',
          code,
          customerMessageAr: CUSTOMER_SAFE_UNAVAILABLE,
          internalMessage: 'Server outbound IP not whitelisted at provider (code 123)',
        };
      case 111:
      case 130:
        return {
          category: 'retry',
          code,
          customerMessageAr: 'الخدمة قيد المعالجة حالياً، سيتم التحقق تلقائياً.',
          internalMessage:
            code === 111
              ? 'Provider rate/retry notice: retry after 1 minute (code 111)'
              : 'Provider maintenance mode (code 130)',
        };
      case 105:
      case 106:
      case 112:
      case 113:
        return {
          category: 'final_refund',
          code,
          customerMessageAr: CUSTOMER_SAFE_INVALID_INPUT,
          internalMessage: `Invalid quantity or parameters (code ${code})`,
        };
      case 107:
        return {
          category: 'final_refund',
          code,
          customerMessageAr: 'معرف الحساب/اللاعب محظور أو غير مقبول لدى المزود.',
          internalMessage: 'Player ID blocked (code 107)',
        };
      case 108:
        return {
          category: 'final_refund',
          code,
          customerMessageAr: 'يتطلب المنتج تفعيل التحقق الثنائي أو بيانات إضافية.',
          internalMessage: '2FA required (code 108)',
        };
      case 109:
      case 110:
        return {
          category: 'final_refund',
          code,
          customerMessageAr: CUSTOMER_SAFE_PRODUCT_UNAVAILABLE,
          internalMessage: `Product not found or unavailable (code ${code})`,
        };
      case 114:
      case 500:
        return {
          category: 'unknown',
          code,
          customerMessageAr: 'طلبك قيد المراجعة والتحقق، يرجى الانتظار.',
          internalMessage: `Ambiguous provider response (code ${code})`,
        };
      default:
        return {
          category: 'unknown',
          code,
          customerMessageAr: 'طلبك قيد المراجعة والتحقق، يرجى الانتظار.',
          internalMessage: rawMsg || 'Unknown provider response',
        };
    }
  }

  private async requestJson<T = unknown>(
    ctx: ProviderAdapterContext,
    path: string,
    init?: {
      method?: 'GET' | 'POST';
      query?: Record<string, string | number | boolean | undefined>;
      body?: Record<string, unknown>;
    },
  ): Promise<T> {
    const token = this.getToken(ctx);
    const baseUrl = this.getBaseUrl(ctx);
    const normPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${baseUrl}${normPath}`);

    if (init?.query) {
      for (const [k, v] of Object.entries(init.query)) {
        if (v !== undefined && v !== null && String(v).length > 0) {
          url.searchParams.set(k, String(v));
        }
      }
    }

    const controller = new AbortController();
    const timeoutMs = ctx.timeoutMs > 0 ? ctx.timeoutMs : 15000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        [ctx.authParamName || 'api-token']: token,
      };
      const fetchInit: RequestInit = {
        method: init?.method ?? 'GET',
        headers,
        signal: controller.signal,
      };
      if (init?.method === 'POST' && init.body) {
        headers['Content-Type'] = 'application/json';
        fetchInit.body = JSON.stringify(init.body);
      }

      const res = await fetch(url.toString(), fetchInit);
      const rawText = await res.text();
      let parsed: unknown = null;
      try {
        parsed = rawText ? JSON.parse(rawText) : null;
      } catch {
        parsed = rawText;
      }

      if (!res.ok) {
        const mapped = this.mapError(parsed ?? res.status);
        const safeText = this.redactSecret(mapped.internalMessage, token);
        if (res.status === 429) {
          throw new ProviderAdapterError(safeText, {
            statusCode: 429,
            providerCode: mapped.code,
            errorCategory: 'retry',
            isRetryable: true,
            isRateLimit: true,
            retryAfterSeconds: 60,
          });
        }
        throw new ProviderAdapterError(safeText, {
          statusCode: res.status,
          providerCode: mapped.code,
          errorCategory: res.status >= 500 ? 'unknown' : mapped.category,
          isRetryable: res.status >= 500 || mapped.category === 'retry',
        });
      }

      if (parsed && typeof parsed === 'object') {
        const obj = parsed as Record<string, unknown>;
        const statusStr = String(obj.status ?? '').toLowerCase();
        if (
          obj.ok === false ||
          obj.success === false ||
          statusStr === 'error' ||
          statusStr === 'fail' ||
          statusStr === 'failed'
        ) {
          const mapped = this.mapError(obj);
          throw new ProviderAdapterError(
            this.redactSecret(mapped.internalMessage, token),
            {
              statusCode: 400,
              providerCode: mapped.code,
              errorCategory: mapped.category,
              isRetryable:
                mapped.category === 'retry' || mapped.category === 'unknown',
              retryAfterSeconds: mapped.code === 111 ? 60 : undefined,
            },
          );
        }
      }

      return parsed as T;
    } catch (err) {
      if (err instanceof ProviderAdapterError) throw err;
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      this.logger.warn(
        `Provider request failed on path ${normPath} (${isTimeout ? 'timeout' : 'network'})`,
      );
      throw new ProviderAdapterError(
        isTimeout
          ? 'انتهت مهلة الاتصال بالمزود.'
          : 'تعذر الاتصال بخادم المزود.',
        {
          statusCode: isTimeout ? 504 : 502,
          errorCategory: 'unknown',
          isRetryable: true,
          isTimeout,
        },
      );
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
        message: err instanceof Error ? err.message : 'فشل الاتصال بالمزود.',
      };
    }
  }

  async fetchProfile(
    ctx: ProviderAdapterContext,
  ): Promise<ProviderProfileResult> {
    const endpoint = ctx.endpoints.profile || '/client/api/profile';
    const data = await this.requestJson<Record<string, unknown>>(ctx, endpoint);
    const payload =
      data && typeof data.data === 'object' && data.data !== null
        ? (data.data as Record<string, unknown>)
        : data;

    return {
      email: typeof payload?.email === 'string' ? payload.email : undefined,
      username:
        typeof payload?.username === 'string' ? payload.username : undefined,
      balance: String(payload?.balance ?? '0'),
      currency:
        typeof payload?.currency === 'string' ? payload.currency : 'USD',
      raw: data,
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

  async fetchCatalog(
    ctx: ProviderAdapterContext,
  ): Promise<ProviderCatalogProduct[]> {
    const endpoint = ctx.endpoints.products || '/client/api/products';
    const raw = await this.requestJson<unknown>(ctx, endpoint);
    const list: unknown[] = Array.isArray(raw)
      ? raw
      : raw &&
          typeof raw === 'object' &&
          Array.isArray((raw as { data?: unknown[] }).data)
        ? (raw as { data: unknown[] }).data
        : [];

    const results: ProviderCatalogProduct[] = [];
    for (const entry of list) {
      const normalized = normalizeRawProviderCatalogItem(entry);
      const pricing = resolveCatalogItemPricing(normalized, { ctx });
      results.push({
        ...normalized,
        currency: pricing.currency ?? undefined,
        pricingType: pricing.pricingType,
        quantityMode: pricing.quantityMode,
        pricingStatus: pricing.pricingStatus,
      });
    }
    return results;
  }

  async createOrder(
    ctx: ProviderAdapterContext,
    input: ProviderCreateOrderInput,
  ): Promise<ProviderCreateOrderResult> {
    const orderUuid = input.orderUuid?.trim() || randomUUID();
    const template =
      ctx.endpoints.order || '/client/api/newOrder/{productId}/params';
    const path = template.replace(
      '{productId}',
      encodeURIComponent(input.externalProductId),
    );

    const query: Record<string, string | number | boolean | undefined> = {
      qty: input.qty,
      order_uuid: orderUuid,
      ...(input.params ?? {}),
    };

    const data = await this.requestJson<Record<string, unknown>>(ctx, path, {
      method: 'GET',
      query,
    });

    const payload =
      data && typeof data.data === 'object' && data.data !== null
        ? (data.data as Record<string, unknown>)
        : data;

    const providerOrderId =
      payload?.order_id !== undefined
        ? String(payload.order_id)
        : payload?.id !== undefined
          ? String(payload.id)
          : undefined;

    return {
      ok: true,
      orderUuid,
      providerOrderId,
      status: this.mapStatus(payload?.status ?? 'wait'),
      message: typeof data?.message === 'string' ? data.message : undefined,
      raw: data,
    };
  }

  async checkOrderStatus(
    ctx: ProviderAdapterContext,
    query: { orderIds?: string[]; orderUuids?: string[] },
  ): Promise<ProviderOrderStatusItem[]> {
    const endpoint = ctx.endpoints.status || '/client/api/check';
    const useUuid = Boolean(query.orderUuids?.length && !query.orderIds?.length);
    const list = useUuid ? query.orderUuids ?? [] : query.orderIds ?? [];
    if (list.length === 0) return [];

    const data = await this.requestJson<Record<string, unknown>>(ctx, endpoint, {
      method: 'GET',
      query: {
        orders: JSON.stringify(list),
        ...(useUuid ? { uuid: 1 } : {}),
      },
    });

    const items = Array.isArray(data?.data) ? data.data : [];
    return items
      .filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === 'object'),
      )
      .map((item) => ({
        providerOrderId:
          item.order_id !== undefined
            ? String(item.order_id)
            : item.id !== undefined
              ? String(item.id)
              : undefined,
        orderUuid:
          typeof item.order_uuid === 'string' ? item.order_uuid : undefined,
        status: this.mapStatus(item.status),
        message: typeof item.message === 'string' ? item.message : undefined,
        deliveredCode:
          typeof item.replay_api === 'string'
            ? item.replay_api
            : item.replay_api != null
              ? JSON.stringify(item.replay_api)
              : undefined,
        raw: item,
      }));
  }

  verifyWebhookSignature(
    headers: Record<string, string | string[] | undefined>,
    rawBody: Buffer | string,
    webhookSecret: string,
  ): boolean {
    return this.verifyWebhook(headers, rawBody, webhookSecret);
  }

  verifyWebhook(
    headers: Record<string, string | string[] | undefined>,
    rawBody: Buffer | string,
    webhookSecret: string,
    signatureConfig?: Record<string, unknown> | null,
  ): boolean {
    if (!webhookSecret) return false;

    const mode =
      typeof signatureConfig?.mode === 'string'
        ? signatureConfig.mode
        : 'hmac';

    if (mode === 'url_secret_and_ip') {
      // Explicit alternative for providers without HMAC support:
      // requires both URL secret (verified by controller) AND IP allowlist match.
      return signatureConfig?.ipAllowListVerified === true;
    }

    const headerName =
      typeof signatureConfig?.headerName === 'string'
        ? signatureConfig.headerName.toLowerCase()
        : 'x-webhook-signature';
    const rawSig = headers[headerName];
    const sig = Array.isArray(rawSig) ? rawSig[0] : rawSig;
    if (!sig) return false;

    const signedPayloadFormat =
      typeof signatureConfig?.signedPayloadFormat === 'string'
        ? signatureConfig.signedPayloadFormat
        : 'raw_body';

    let payloadToSign: Buffer | string = rawBody;
    if (signedPayloadFormat === 'timestamp_dot_raw_body') {
      const tsHeaderName =
        typeof signatureConfig?.timestampHeader === 'string'
          ? signatureConfig.timestampHeader.toLowerCase()
          : 'x-webhook-timestamp';
      const rawTs = headers[tsHeaderName] ?? headers['x-timestamp'];
      const tsVal = Array.isArray(rawTs) ? rawTs[0] : rawTs;
      if (!tsVal || !tsVal.trim()) {
        return false;
      }
      const rawBuf = Buffer.isBuffer(rawBody)
        ? rawBody
        : Buffer.from(rawBody, 'utf8');
      payloadToSign = Buffer.concat([
        Buffer.from(`${tsVal.trim()}.`, 'utf8'),
        rawBuf,
      ]);
    }

    const expected = createHmac('sha256', webhookSecret)
      .update(payloadToSign)
      .digest('hex');

    const cleanSig = sig.replace(/^sha256=/i, '').trim();
    const bufA = Buffer.from(cleanSig, 'utf8');
    const bufB = Buffer.from(expected, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
  }

  parseWebhookEvent(body: unknown): ProviderWebhookEvent {
    const parsed = this.parseWebhook(body);
    return {
      providerOrderId: parsed.providerOrderIds[0],
      orderUuid: parsed.orderUuids[0],
      status: parsed.statusHint ?? 'pending',
      raw: body,
    };
  }

  parseWebhook(body: unknown, rawBody?: string): ProviderWebhookParseResult {
    const providerOrderIds = new Set<string>();
    const orderUuids = new Set<string>();
    let statusHint: NormalizedProviderOrderStatus | undefined;

    const visit = (val: unknown, depth = 0) => {
      if (depth > 5 || val === null || val === undefined) return;
      if (typeof val === 'string') {
        const idMatches = val.match(/\bID_[a-zA-Z0-9]+\b/g);
        if (idMatches) {
          for (const m of idMatches) providerOrderIds.add(m);
        }
        const uuidMatches = val.match(
          /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi,
        );
        if (uuidMatches) {
          for (const u of uuidMatches) orderUuids.add(u);
        }
        return;
      }
      if (Array.isArray(val)) {
        for (const item of val) visit(item, depth + 1);
        return;
      }
      if (typeof val === 'object') {
        const obj = val as Record<string, unknown>;
        for (const [k, v] of Object.entries(obj)) {
          const lk = k.toLowerCase();
          if (
            (lk === 'order_id' || lk === 'orderid' || lk === 'id' || lk === 'order') &&
            (typeof v === 'string' || typeof v === 'number')
          ) {
            const s = String(v).trim();
            if (s) providerOrderIds.add(s);
          }
          if (
            (lk === 'order_uuid' || lk === 'uuid') &&
            typeof v === 'string' &&
            v.trim()
          ) {
            orderUuids.add(v.trim());
          }
          if (lk === 'status' && typeof v === 'string' && !statusHint) {
            statusHint = this.mapStatus(v);
          }
          visit(v, depth + 1);
        }
      }
    };

    visit(body);
    if (rawBody) visit(rawBody);

    return {
      providerOrderIds: Array.from(providerOrderIds),
      orderUuids: Array.from(orderUuids),
      statusHint,
      raw: body,
    };
  }
}
