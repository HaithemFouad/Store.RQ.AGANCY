import { ConfigModule } from '@nestjs/config';
import { EventEmitter2, EventEmitterModule } from '@nestjs/event-emitter';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { existsSync } from 'fs';
import http from 'http';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose, { Model, Types } from 'mongoose';
import request from 'supertest';
import { BrandOneCardAdapter } from '../providers/adapters/brand-one-card.adapter';
import { ClientApiV1Adapter } from '../providers/adapters/client-api-v1.adapter';
import {
  CustomRestAdapter,
  SmmV2Adapter,
  Top1StoreAdapter,
} from '../providers/adapters/generic-rest.adapter';
import { ManualProviderAdapter } from '../providers/adapters/manual.adapter';
import { ProviderAdapterRegistry } from '../providers/adapters/provider-adapter.registry';
import { CredentialsService } from '../providers/credentials.service';
import {
  ProductProviderMapping,
  ProductProviderMappingSchema,
} from '../providers/schemas/product-provider-mapping.schema';
import {
  ServiceProvider,
  ServiceProviderSchema,
  type ServiceProviderDocument,
} from '../providers/schemas/service-provider.schema';
import {
  StoreProduct,
  StoreProductSchema,
  type StoreProductDocument,
} from '../providers/schemas/store-product.schema';
import { CustomerOrdersController } from './customer-orders.controller';
import { OrderEventsService } from './order-events.service';
import { OrderFulfillmentService } from './order-fulfillment.service';
import {
  CustomerNotification,
  CustomerNotificationSchema,
  type CustomerNotificationDocument,
} from './schemas/customer-notification.schema';
import {
  CustomerOrder,
  CustomerOrderSchema,
  type CustomerOrderDocument,
} from './schemas/customer-order.schema';
import {
  CustomerWallet,
  CustomerWalletSchema,
  type CustomerWalletDocument,
} from './schemas/customer-wallet.schema';
import {
  Customer,
  CustomerSchema,
  type CustomerDocument,
} from './schemas/customer.schema';
import {
  WalletTransaction,
  WalletTransactionSchema,
} from './schemas/wallet-transaction.schema';

