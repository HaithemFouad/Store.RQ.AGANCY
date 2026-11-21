import { Injectable } from '@nestjs/common';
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

@Injectable()
export class ManualProviderAdapter implements IProviderAdapter {
  readonly adapterType = 'manual' as const;

  async checkConnection(): Promise<{ ok: boolean; message: string }> {
    return {
      ok: true,
      message: 'التنفيذ اليدوي جاهز ويعمل بشكل طبيعي.',
    };
  }

  async fetchProfile(): Promise<ProviderProfileResult> {
    return { balance: '0', raw: { mode: 'manual' } };
  }

  async fetchBalance(): Promise<ProviderBalanceResult> {
    return { balance: '0', raw: { mode: 'manual' } };
  }

  async fetchCatalog(): Promise<ProviderCatalogProduct[]> {
    return [];
  }

  async createOrder(
    _ctx: ProviderAdapterContext,
    input: ProviderCreateOrderInput,
  ): Promise<ProviderCreateOrderResult> {
    return {
      ok: true,
      orderUuid: input.orderUuid || 'manual',
      status: 'pending',
      message: 'تم توجيه الطلب للتنفيذ اليدوي.',
      raw: { mode: 'manual' },
    };
  }

  async checkOrderStatus(): Promise<ProviderOrderStatusItem[]> {
    return [];
  }

  verifyWebhookSignature(): boolean {
    return false;
  }

  parseWebhookEvent(body: unknown): ProviderWebhookEvent {
    throw new ProviderAdapterError('التنفيذ اليدوي لا يدعم Webhooks.', {
      statusCode: 400,
    });
  }
}
