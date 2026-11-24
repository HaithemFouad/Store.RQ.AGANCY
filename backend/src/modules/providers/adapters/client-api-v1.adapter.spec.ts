import { ClientApiV1Adapter } from './client-api-v1.adapter';
import { ProviderAdapterError, type ProviderAdapterContext } from './provider-adapter.interface';
import { BrandOneCardAdapter } from './brand-one-card.adapter';
import {
  CustomRestAdapter,
  SmmV2Adapter,
  Top1StoreAdapter,
} from './generic-rest.adapter';
import { ManualProviderAdapter } from './manual.adapter';
import { ProviderAdapterRegistry } from './provider-adapter.registry';

function makeCtx(): ProviderAdapterContext {
  return {
    providerId: 'prov-1',
    code: 'GUNES_TEK',
    baseUrl: 'https://api.gunes-tek.com',
    timeoutMs: 5000,
    authType: 'api-token',
    authParamName: 'api-token',
    endpoints: {
      profile: '/client/api/profile',
      products: '/client/api/products',
      order: '/client/api/newOrder/{productId}/params',
      status: '/client/api/check',
    },
    credentials: { apiToken: 'secret-token-xyz' },
  };
}

describe('ClientApiV1Adapter & ProviderAdapterRegistry', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('resolves client-api-v1 and aliases top1store / technorex_compatible', () => {
    const clientApiV1 = new ClientApiV1Adapter();
    const registry = new ProviderAdapterRegistry(
      new BrandOneCardAdapter(),
      new Top1StoreAdapter(),
      new SmmV2Adapter(),
      new CustomRestAdapter(),
      new ManualProviderAdapter(),
      clientApiV1,
    );

    expect(registry.getAdapter('client-api-v1')).toBe(clientApiV1);
    expect(registry.resolveOrderAdapter('top1store')).toBe(clientApiV1);
    expect(registry.resolveOrderAdapter('technorex_compatible')).toBe(clientApiV1);
    expect(clientApiV1.capabilities).toEqual({
      supportsBatchCheck: true,
      supportsWebhook: false,
      supportsUuidIdempotency: true,
    });
  });

  it('maps statuses and provider error codes into retry / final_refund / admin_alert / unknown', () => {
    const adapter = new ClientApiV1Adapter();

    expect(adapter.mapStatus('accept')).toBe('accepted');
    expect(adapter.mapStatus('reject')).toBe('rejected');
    expect(adapter.mapStatus('wait')).toBe('pending');

    expect(adapter.mapError({ code: 100 }).category).toBe('admin_alert');
    expect(adapter.mapError({ code: 123 }).category).toBe('admin_alert');
    expect(adapter.mapError({ code: 111 }).category).toBe('retry');
    expect(adapter.mapError({ code: 130 }).category).toBe('retry');
    expect(adapter.mapError({ code: 110 }).category).toBe('final_refund');
    expect(adapter.mapError({ code: 107 }).category).toBe('final_refund');
    expect(adapter.mapError({ code: 114 }).category).toBe('unknown');
    expect(adapter.mapError({ code: 500 }).category).toBe('unknown');
  });

  it('sends api-token header, order_uuid on createOrder, and batch uuid=1 on checkOrderStatus', async () => {
    const adapter = new ClientApiV1Adapter();
    const calls: Array<{ url: string; headers: HeadersInit | undefined }> = [];

    global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, headers: init?.headers });
      if (url.includes('/newOrder/')) {
        return new Response(
          JSON.stringify({
            status: 'OK',
            data: { order_id: 'ID_9912', status: 'wait', price: '2.5' },
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          status: 'OK',
          data: [
            {
              order_id: 'ID_9912',
              order_uuid: '11111111-1111-4111-8111-111111111111',
              status: 'accept',
              replay_api: 'PIN-XYZ-123',
            },
          ],
        }),
        { status: 200 },
      );
    }) as typeof fetch;

    const created = await adapter.createOrder(makeCtx(), {
      externalProductId: '501',
      qty: 1,
      orderUuid: '11111111-1111-4111-8111-111111111111',
      params: { playerId: '998877' },
    });
    expect(created.providerOrderId).toBe('ID_9912');
    expect(created.status).toBe('pending');
    expect(calls[0].url).toContain('order_uuid=11111111-1111-4111-8111-111111111111');
    expect((calls[0].headers as Record<string, string>)['api-token']).toBe('secret-token-xyz');

    const checked = await adapter.checkOrderStatus(makeCtx(), {
      orderUuids: ['11111111-1111-4111-8111-111111111111'],
    });
    expect(calls[1].url).toContain('uuid=1');
    expect(checked[0].status).toBe('accepted');
    expect(checked[0].deliveredCode).toBe('PIN-XYZ-123');
  });

  it('never leaks api-token in ProviderAdapterError', async () => {
    const adapter = new ClientApiV1Adapter();
    global.fetch = jest.fn(async () => {
      return new Response(
        JSON.stringify({ status: 'error', code: 121, message: 'Bad token secret-token-xyz' }),
        { status: 401 },
      );
    }) as typeof fetch;

    await expect(adapter.fetchProfile(makeCtx())).rejects.toThrow(ProviderAdapterError);
    try {
      await adapter.fetchProfile(makeCtx());
    } catch (e) {
      expect((e as Error).message).not.toContain('secret-token-xyz');
    }
  });
});