describe('Phase 4: Order Events, Notifications & SSE Stream (Real MongoDB)', () => {
  let mongod: MongoMemoryServer;
  let fulfillmentService: OrderFulfillmentService;
  let orderEventsService: OrderEventsService;
  let eventEmitter: EventEmitter2;
  let jwtService: JwtService;
  let orderModel: Model<CustomerOrderDocument>;
  let customerModel: Model<CustomerDocument>;
  let walletModel: Model<CustomerWalletDocument>;
  let providerModel: Model<ServiceProviderDocument>;
  let storeProductModel: Model<StoreProductDocument>;
  let notificationModel: Model<CustomerNotificationDocument>;
  let app: import('@nestjs/common').INestApplication;

  const JWT_SECRET = 'phase4-test-jwt-secret-at-least-32-chars!!';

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
              jwt: { accessSecret: JWT_SECRET, accessExpiresIn: '15m' },
            }),
          ],
        }),
        EventEmitterModule.forRoot(),
        JwtModule.register({ secret: JWT_SECRET }),
        MongooseModule.forRoot(mongod.getUri()),
        MongooseModule.forFeature([
          { name: CustomerOrder.name, schema: CustomerOrderSchema },
          { name: Customer.name, schema: CustomerSchema },
          { name: CustomerWallet.name, schema: CustomerWalletSchema },
          { name: WalletTransaction.name, schema: WalletTransactionSchema },
          { name: CustomerNotification.name, schema: CustomerNotificationSchema },
          { name: ServiceProvider.name, schema: ServiceProviderSchema },
          { name: StoreProduct.name, schema: StoreProductSchema },
          { name: ProductProviderMapping.name, schema: ProductProviderMappingSchema },
        ]),
      ],
      controllers: [CustomerOrdersController],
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
              .mockResolvedValue({ apiToken: 'tok' }),
          },
        },
        OrderEventsService,
        OrderFulfillmentService,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    await app.listen(0);

    fulfillmentService = moduleRef.get(OrderFulfillmentService);
    orderEventsService = moduleRef.get(OrderEventsService);
    eventEmitter = moduleRef.get(EventEmitter2);
    jwtService = moduleRef.get(JwtService);
    orderModel = moduleRef.get(getModelToken(CustomerOrder.name));
    customerModel = moduleRef.get(getModelToken(Customer.name));
    walletModel = moduleRef.get(getModelToken(CustomerWallet.name));
    providerModel = moduleRef.get(getModelToken(ServiceProvider.name));
    storeProductModel = moduleRef.get(getModelToken(StoreProduct.name));
    notificationModel = moduleRef.get(getModelToken(CustomerNotification.name));
  }, 60_000);

  afterAll(async () => {
    await app?.close();
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    delete process.env.SSE_MAX_CONNECTIONS_PER_USER;
    await Promise.all([
      orderModel.deleteMany({}),
      customerModel.deleteMany({}),
      walletModel.deleteMany({}),
      providerModel.deleteMany({}),
      storeProductModel.deleteMany({}),
      notificationModel.deleteMany({}),
    ]);
  });

  async function makeCustomer(suffix: string, balance = 200) {
    const cust = await customerModel.create({
      customerCode: `C-${suffix}`,
      displayName: `User ${suffix}`,
      firstName: 'User',
      lastName: suffix,
      email: `u-${suffix}@example.com`,
      username: `u_${suffix}`,
      passwordHash: 'hash',
      status: 'active',
      tokenVersion: 0,
    });
    await walletModel.create({ customerId: cust._id, balance });
    const token = jwtService.sign({
      sub: cust._id.toString(),
      type: 'customer',
      tokenVersion: 0,
    });
    return { cust, token };
  }

  it('emits order.status.changed once per real change, never on no-op, and failing notification does not break refund', async () => {
    const { cust } = await makeCustomer('evt1', 100);
    const order = await orderModel.create({
      orderNumber: 'ORD-EVT-1',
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
    });

    const emitted: string[] = [];
    const listener = (ev: { newStatus: string }) => emitted.push(ev.newStatus);
    eventEmitter.on('order.status.changed', listener);

    // Simulate notification DB failure
    const spy = jest
      .spyOn(notificationModel, 'create')
      .mockRejectedValueOnce(new Error('Notification DB down'));

    // No-op wait -> wait must NOT emit
    await fulfillmentService.applyProviderStatus(order, {
      providerOrderId: 'ID_1',
      status: 'pending',
      raw: {},
    });
    expect(emitted).toHaveLength(0);

    // Real change processing -> failed (with refund)
    await fulfillmentService.applyProviderStatus(order, {
      providerOrderId: 'ID_1',
      status: 'rejected',
      raw: { status: 'reject' },
    });
    // Repeat on final state -> no-op
    await fulfillmentService.applyProviderStatus(order._id.toString(), {
      providerOrderId: 'ID_1',
      status: 'rejected',
      raw: { status: 'reject' },
    });

    expect(emitted).toEqual(['failed']);
    const wallet = await walletModel.findOne({ customerId: cust._id }).lean();
    expect(wallet?.balance).toBe(150);

    spy.mockRestore();
    eventEmitter.off('order.status.changed', listener);
  });

  it('enforces SSE ownership (404 for another user), sends snapshot on connect, and enforces per-user connection limit', async () => {
    process.env.SSE_MAX_CONNECTIONS_PER_USER = '1';
    const { cust: custA, token: tokenA } = await makeCustomer('sseA');
    const { token: tokenB } = await makeCustomer('sseB');

    const orderA = await orderModel.create({
      orderNumber: 'ORD-SSE-1',
      customerId: custA._id,
      customerSnapshot: {
        customerCode: custA.customerCode,
        displayName: custA.displayName,
        email: custA.email,
        phone: '',
        tier: '',
      },
      productId: 'p1',
      productName: 'UC',
      finalPrice: 50,
      originalPrice: 50,
      status: 'completed',
      replayApi: 'SECRET-PIN-999',
      fulfillmentMethod: 'automatic',
    });

    // User B cannot open User A's stream
    const resB = await request(app.getHttpServer())
      .get(`/api/v1/orders/${orderA._id.toString()}/stream`)
      .set('Cookie', [`rq_customer_access=${tokenB}`]);
    expect(resB.status).toBe(404);

    // User A opens stream and receives snapshot with replayApi
    const server = app.getHttpServer() as http.Server;
    const addr = server.address();
    const port =
      typeof addr === 'object' && addr ? addr.port : 0;

    let openReq: http.ClientRequest | null = null;
    try {
      const firstChunk = await new Promise<{
        chunk: string;
        secondStatus: number;
      }>((resolve, reject) => {
        openReq = http.get(
          `http://127.0.0.1:${port}/api/v1/orders/${orderA._id.toString()}/stream`,
          { headers: { Cookie: `rq_customer_access=${tokenA}` } },
          (res1) => {
            res1.once('data', async (buf) => {
              const text = buf.toString('utf8');
              // Second concurrent connection from User A exceeds limit=1 -> 429
              const res2 = await request(app.getHttpServer())
                .get(`/api/v1/orders/${orderA._id.toString()}/stream`)
                .set('Cookie', [`rq_customer_access=${tokenA}`]);
              resolve({ chunk: text, secondStatus: res2.status });
            });
          },
        );
        openReq.on('error', reject);
      });

      expect(firstChunk.chunk).toContain('event: snapshot');
      expect(firstChunk.chunk).toContain('SECRET-PIN-999');
      expect(firstChunk.secondStatus).toBe(429);
    } finally {
      (openReq as http.ClientRequest | null)?.destroy();
      orderEventsService.closeAllForUser(custA._id.toString(), 'test_done');
    }
  });

  it('closes active SSE streams immediately when customer sessions are revoked', async () => {
    const { cust, token } = await makeCustomer('revSSE');
    const order = await orderModel.create({
      orderNumber: 'ORD-REV-1',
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
    });

    const server = app.getHttpServer() as http.Server;
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;

    const received = await new Promise<string>((resolve, reject) => {
      let acc = '';
      const req1 = http.get(
        `http://127.0.0.1:${port}/api/v1/orders/${order._id.toString()}/stream`,
        { headers: { Cookie: `rq_customer_access=${token}` } },
        (res1) => {
          res1.on('data', (buf) => {
            acc += buf.toString('utf8');
            if (acc.includes('event: snapshot') && !acc.includes('auth_revoked')) {
              orderEventsService.closeAllForUser(cust._id.toString(), 'locked');
            }
          });
          res1.on('end', () => resolve(acc));
        },
      );
      req1.on('error', reject);
    });

    expect(received).toContain('event: auth_revoked');
  });

  it('cleans up unpaid pending_review order when wallet debit fails (crash-safe creation)', async () => {
    const { cust } = await makeCustomer('lowbal', 10); // balance 10 < sellPrice 50
    const prov = await providerModel.create({
      name: 'Top1Store',
      code: 'TOP1_LB',
      slug: 'top1-lb',
      baseUrl: 'https://api.top1store.com',
      integrationType: 'api',
      adapterType: 'top1store',
      adapterKey: 'client-api-v1',
      status: 'active',
    });
    const prod = await storeProductModel.create({
      name: 'UC 60',
      providerId: prov._id,
      externalProductId: 'EXT-60',
      costPrice: 5,
      profitMarginPct: 20,
      sellPrice: 50,
      fulfillment: 'api',
      isActive: true,
    });

    const originalFetch = global.fetch;
    global.fetch = jest.fn(async () =>
      new Response(JSON.stringify({ balance: '500' }), { status: 200 }),
    ) as typeof fetch;

    await expect(
      fulfillmentService.createProviderOrder({
        customerId: cust._id.toString(),
        storeProductId: prod._id.toString(),
        quantity: 1,
      }),
    ).rejects.toThrow();

    global.fetch = originalFetch;
    const leftover = await orderModel.countDocuments({ customerId: cust._id });
    expect(leftover).toBe(0);
  });
});
