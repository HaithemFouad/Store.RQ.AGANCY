import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type {
  IProviderAdapter,
  ProviderAdapterCapabilities,
  ProviderAdapterContext,
  ProviderBalanceResult,
  ProviderCatalogProduct,
  ProviderCreateOrderInput,
  ProviderCreateOrderResult,
  ProviderOrderStatusItem,
  ProviderProfileResult,
  ProviderWebhookEvent,
} from './provider-adapter.interface';

/**
 * Documented template for SMM-v2 / custom JSON-form providers (`POST /api/v2`
 * with `key` + `action=balance|services|add|status`).
 * Clone and customize endpoint field names when onboarding a non-`client-api-v1`
 * provider.
 */
@Injectable()
export class GenericSmmAdapter implements IProviderAdapter {
  readonly adapterType = 'smm_v2' as const;
  readonly capabilities: ProviderAdapterCapabilities = {
    supportsBatchCheck: false,
    supportsWebhook: false,
    supportsUuidIdempotency: false,
  };

  async checkConnection(ctx: ProviderAdapterContext) {
    try {
      const profile = await this.fetchProfile(ctx);
      return {
        ok: true,
        message: 'تم الاتصال بمزود SMM بنجاح.',
        balance: profile.balance,
        currency: profile.currency,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'فشل الاتصال بمزود SMM.',
      };
    }
  }

  async fetchProfile(ctx: ProviderAdapterContext): Promise<ProviderProfileResult> {
    const token = ctx.credentials.apiKey || ctx.credentials.apiToken || '';
    const res = await fetch(`${ctx.baseUrl.replace(/\/+$/, '')}/api/v2`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ key: token, action: 'balance' }).toString(),
    });
    const data = (await res.json()) as Record<string, unknown>;
    return {
      balance: String(data?.balance ?? '0'),
      currency: typeof data?.currency === 'string' ? data.currency : 'USD',
      raw: data,
    };
  }

  async fetchBalance(ctx: ProviderAdapterContext): Promise<ProviderBalanceResult> {
    const p = await this.fetchProfile(ctx);
    return { balance: p.balance, currency: p.currency, raw: p.raw };
  }

  async fetchCatalog(ctx: ProviderAdapterContext): Promise<ProviderCatalogProduct[]> {
    const token = ctx.credentials.apiKey || ctx.credentials.apiToken || '';
    const res = await fetch(`${ctx.baseUrl.replace(/\/+$/, '')}/api/v2`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ key: token, action: 'services' }).toString(),
    });
    const list = (await res.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(list)) return [];
    return list.map((item) => ({
      externalId: String(item.service ?? ''),
      name: String(item.name ?? ''),
      categoryLabel: String(item.category ?? 'عام'),
      price: Number(item.rate ?? 0),
      minQuantity: item.min ? Number(item.min) : null,
      maxQuantity: item.max ? Number(item.max) : null,
      available: true,
      availability: 'available',
      raw: item,
    }));
  }

  async createOrder(
    ctx: ProviderAdapterContext,
    input: ProviderCreateOrderInput,
  ): Promise<ProviderCreateOrderResult> {
    const token = ctx.credentials.apiKey || ctx.credentials.apiToken || '';
    const link = String(input.params?.link ?? input.params?.playerId ?? '');
    const res = await fetch(`${ctx.baseUrl.replace(/\/+$/, '')}/api/v2`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        key: token,
        action: 'add',
        service: input.externalProductId,
        link,
        quantity: String(input.qty),
      }).toString(),
    });
    const data = (await res.json()) as Record<string, unknown>;
    return {
      ok: Boolean(data?.order),
      orderUuid: input.orderUuid || randomUUID(),
      providerOrderId: data?.order ? String(data.order) : undefined,
      status: 'pending',
      raw: data,
    };
  }

  async checkOrderStatus(
    ctx: ProviderAdapterContext,
    query: { orderIds?: string[] },
  ): Promise<ProviderOrderStatusItem[]> {
    const token = ctx.credentials.apiKey || ctx.credentials.apiToken || '';
    const id = query.orderIds?.[0];
    if (!id) return [];
    const res = await fetch(`${ctx.baseUrl.replace(/\/+$/, '')}/api/v2`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        key: token,
        action: 'status',
        order: id,
      }).toString(),
    });
    const data = (await res.json()) as Record<string, unknown>;
    const rawStatus = String(data?.status ?? '').toLowerCase();
    const status =
      rawStatus === 'completed'
        ? 'accepted'
        : rawStatus === 'canceled' || rawStatus === 'refunded'
          ? 'rejected'
          : 'pending';
    return [{ providerOrderId: id, status, raw: data }];
  }

  verifyWebhookSignature(): boolean {
    return false;
  }

  parseWebhookEvent(body: unknown): ProviderWebhookEvent {
    return { status: 'pending', raw: body };
  }
}
