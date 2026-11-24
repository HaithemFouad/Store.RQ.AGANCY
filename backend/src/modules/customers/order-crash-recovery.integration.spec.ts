import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { existsSync } from 'fs';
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
} from '../providers/schemas/store-product.schema';
import { CustomerOrdersController } from './customer-orders.controller';
import { OrderEventsService } from './order-events.service';
import { OrderFulfillmentService } from './order-fulfillment.service';
import { OrderSyncScheduler } from './order-sync.scheduler';
import {
  CustomerNotification,
  CustomerNotificationSchema,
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
  type WalletTransactionDocument,
} from './schemas/wallet-transaction.schema';

describe('Order Crash Recovery (Real MongoDB)', () => {
  let mongod: MongoMemoryServer;
  let syncScheduler: OrderSyncScheduler;
  let jwtService: JwtService;
  let orderModel: Model<CustomerOrderDocument>;
  let customerModel: Model<CustomerDocument>;
  let walletModel: Model<CustomerWalletDocument>;
  let txModel: Model<WalletTransactionDocument>;
  let providerModel: Model<ServiceProviderDocument>;
  let app: import('@nestjs/common').INestApplication;

  const JWT_SECRET = 'crash-recovery-jwt-secret-at-least-32-chars!';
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
              .mockResolvedValue({ apiToken: 'tok-recovery' }),
          },
        },
        OrderEventsService,
        OrderFulfillmentService,
        OrderSyncScheduler,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    await app.init();

    syncScheduler = moduleRef.get(OrderSyncScheduler);
    jwtService = moduleRef.get(JwtService);
    orderModel = moduleRef.get(getModelToken(CustomerOrder.name));
    customerModel = moduleRef.get(getModelToken(Customer.name));
    walletModel = moduleRef.get(getModelToken(CustomerWallet.name));
    txModel = moduleRef.get(getModelToken(WalletTransaction.name));
    providerModel = moduleRef.get(getModelToken(ServiceProvider.name));
  }, 60_000);

  afterAll(async () => {
    await app?.close();
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    process.env.ORDER_RECOVERY_AFTER_SECONDS = '120';
    global.fetch = originalFetch;
    await Promise.all([
      orderModel.deleteMany({}),
      customerModel.deleteMany({}),
      walletModel.deleteMany({}),
      txModel.deleteMany({}),
      providerModel.deleteMany({}),
    ]);
  });

  async function seedStuckScenario(options: {
    debited: boolean;
    orderNumber: string;
    uuid: string;
  }) {
    const suffix = new Types.ObjectId().toString().slice(-6);
    const customer = await customerModel.create({
      customerCode: `CR-${suffix}`,
      displayName: `Crash User ${suffix}`,
      firstName: 'Crash',
      lastName: 'User',
      email: `crash-${suffix}@example.com`,
      username: `crash_${suffix}`,
      passwordHash: 'hash',
      status: 'active',
      tokenVersion: 0,
    });
    const initialBalance = options.debited ? 150 : 200;
    const wallet = await walletModel.create({
      customerId: customer._id,
      balance: initialBalance,
    });
    const provider = await providerModel.create({
      name: 'Top1Store',
      code: `TOP1_${suffix}`,
      slug: `top1-${suffix}`,
      baseUrl: 'https://api.top1store.com',
      integrationType: 'api',
      adapterType: 'top1store',
      adapterKey: 'client-api-v1',
      status: 'active',
    });

    if (options.debited) {
      await txModel.create({
        customerId: customer._id,
        walletId: wallet._id,
        direction: 'debit',
        type: 'purchase',
        amount: 50,
        balanceBefore: 200,
        balanceAfter: 150,
        referenceId: options.orderNumber,
        idempotencyKey: `order_${options.orderNumber}`,
        description: `Purchase ${options.orderNumber}`,
        performedBy: 'customer',
      });
    }

    const oldDate = new Date(Date.now() - 5 * 60 * 1000);
    const order = await orderModel.create({
      orderNumber: options.orderNumber,
      customerId: customer._id,
      customerSnapshot: {
        customerCode: customer.customerCode,
        displayName: customer.displayName,
        email: customer.email,
        phone: '',
        tier: '',
      },
      productId: 'p1',
      productName: 'UC 60',
      finalPrice: 50,
      originalPrice: 50,
      paymentStatus: 'unpaid',
      status: 'pending_review',
      fulfillmentMethod: 'automatic',
      providerId: provider._id,
      providerSlug: provider.slug,
      providerProductId: 'EXT-60',
      providerOrderUuid: options.uuid,
      createdAt: oldDate,
      updatedAt: oldDate,
    });

    const token = jwtService.sign({
      sub: customer._id.toString(),
      type: 'customer',
      tokenVersion: 0,
    });

    return { customer, wallet, provider, order, token };
  }

  it('crash after save, before debit -> orphan is cancelled, wallet untouched, hidden from customer APIs', async () => {
    const { customer, order, token } = await seedStuckScenario({
      debited: false,
      orderNumber: 'ORD-ORPHAN-1',
      uuid: '11111111-1111-4111-8111-111111111111',
    });

    // While unpaid pending_review -> hidden from customer list and 404 on detail/stream
    const listBefore = await request(app.getHttpServer())
      .get('/api/v1/orders/my')
      .set('Cookie', [`rq_customer_access=${token}`]);
    expect(listBefore.status).toBe(200);
    expect(listBefore.body.orders).toHaveLength(0);

    await syncScheduler.recoverStuckPendingOrders();

    const updated = await orderModel.findById(order._id).lean();
    expect(updated?.status).toBe('cancelled');
    expect(updated?.lastProviderError).toBe('orphan_unpaid_cancelled');

    const wallet = await walletModel.findOne({ customerId: customer._id }).lean();
    expect(wallet?.balance).toBe(200);

    // Cancelled orphan returns 404 on detail & stream and stays hidden from list
    const detailAfter = await request(app.getHttpServer())
      .get(`/api/v1/orders/${order._id.toString()}`)
      .set('Cookie', [`rq_customer_access=${token}`]);
    expect(detailAfter.status).toBe(404);

    const streamAfter = await request(app.getHttpServer())
      .get(`/api/v1/orders/${order._id.toString()}/stream`)
      .set('Cookie', [`rq_customer_access=${token}`]);
    expect(streamAfter.status).toBe(404);
  });

  it('crash after debit, before provider call -> order resumes with the same uuid, provider called once, wallet debited once', async () => {
    const uuid = '22222222-2222-4222-8222-222222222222';
    const { customer, order } = await seedStuckScenario({
      debited: true,
      orderNumber: 'ORD-REC-RES-1',
      uuid,
    });

    let createCalls = 0;
    const createUuids: string[] = [];
    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/client/api/check')) {
        expect(url).toContain('uuid=1');
        return new Response(JSON.stringify({ status: 'OK', data: [] }), { status: 200 });
      }
      if (url.includes('/client/api/newOrder/')) {
        createCalls += 1;
        createUuids.push(new URL(url).searchParams.get('order_uuid') || '');
        return new Response(
          JSON.stringify({
            status: 'OK',
            data: { order_id: 'ID_RES_1', status: 'wait' },
          }),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    await syncScheduler.recoverStuckPendingOrders();

    expect(createCalls).toBe(1);
    expect(createUuids).toEqual([uuid]);

    const updated = await orderModel.findById(order._id).lean();
    expect(updated?.status).toBe('processing');
    expect(updated?.paymentStatus).toBe('paid');
    expect(updated?.providerOrderId).toBe('ID_RES_1');

    const wallet = await walletModel.findOne({ customerId: customer._id }).lean();
    expect(wallet?.balance).toBe(150);
  });

  it('crash after debit, provider already has the order -> adopted via uuid check, no second createOrder call', async () => {
    const uuid = '33333333-3333-4333-8333-333333333333';
    const { order } = await seedStuckScenario({
      debited: true,
      orderNumber: 'ORD-REC-ADOPT-1',
      uuid,
    });

    let createCalls = 0;
    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/client/api/check')) {
        expect(url).toContain('uuid=1');
        return new Response(
          JSON.stringify({
            status: 'OK',
            data: [
              {
                order_id: 'ID_ADOPTED_1',
                order_uuid: uuid,
                status: 'accept',
                replay_api: 'PIN-ADOPTED',
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes('/client/api/newOrder/')) {
        createCalls += 1;
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    await syncScheduler.recoverStuckPendingOrders();

    expect(createCalls).toBe(0);
    const updated = await orderModel.findById(order._id).lean();
    expect(updated?.status).toBe('completed');
    expect(updated?.providerOrderId).toBe('ID_ADOPTED_1');
    expect(updated?.replayApi).toBe('PIN-ADOPTED');
  });

  it('crash after debit, provider refuses definitively -> exactly one refund', async () => {
    const uuid = '44444444-4444-4444-8444-444444444444';
    const { customer, order } = await seedStuckScenario({
      debited: true,
      orderNumber: 'ORD-REC-REF-1',
      uuid,
    });

    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/client/api/check')) {
        return new Response(JSON.stringify({ status: 'OK', data: [] }), { status: 200 });
      }
      if (url.includes('/client/api/newOrder/')) {
        return new Response(
          JSON.stringify({ status: 'error', code: 110, message: 'Unavailable' }),
          { status: 400 },
        );
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    await syncScheduler.recoverStuckPendingOrders();

    const updated = await orderModel.findById(order._id).lean();
    expect(updated?.status).toBe('failed');
    expect(updated?.paymentStatus).toBe('refunded');

    const wallet = await walletModel.findOne({ customerId: customer._id }).lean();
    expect(wallet?.balance).toBe(200);

    const refunds = await txModel
      .find({ referenceId: 'ORD-REC-REF-1', type: 'refund' })
      .lean();
    expect(refunds).toHaveLength(1);
  });

  it('recovery job runs twice concurrently -> still one provider call, one debit, at most one refund', async () => {
    const uuid = '55555555-5555-4555-8555-555555555555';
    const { customer, order } = await seedStuckScenario({
      debited: true,
      orderNumber: 'ORD-REC-CONC-1',
      uuid,
    });

    let createCalls = 0;
    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/client/api/check')) {
        await new Promise((r) => setTimeout(r, 25));
        return new Response(JSON.stringify({ status: 'OK', data: [] }), { status: 200 });
      }
      if (url.includes('/client/api/newOrder/')) {
        createCalls += 1;
        return new Response(
          JSON.stringify({ status: 'error', code: 110, message: 'Unavailable' }),
          { status: 400 },
        );
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    await Promise.all([
      syncScheduler.recoverStuckPendingOrders(),
      syncScheduler.recoverStuckPendingOrders(),
    ]);

    expect(createCalls).toBe(1);
    const updated = await orderModel.findById(order._id).lean();
    expect(updated?.status).toBe('failed');
    expect(updated?.paymentStatus).toBe('refunded');

    const wallet = await walletModel.findOne({ customerId: customer._id }).lean();
    expect(wallet?.balance).toBe(200);

    const refunds = await txModel
      .find({ referenceId: 'ORD-REC-CONC-1', type: 'refund' })
      .lean();
    expect(refunds).toHaveLength(1);
  });
});
