import { ValidationPipe, type RawBodyRequest } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { createHmac } from 'crypto';
import { text, type Request } from 'express';
import { existsSync } from 'fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose, { Model, Types } from 'mongoose';
import request from 'supertest';
import { NoSqlInjectionMiddleware } from '../../common/middleware/nosql-injection.middleware';
import { encryptApiToken } from '../../common/utils/token-crypto.util';
import { OrderEventsService } from '../customers/order-events.service';
import { OrderFulfillmentService } from '../customers/order-fulfillment.service';
import {
  CustomerNotification,
  CustomerNotificationSchema,
} from '../customers/schemas/customer-notification.schema';
import {
  CustomerOrder,
  CustomerOrderSchema,
  type CustomerOrderDocument,
} from '../customers/schemas/customer-order.schema';
import {
  CustomerWallet,
  CustomerWalletSchema,
} from '../customers/schemas/customer-wallet.schema';
import {
  Customer,
  CustomerSchema,
  type CustomerDocument,
} from '../customers/schemas/customer.schema';
import {
  WalletTransaction,
  WalletTransactionSchema,
} from '../customers/schemas/wallet-transaction.schema';
import { BrandOneCardAdapter } from './adapters/brand-one-card.adapter';
import { ClientApiV1Adapter } from './adapters/client-api-v1.adapter';
import {
  CustomRestAdapter,
  SmmV2Adapter,
  Top1StoreAdapter,
} from './adapters/generic-rest.adapter';
import { ManualProviderAdapter } from './adapters/manual.adapter';
import { ProviderAdapterRegistry } from './adapters/provider-adapter.registry';
import { CredentialsService } from './credentials.service';
import { ProviderAdminOpsService } from './provider-admin-ops.service';
import { ProviderWebhooksController } from './provider-webhooks.controller';
import {
  ProductProviderMapping,
  ProductProviderMappingSchema,
} from './schemas/product-provider-mapping.schema';
import {
  ServiceProvider,
  ServiceProviderSchema,
  type ServiceProviderDocument,
} from './schemas/service-provider.schema';
import {
  StoreProduct,
  StoreProductSchema,
} from './schemas/store-product.schema';
import {
  WebhookEvent,
  WebhookEventSchema,
  type WebhookEventDocument,
} from './schemas/webhook-event.schema';

