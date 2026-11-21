import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'http';
import { AddressInfo } from 'net';
import { BrandOneCardAdapter } from './brand-one-card.adapter';
import {
  ProviderAdapterError,
  type ProviderAdapterContext,
} from './provider-adapter.interface';
import { ProviderAdapterRegistry } from './provider-adapter.registry';
import {
  CustomRestAdapter,
  SmmV2Adapter,
  Top1StoreAdapter,
} from './generic-rest.adapter';
import { ManualProviderAdapter } from './manual.adapter';

type RouteHandler = (
  req: IncomingMessage,
  body: string,
  res: ServerResponse,
) => void;

describe('BrandOneCardAdapter & ProviderAdapterRegistry (Unit Tests with Mock HTTP Server)', () => {
  let server: Server;
  let baseUrl: string;
  let currentHandler: RouteHandler;
  let lastHeaders: Record<string, string | string[] | undefined> = {};
  let lastMethod = '';
  let lastUrl = '';
  let lastBody = '';

  const adapter = new BrandOneCardAdapter();
  const secretToken = 'boc_super_secret_token_998877';

  const makeCtx = (overrides?: Partial<ProviderAdapterContext>): ProviderAdapterContext => ({
    providerId: 'prov-1',
    code: 'BRAND_ONE_CARD',
    baseUrl,
    timeoutMs: 2000,
    authType: 'api-token',
    authParamName: 'api-token',
    endpoints: {
      profile: '/client/api/profile',
      products: '/client/api/products',
      order: '/client/api/newOrder/{productId}/params',
      status: '/client/api/check',
    },
    credentials: {
      apiToken: secretToken,
    },
    ...overrides,
  });

  beforeAll(async () => {
    currentHandler = (_req, _body, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    };

    server = createServer((req, res) => {
      lastHeaders = req.headers;
      lastMethod = req.method || '';
      lastUrl = req.url || '';
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        lastBody = Buffer.concat(chunks).toString('utf8');
        currentHandler(req, lastBody, res);
      });
    });

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('0. Registers all adapters in ProviderAdapterRegistry without if/else chains', () => {
    const registry = new ProviderAdapterRegistry(
      adapter,
      new Top1StoreAdapter(),
      new SmmV2Adapter(),
      new CustomRestAdapter(),
      new ManualProviderAdapter(),
    );

    expect(registry.getAdapter('technorex_compatible')).toBe(adapter);
    expect(registry.getAdapter('top1store').adapterType).toBe('top1store');
    expect(registry.getAdapter('smm_v2').adapterType).toBe('smm_v2');
    expect(registry.getAdapter('custom_rest').adapterType).toBe('custom_rest');
    expect(registry.getAdapter('manual').adapterType).toBe('manual');
  });

  it('1 & 2. Sends api-token header and fetches Profile & Balance', async () => {
    currentHandler = (_req, _body, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          email: 'merchant@roknrawqan.com',
          balance: '1420.50',
          currency: 'USD',
        }),
      );
    };

    const profile = await adapter.fetchProfile(makeCtx());
    expect(lastMethod).toBe('GET');
    expect(lastUrl).toBe('/client/api/profile');
    expect(lastHeaders['api-token']).toBe(secretToken);
    expect(profile.email).toBe('merchant@roknrawqan.com');
    expect(profile.balance).toBe('1420.50');
    expect(profile.currency).toBe('USD');
  });

  it('3. Fetches Products catalog and category content', async () => {
    currentHandler = (req, _body, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      if (req.url?.startsWith('/client/api/content/')) {
        res.end(
          JSON.stringify({
            data: [
              { id: '101', name: 'PUBG 60 UC', price: 0.95, available: true },
            ],
          }),
        );
        return;
      }
      res.end(
        JSON.stringify({
          products: [
            {
              id: '501',
              name: 'PUBG Mobile Global',
              category_id: '10',
              category_name: 'Games',
              price: 4.5,
              params: ['player_id'],
            },
          ],
        }),
      );
    };

    const products = await adapter.fetchCatalog(makeCtx());
    expect(lastUrl).toBe('/client/api/products');
    expect(products).toHaveLength(1);
    expect(products[0].externalId).toBe('501');
    expect(products[0].price).toBe(4.5);

    const catItems = await adapter.fetchProductDetails(makeCtx(), '10');
    expect(lastUrl).toBe('/client/api/content/10');
    expect(catItems[0].externalId).toBe('101');
  });

  it('4 & 5. Creates Order with UUIDv4 and reuses exact orderUuid on retry', async () => {
    currentHandler = (_req, body, res) => {
      const parsed = JSON.parse(body) as { order_uuid: string; qty: number };
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          status: 'accept',
          order_id: 'BOC-9001',
          order_uuid: parsed.order_uuid,
        }),
      );
    };

    const first = await adapter.createOrder(makeCtx(), {
      externalProductId: '501',
      qty: 1,
      params: { player_id: '5123456789' },
    });

    expect(lastMethod).toBe('POST');
    expect(lastUrl).toBe('/client/api/newOrder/501/params');
    expect(first.ok).toBe(true);
    expect(first.status).toBe('accepted');
    expect(first.providerOrderId).toBe('BOC-9001');
    expect(first.orderUuid).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );

    const sentFirstBody = JSON.parse(lastBody) as {
      order_uuid: string;
      qty: number;
      player_id: string;
    };
    expect(sentFirstBody.qty).toBe(1);
    expect(sentFirstBody.player_id).toBe('5123456789');

    // Retry with explicit orderUuid must reuse the exact same UUID
    const fixedUuid = first.orderUuid;
    const retried = await adapter.createOrder(makeCtx(), {
      externalProductId: '501',
      qty: 1,
      orderUuid: fixedUuid,
      params: { player_id: '5123456789' },
    });
    expect(retried.orderUuid).toBe(fixedUuid);
  });

  it('6. Handles accept, reject, and wait statuses in checkOrderStatus (by ID and UUID)', async () => {
    currentHandler = (_req, _body, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          orders: [
            { order_id: '1', status: 'accept', code: 'PIN-123' },
            { order_id: '2', status: 'reject', message: 'Invalid ID' },
            { order_id: '3', status: 'wait' },
          ],
        }),
      );
    };

    const byIds = await adapter.checkOrderStatus(makeCtx(), {
      orderIds: ['1', '2', '3'],
    });
    expect(lastUrl).toContain('/client/api/check?orders=');
    expect(byIds.map((i) => i.status)).toEqual([
      'accepted',
      'rejected',
      'pending',
    ]);
    expect(byIds[0].deliveredCode).toBe('PIN-123');
    expect(byIds[1].message).toBe('Invalid ID');

    await adapter.checkOrderStatus(makeCtx(), {
      orderUuids: ['uuid-1'],
    });
    expect(lastUrl).toContain('uuid=1');
  });

  it('7. Detects API errors returned with HTTP 200 JSON', async () => {
    currentHandler = (_req, _body, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          status: 'error',
          message: 'Insufficient balance',
        }),
      );
    };

    await expect(
      adapter.createOrder(makeCtx(), {
        externalProductId: '501',
        qty: 1,
      }),
    ).rejects.toMatchObject({
      name: 'ProviderAdapterError',
      message: 'Insufficient balance',
      isRetryable: false,
    });
  });

  it('8. Handles HTTP 429 Rate Limit with Retry-After', async () => {
    currentHandler = (_req, _body, res) => {
      res.writeHead(429, {
        'Content-Type': 'application/json',
        'Retry-After': '30',
      });
      res.end(JSON.stringify({ message: 'Too many requests' }));
    };

    await expect(adapter.fetchBalance(makeCtx())).rejects.toMatchObject({
      statusCode: 429,
      isRateLimit: true,
      isRetryable: true,
      retryAfterSeconds: 30,
    });
  });

  it('9. Handles Request Timeout cleanly', async () => {
    currentHandler = (_req, _body, res) => {
      setTimeout(() => {
        if (!res.writableEnded) {
          res.writeHead(200);
          res.end('{}');
        }
      }, 400);
    };

    await expect(
      adapter.fetchProfile(makeCtx({ timeoutMs: 80 })),
    ).rejects.toMatchObject({
      statusCode: 504,
      isTimeout: true,
      isRetryable: true,
    });
  });

  it('10. Never leaks API Token in thrown errors even if upstream echoes it', async () => {
    currentHandler = (_req, _body, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          status: 'error',
          message: `Invalid token: ${secretToken}`,
        }),
      );
    };

    try {
      await adapter.fetchProfile(makeCtx());
      fail('Expected ProviderAdapterError');
    } catch (err) {
      expect(err).toBeInstanceOf(ProviderAdapterError);
      const message = (err as Error).message;
      expect(message).not.toContain(secretToken);
      expect(message).toContain('[REDACTED]');
    }
  });
});