describe('Phase 5 & 6: Provider Webhooks & Admin Ops (Real MongoDB)', () => {
  let mongod: MongoMemoryServer;
  let app: import('@nestjs/common').INestApplication;
  let providerModel: Model<ServiceProviderDocument>;
  let webhookEventModel: Model<WebhookEventDocument>;
  let orderModel: Model<CustomerOrderDocument>;
  let customerModel: Model<CustomerDocument>;
  let adminOpsService: ProviderAdminOpsService;

  const ENC_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const originalFetch = global.fetch;

  beforeAll(async () => {
    const localMongod = 'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe';
    const systemBinary =
      process.env.MONGOMS_SYSTEM_BINARY ||
      (existsSync(localMongod) ? localMongod : undefined);
    mongod = await MongoMemoryServer.create(
      systemBinary ? { binary: { systemBinary } } : undefined,
    );

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
              PROVIDER_TOKEN_ENCRYPTION_KEY: ENC_KEY,
              JWT_SECRET: ENC_KEY,
            }),
          ],
        }),
        EventEmitterModule.forRoot(),
        MongooseModule.forRoot(mongod.getUri()),
        MongooseModule.forFeature([
          { name: ServiceProvider.name, schema: ServiceProviderSchema },
          { name: WebhookEvent.name, schema: WebhookEventSchema },
          { name: CustomerOrder.name, schema: CustomerOrderSchema },
          { name: Customer.name, schema: CustomerSchema },
          { name: CustomerWallet.name, schema: CustomerWalletSchema },
          { name: WalletTransaction.name, schema: WalletTransactionSchema },
          { name: CustomerNotification.name, schema: CustomerNotificationSchema },
          { name: StoreProduct.name, schema: StoreProductSchema },
          { name: ProductProviderMapping.name, schema: ProductProviderMappingSchema },
        ]),
      ],
      controllers: [ProviderWebhooksController],
      providers: [
        ClientApiV1Adapter,
        BrandOneCardAdapter,
        Top1StoreAdapter,
        SmmV2Adapter,
        CustomRestAdapter,
        ManualProviderAdapter,
        ProviderAdapterRegistry,
        {
          provide: CredentialsService,
          useValue: {
            getDecryptedCredentialsInternal: jest
              .fn()
              .mockResolvedValue({ apiToken: 'tok-wh-test' }),
          },
        },
        OrderEventsService,
        OrderFulfillmentService,
        ProviderAdminOpsService,
      ],
    }).compile();

    app = moduleRef.createNestApplication({ rawBody: true });
    app.setGlobalPrefix('api/v1');
    app.use(
      text({
        limit: '100kb',
        type: ['text/plain', 'text/*'],
        verify: (req, _res, buf) => {
          (req as RawBodyRequest<Request>).rawBody = buf;
        },
      }),
    );
    const middleware = new NoSqlInjectionMiddleware();
    app.use((req: any, res: any, next: any) => middleware.use(req, res, next));
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    providerModel = moduleRef.get(getModelToken(ServiceProvider.name));
    webhookEventModel = moduleRef.get(getModelToken(WebhookEvent.name));
    await webhookEventModel.syncIndexes();
    orderModel = moduleRef.get(getModelToken(CustomerOrder.name));
    customerModel = moduleRef.get(getModelToken(Customer.name));
    adminOpsService = moduleRef.get(ProviderAdminOpsService);
  }, 60_000);

  afterAll(async () => {
    await app?.close();
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    global.fetch = originalFetch;
    await Promise.all([
      providerModel.deleteMany({}),
      webhookEventModel.deleteMany({}),
      orderModel.deleteMany({}),
      customerModel.deleteMany({}),
    ]);
  });

  it('returns identical 404 for wrong slug, wrong secret, and cross-provider secret', async () => {
    const secretA = 'aaaa1111aaaa1111aaaa1111aaaa1111aaaa1111aaaa1111aaaa1111aaaa1111';
    const secretB = 'bbbb2222bbbb2222bbbb2222bbbb2222bbbb2222bbbb2222bbbb2222bbbb2222';

    await providerModel.create({
      name: 'Top1Store',
      code: 'TOP1',
      slug: 'top1store',
      baseUrl: 'https://api.top1store.com',
      integrationType: 'api',
      adapterType: 'top1store',
      adapterKey: 'client-api-v1',
      webhookEnabled: true,
      webhookSecret: encryptApiToken(secretA, ENC_KEY),
    });
    await providerModel.create({
      name: 'Gunes-Tek',
      code: 'GUNES',
      slug: 'gunes-tek',
      baseUrl: 'https://api.gunes-tek.com',
      integrationType: 'api',
      adapterType: 'client-api-v1',
      adapterKey: 'client-api-v1',
      webhookEnabled: true,
      webhookSecret: encryptApiToken(secretB, ENC_KEY),
    });

    const badSlug = await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/unknown-slug/${secretA}`)
      .send({ ok: true });
    const badSecret = await request(app.getHttpServer())
      .post('/api/v1/webhooks/providers/top1store/wrong-secret')
      .send({ ok: true });
    const crossSecret = await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/top1store/${secretB}`)
      .send({ ok: true });

    expect(badSlug.status).toBe(404);
    expect(badSecret.status).toBe(404);
    expect(crossSecret.status).toBe(404);
    expect(badSlug.body).toEqual(badSecret.body);
    expect(badSecret.body).toEqual(crossSecret.body);
  });

  it('stores GET & POST garbage payloads (including $/. keys) with 200 ok, masks secret, and ignores forged reject when check says accept', async () => {
    const secret = 'cccc3333cccc3333cccc3333cccc3333cccc3333cccc3333cccc3333cccc3333';
    const prov = await providerModel.create({
      name: 'Top1Store',
      code: 'TOP1_WH',
      slug: 'top1-wh',
      baseUrl: 'https://api.top1store.com',
      integrationType: 'api',
      adapterType: 'top1store',
      adapterKey: 'client-api-v1',
      webhookEnabled: true,
      webhookSecret: encryptApiToken(secret, ENC_KEY),
      ipAllowList: ['127.0.0.1', '::1', '::ffff:127.0.0.1'],
      signatureConfig: { mode: 'url_secret_and_ip' },
    });

    const cust = await customerModel.create({
      customerCode: 'C-WH1',
      displayName: 'Webhook Cust',
      firstName: 'W',
      lastName: 'C',
      email: 'wh@example.com',
      username: 'wh_cust',
      passwordHash: 'hash',
      status: 'active',
    });

    const order = await orderModel.create({
      orderNumber: 'ORD-WH-1',
      customerId: cust._id,
      customerSnapshot: {
        customerCode: cust.customerCode,
        displayName: cust.displayName,
        email: cust.email,
        phone: '',
        tier: '',
      },
      productId: 'p1',
      productName: 'UC',
      finalPrice: 50,
      originalPrice: 50,
      status: 'processing',
      fulfillmentMethod: 'automatic',
      providerId: prov._id,
      providerOrderId: 'ID_REAL_99',
    });

    // 1. Garbage POST with $/. keys & sensitive headers -> 200 ok
    const garbagePost = await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/top1-wh/${secret}`)
      .set('Cookie', 'session=secret-cookie')
      .set('Authorization', 'Bearer secret-auth')
      .send({ $ne: 'x', 'a.b': 'y', random: 123 });
    expect(garbagePost.status).toBe(200);
    expect(garbagePost.body).toEqual({ ok: true });

    // 2. GET webhook stored
    const getRes = await request(app.getHttpServer())
      .get(`/api/v1/webhooks/providers/top1-wh/${secret}?ping=1`);
    expect(getRes.status).toBe(200);
    expect(getRes.body).toEqual({ ok: true });

    // 3. Forged "reject" in webhook body while provider check returns "accept"
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({
          status: 'OK',
          data: [{ order_id: 'ID_REAL_99', status: 'accept', replay_api: 'REAL-CODE' }],
        }),
        { status: 200 },
      ),
    ) as typeof fetch;

    const forged = await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/top1-wh/${secret}`)
      .send({ order_id: 'ID_REAL_99', status: 'reject' });
    expect(forged.body).toEqual({ ok: true });

    const updatedOrder = await orderModel.findById(order._id).lean();
    expect(updatedOrder?.status).toBe('completed');
    expect(updatedOrder?.replayApi).toBe('REAL-CODE');

    const storedEvents = await webhookEventModel
      .find({ providerId: prov._id })
      .sort({ createdAt: 1 })
      .lean();
    expect(storedEvents).toHaveLength(3);
    expect(storedEvents[0].path).toBe('/api/v1/webhooks/providers/top1-wh/[REDACTED]');
    expect(storedEvents[0].headers['cookie']).toBeUndefined();
    expect(storedEvents[0].headers['authorization']).toBeUndefined();
    expect(storedEvents[1].method).toBe('GET');
    expect(storedEvents[2].processingResult).toBe('synced_orders');
  });

  it('reveals masked/full webhook config and runs 3-part compatibility test', async () => {
    const prov = await providerModel.create({
      name: 'Gunes-Tek',
      code: 'GUNES_CT',
      slug: 'gunes-ct',
      baseUrl: 'https://api.gunes-tek.com',
      integrationType: 'api',
      adapterType: 'client-api-v1',
      adapterKey: 'client-api-v1',
      webhookEnabled: true,
    });

    await adminOpsService.regenerateWebhookSecret(
      prov._id.toString(),
      { id: 'admin-1', email: 'admin@test.local', role: 'super_admin' } as any,
      { ipAddress: '127.0.0.1', userAgent: 'jest' },
    );

    const masked = await adminOpsService.getWebhookConfig(
      prov._id.toString(),
      false,
      'https://api.example.com',
    );
    expect(masked.webhookUrl).toContain('••••••••');

    const revealed = await adminOpsService.getWebhookConfig(
      prov._id.toString(),
      true,
      'https://api.example.com',
    );
    expect(revealed.webhookUrl).not.toContain('••••••••');

    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/profile')) {
        return new Response(JSON.stringify({ balance: '12.50', email: 'g@t.c' }), {
          status: 200,
        });
      }
      if (url.includes('/products')) {
        return new Response(
          JSON.stringify([{ id: 10, name: 'Test Prod', price: 1.5, available: true }]),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ status: 'OK', data: [] }), { status: 200 });
    }) as typeof fetch;

    const compat = await adminOpsService.runCompatibilityTest(prov._id.toString());
    expect(compat.ok).toBe(true);
    expect(compat.checks.map((c) => c.key)).toEqual(['profile', 'products', 'check']);
  });

  it('verifies HMAC signature against exact original rawBody bytes and rejects tampered/invalid/missing rawBody', async () => {
    const secret = 'dddd4444dddd4444dddd4444dddd4444dddd4444dddd4444dddd4444dddd4444';
    const prov = await providerModel.create({
      name: 'RawBodyProvider',
      code: 'RAW_PROV',
      slug: 'raw-prov',
      baseUrl: 'https://api.raw.local',
      integrationType: 'api',
      adapterType: 'top1store',
      adapterKey: 'client-api-v1',
      webhookEnabled: true,
      webhookSecret: encryptApiToken(secret, ENC_KEY),
    });

    const cust = await customerModel.create({
      customerCode: 'C-RAW1',
      displayName: 'RawBody Cust',
      firstName: 'R',
      lastName: 'C',
      email: 'raw@example.com',
      username: 'raw_cust',
      passwordHash: 'hash',
      status: 'active',
    });

    const order = await orderModel.create({
      orderNumber: 'ORD-RAW-1',
      customerId: cust._id,
      customerSnapshot: {
        customerCode: cust.customerCode,
        displayName: cust.displayName,
        email: cust.email,
        phone: '',
        tier: '',
      },
      productId: 'p1',
      productName: 'UC',
      finalPrice: 50,
      originalPrice: 50,
      status: 'processing',
      fulfillmentMethod: 'automatic',
      providerId: prov._id,
      providerOrderId: 'ID_RAW_1',
    });

    // Non-canonical JSON formatting (extra whitespace + unsorted keys)
    const rawPayload = '{ "z": 1,  "order_id": "ID_RAW_1",   "a": 2 }';
    const validSig = createHmac('sha256', secret).update(rawPayload).digest('hex');

    // 1. Invalid signature -> signature_invalid, order remains processing
    const badSigRes = await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/raw-prov/${secret}`)
      .set('Content-Type', 'application/json')
      .set('x-webhook-signature', '0'.repeat(64))
      .send(rawPayload);
    expect(badSigRes.status).toBe(200);

    // 2. Single-byte change in rawBody with previous signature -> signature_invalid
    const tamperedPayload = '{ "z": 2,  "order_id": "ID_RAW_1",   "a": 2 }';
    const tamperedRes = await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/raw-prov/${secret}`)
      .set('Content-Type', 'application/json')
      .set('x-webhook-signature', validSig)
      .send(tamperedPayload);
    expect(tamperedRes.status).toBe(200);

    const eventsBeforeValid = await webhookEventModel
      .find({ providerId: prov._id })
      .sort({ createdAt: 1 })
      .lean();
    expect(eventsBeforeValid).toHaveLength(2);
    expect(eventsBeforeValid[0].processingResult).toBe('signature_invalid');
    expect(eventsBeforeValid[1].processingResult).toBe('signature_invalid');

    const orderStillProcessing = await orderModel.findById(order._id).lean();
    expect(orderStillProcessing?.status).toBe('processing');

    // 3. Valid signature computed over exact raw bytes -> synced_orders
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({
          status: 'OK',
          data: [{ order_id: 'ID_RAW_1', status: 'accept', replay_api: 'RAW-OK' }],
        }),
        { status: 200 },
      ),
    ) as typeof fetch;

    const validRes = await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/raw-prov/${secret}`)
      .set('Content-Type', 'application/json')
      .set('x-webhook-signature', `sha256=${validSig}`)
      .send(rawPayload);
    expect(validRes.status).toBe(200);

    const updatedOrder = await orderModel.findById(order._id).lean();
    expect(updatedOrder?.status).toBe('completed');
    expect(updatedOrder?.replayApi).toBe('RAW-OK');

    // 4. Missing rawBody on POST (unsupported content-type or empty unparsed stream) -> 400 Bad Request
    const missingRawBodyRes = await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/raw-prov/${secret}`)
      .set('Content-Type', 'application/octet-stream')
      .set('x-webhook-signature', validSig);
    expect(missingRawBodyRes.status).toBe(400);
  });

  it('rejects missing signature for HMAC providers, enforces url_secret_and_ip alternative, and blocks replay attacks', async () => {
    const hmacSecret = 'eeee5555eeee5555eeee5555eeee5555eeee5555eeee5555eeee5555eeee5555';
    const altSecret = 'ffff6666ffff6666ffff6666ffff6666ffff6666ffff6666ffff6666ffff6666';

    // Provider 1: Default HMAC mode (no signatureConfig -> requires HMAC)
    const hmacProv = await providerModel.create({
      name: 'HmacStrictProvider',
      code: 'HMAC_STRICT',
      slug: 'hmac-strict',
      baseUrl: 'https://api.hmac.local',
      integrationType: 'api',
      adapterType: 'top1store',
      adapterKey: 'client-api-v1',
      webhookEnabled: true,
      webhookSecret: encryptApiToken(hmacSecret, ENC_KEY),
    });

    // Provider 2: url_secret_and_ip mode WITH empty ipAllowList (missing alternative auth)
    await providerModel.create({
      name: 'AltMissingIpProvider',
      code: 'ALT_NO_IP',
      slug: 'alt-no-ip',
      baseUrl: 'https://api.alt1.local',
      integrationType: 'api',
      adapterType: 'top1store',
      adapterKey: 'client-api-v1',
      webhookEnabled: true,
      webhookSecret: encryptApiToken(altSecret, ENC_KEY),
      ipAllowList: [],
      signatureConfig: { mode: 'url_secret_and_ip' },
    });

    // Provider 3: url_secret_and_ip mode WITH non-matching ipAllowList
    await providerModel.create({
      name: 'AltWrongIpProvider',
      code: 'ALT_WRONG_IP',
      slug: 'alt-wrong-ip',
      baseUrl: 'https://api.alt2.local',
      integrationType: 'api',
      adapterType: 'top1store',
      adapterKey: 'client-api-v1',
      webhookEnabled: true,
      webhookSecret: encryptApiToken(altSecret, ENC_KEY),
      ipAllowList: ['203.0.113.10'],
      signatureConfig: { mode: 'url_secret_and_ip' },
    });

    // 1. Missing signature on HMAC provider -> signature_invalid
    const missingSigRes = await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/hmac-strict/${hmacSecret}`)
      .send({ order_id: 'ID_HMAC_1', status: 'accept' });
    expect(missingSigRes.status).toBe(200);

    // 2. Missing IP allowlist on url_secret_and_ip provider -> signature_invalid
    const missingIpRes = await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/alt-no-ip/${altSecret}`)
      .send({ order_id: 'ID_ALT_1', status: 'accept' });
    expect(missingIpRes.status).toBe(200);

    // 3. Non-matching IP on ipAllowList -> 404 Not found
    const wrongIpRes = await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/alt-wrong-ip/${altSecret}`)
      .send({ order_id: 'ID_ALT_2', status: 'accept' });
    expect(wrongIpRes.status).toBe(404);

    // 4. Stale timestamp -> replay_rejected
    const stalePayload = JSON.stringify({ order_id: 'ID_REPLAY_1', status: 'accept' });
    const staleSig = createHmac('sha256', hmacSecret).update(stalePayload).digest('hex');
    const oldTs = String(Math.floor((Date.now() - 15 * 60 * 1000) / 1000));
    const staleRes = await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/hmac-strict/${hmacSecret}`)
      .set('Content-Type', 'application/json')
      .set('x-webhook-signature', staleSig)
      .set('x-webhook-timestamp', oldTs)
      .send(stalePayload);
    expect(staleRes.status).toBe(200);

    // 5. Duplicate event_id -> first accepted, second marked replay_duplicate
    const replayPayload = JSON.stringify({
      event_id: 'evt-unique-100',
      order_id: 'ID_REPLAY_2',
      status: 'accept',
    });
    const replaySig = createHmac('sha256', hmacSecret).update(replayPayload).digest('hex');
    const freshTs = String(Math.floor(Date.now() / 1000));

    await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/hmac-strict/${hmacSecret}`)
      .set('Content-Type', 'application/json')
      .set('x-webhook-signature', replaySig)
      .set('x-webhook-timestamp', freshTs)
      .send(replayPayload);

    await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/hmac-strict/${hmacSecret}`)
      .set('Content-Type', 'application/json')
      .set('x-webhook-signature', replaySig)
      .set('x-webhook-timestamp', freshTs)
      .send(replayPayload);

    const hmacEvents = await webhookEventModel
      .find({ providerId: hmacProv._id })
      .sort({ createdAt: 1 })
      .lean();
    expect(hmacEvents.map((e) => e.processingResult)).toEqual([
      'signature_invalid',
      'replay_rejected',
      'ignored_no_match',
      'replay_duplicate',
    ]);
  });

  it('prevents spoofed X-Forwarded-For bypass and deduplicates concurrent requests with unique index', async () => {
    const secret = '1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff';
    const prov = await providerModel.create({
      name: 'ConcurrentProvider',
      code: 'CONC_PROV',
      slug: 'conc-prov',
      baseUrl: 'https://api.conc.local',
      integrationType: 'api',
      adapterType: 'top1store',
      adapterKey: 'client-api-v1',
      webhookEnabled: true,
      webhookSecret: encryptApiToken(secret, ENC_KEY),
    });

    await providerModel.create({
      name: 'StrictIpProvider',
      code: 'STRICT_IP',
      slug: 'strict-ip',
      baseUrl: 'https://api.strictip.local',
      integrationType: 'api',
      adapterType: 'top1store',
      adapterKey: 'client-api-v1',
      webhookEnabled: true,
      webhookSecret: encryptApiToken(secret, ENC_KEY),
      ipAllowList: ['203.0.113.10'],
      signatureConfig: { mode: 'url_secret_and_ip' },
    });

    // 1. Spoofed X-Forwarded-For with allowlisted IP must NOT bypass IP allowlist when TRUST_PROXY=false
    const spoofedRes = await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/strict-ip/${secret}`)
      .set('X-Forwarded-For', '203.0.113.10')
      .send({ order_id: 'ID_SPOOF_1' });
    expect(spoofedRes.status).toBe(404);

    // 2. Verify unique partial index exists on webhook_events (providerId, eventId)
    await webhookEventModel.syncIndexes();
    const indexes = await webhookEventModel.collection.indexes();
    const uniqueEventIdx = indexes.find(
      (idx) =>
        idx.unique === true &&
        idx.key &&
        idx.key.providerId === 1 &&
        idx.key.eventId === 1,
    );
    expect(uniqueEventIdx).toBeTruthy();

    // 3. Concurrent duplicate requests with same event_id -> checkOrderStatus called ONLY ONCE
    const cust = await customerModel.create({
      customerCode: 'C-CONC',
      displayName: 'Conc Cust',
      firstName: 'C',
      lastName: 'C',
      email: 'conc@example.com',
      username: 'conc_cust',
      passwordHash: 'hash',
      status: 'active',
    });

    await orderModel.create({
      orderNumber: 'ORD-CONC-1',
      customerId: cust._id,
      customerSnapshot: {
        customerCode: cust.customerCode,
        displayName: cust.displayName,
        email: cust.email,
        phone: '',
        tier: '',
      },
      productId: 'p1',
      productName: 'UC',
      finalPrice: 50,
      originalPrice: 50,
      status: 'processing',
      fulfillmentMethod: 'automatic',
      providerId: prov._id,
      providerOrderId: 'ID_CONC_1',
    });

    const fetchMock = jest.fn(async () =>
      new Response(
        JSON.stringify({
          status: 'OK',
          data: [{ order_id: 'ID_CONC_1', status: 'accept', replay_api: 'CONC-OK' }],
        }),
        { status: 200 },
      ),
    );
    global.fetch = fetchMock as unknown as typeof fetch;

    const concPayload = JSON.stringify({
      event_id: 'evt-concurrent-1',
      order_id: 'ID_CONC_1',
      status: 'accept',
    });
    const concSig = createHmac('sha256', secret).update(concPayload).digest('hex');

    const [resA, resB] = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/v1/webhooks/providers/conc-prov/${secret}`)
        .set('Content-Type', 'application/json')
        .set('x-webhook-signature', concSig)
        .send(concPayload),
      request(app.getHttpServer())
        .post(`/api/v1/webhooks/providers/conc-prov/${secret}`)
        .set('Content-Type', 'application/json')
        .set('x-webhook-signature', concSig)
        .send(concPayload),
    ]);

    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const concEvents = await webhookEventModel
      .find({ providerId: prov._id })
      .sort({ createdAt: 1 })
      .lean();
    expect(concEvents.map((e) => e.processingResult).sort()).toEqual([
      'replay_duplicate',
      'synced_orders',
    ]);
  });

  it('binds timestamp to HMAC when signedPayloadFormat is timestamp_dot_raw_body and rejects forged timestamp header', async () => {
    const secret = '9999888877776666555544443333222211110000ffffeeeeddddccccbbbbaaaa';
    const prov = await providerModel.create({
      name: 'TimestampSignedProvider',
      code: 'TS_SIGNED',
      slug: 'ts-signed',
      baseUrl: 'https://api.tssigned.local',
      integrationType: 'api',
      adapterType: 'top1store',
      adapterKey: 'client-api-v1',
      webhookEnabled: true,
      webhookSecret: encryptApiToken(secret, ENC_KEY),
      signatureConfig: {
        mode: 'hmac',
        signedPayloadFormat: 'timestamp_dot_raw_body',
      },
    });

    const payload = JSON.stringify({
      event_id: 'evt-ts-1',
      order_id: 'ID_TS_1',
      status: 'accept',
    });
    const oldTs = String(Math.floor((Date.now() - 15 * 60 * 1000) / 1000));
    const freshTs = String(Math.floor(Date.now() / 1000));

    const sigForOldTs = createHmac('sha256', secret)
      .update(`${oldTs}.${payload}`)
      .digest('hex');
    const sigForFreshTs = createHmac('sha256', secret)
      .update(`${freshTs}.${payload}`)
      .digest('hex');

    // 1. Missing timestamp header in timestamp_dot_raw_body mode -> signature_invalid
    await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/ts-signed/${secret}`)
      .set('Content-Type', 'application/json')
      .set('x-webhook-signature', sigForFreshTs)
      .send(payload);

    // 2. Forged fresh timestamp paired with old signature -> signature_invalid (cannot swap timestamp!)
    await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/ts-signed/${secret}`)
      .set('Content-Type', 'application/json')
      .set('x-webhook-signature', sigForOldTs)
      .set('x-webhook-timestamp', freshTs)
      .send(payload);

    // 3. Stale timestamp with valid signature for that old timestamp -> replay_rejected
    await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/ts-signed/${secret}`)
      .set('Content-Type', 'application/json')
      .set('x-webhook-signature', sigForOldTs)
      .set('x-webhook-timestamp', oldTs)
      .send(payload);

    // 4. Fresh timestamp with valid HMAC("${freshTs}.${payload}") -> accepted (ignored_no_match)
    await request(app.getHttpServer())
      .post(`/api/v1/webhooks/providers/ts-signed/${secret}`)
      .set('Content-Type', 'application/json')
      .set('x-webhook-signature', sigForFreshTs)
      .set('x-webhook-timestamp', freshTs)
      .send(payload);

    const events = await webhookEventModel
      .find({ providerId: prov._id })
      .sort({ createdAt: 1 })
      .lean();
    expect(events.map((e) => e.processingResult)).toEqual([
      'signature_invalid',
      'signature_invalid',
      'replay_rejected',
      'ignored_no_match',
    ]);
  });
});
