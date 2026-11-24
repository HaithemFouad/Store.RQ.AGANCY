import { ConfigModule } from '@nestjs/config';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { existsSync } from 'fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose, { Model, Types } from 'mongoose';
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
  type ProductProviderMappingDocument,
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
import { OrderFulfillmentService } from './order-fulfillment.service';
import { OrderSyncScheduler } from './order-sync.scheduler';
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

describe('OrderFulfillmentService & OrderSyncScheduler (Real MongoDB)', () => {
  let mongod: MongoMemoryServer;
  let fulfillmentService: OrderFulfillmentService;
  let syncScheduler: OrderSyncScheduler;
  let orderModel: Model<CustomerOrderDocument>;
  let customerModel: Model<CustomerDocument>;
  let walletModel: Model<CustomerWalletDocument>;
  let txModel: Model<WalletTransactionDocument>;
  let providerModel: Model<ServiceProviderDocument>;
  let storeProductModel: Model<StoreProductDocument>;
  let mappingModel: Model<ProductProviderMappingDocument>;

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
        ConfigModule.forRoot({ isGlobal: true }),
        MongooseModule.forRoot(mongod.getUri()),
        MongooseModule.forFeature([
          { name: CustomerOrder.name, schema: CustomerOrderSchema },
          { name: Customer.name, schema: CustomerSchema },
          { name: CustomerWallet.name, schema: CustomerWalletSchema },
          { name: WalletTransaction.name, schema: WalletTransactionSchema },
          { name: ServiceProvider.name, schema: ServiceProviderSchema },
          { name: StoreProduct.name, schema: StoreProductSchema },
          { name: ProductProviderMapping.name, schema: ProductProviderMappingSchema },
        ]),
      ],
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
              .mockResolvedValue({ apiToken: 'mock-provider-token' }),
          },
        },
        OrderFulfillmentService,
        OrderSyncScheduler,
      ],
    }).compile();

    fulfillmentService = moduleRef.get(OrderFulfillmentService);
    syncScheduler = moduleRef.get(OrderSyncScheduler);
    orderModel = moduleRef.get(getModelToken(CustomerOrder.name));
    customerModel = moduleRef.get(getModelToken(Customer.name));
    walletModel = moduleRef.get(getModelToken(CustomerWallet.name));
    txModel = moduleRef.get(getModelToken(WalletTransaction.name));
    providerModel = moduleRef.get(getModelToken(ServiceProvider.name));
    storeProductModel = moduleRef.get(getModelToken(StoreProduct.name));
    mappingModel = moduleRef.get(getModelToken(ProductProviderMapping.name));
  }, 60_000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    delete process.env.ENABLE_PROVIDER_FAILOVER;
    global.fetch = originalFetch;
    await Promise.all([
      orderModel.deleteMany({}),
      customerModel.deleteMany({}),
      walletModel.deleteMany({}),
      txModel.deleteMany({}),
      providerModel.deleteMany({}),
      storeProductModel.deleteMany({}),
      mappingModel.deleteMany({}),
    ]);
  });

  async function seedBasics(balance = 500) {
    const suffix = new Types.ObjectId().toString().slice(-6);
    const customer = await customerModel.create({
      customerCode: `C-${suffix}`,
      displayName: `Customer ${suffix}`,
      firstName: 'Test',
      lastName: 'User',
      email: `cust-${suffix}@example.com`,
      username: `cust${suffix}`,
      passwordHash: 'hash',
      status: 'active',
    });
    const wallet = await walletModel.create({
      customerId: customer._id,
      balance,
    });
    const primary = await providerModel.create({
      name: 'Top1Store',
      code: `TOP1_${suffix}`,
      slug: `top1-${suffix}`,
      baseUrl: 'https://api.top1store.com',
      integrationType: 'api',
      adapterType: 'top1store',
      adapterKey: 'client-api-v1',
      status: 'active',
      rateLimitPerMinute: 60,
    });
    const product = await storeProductModel.create({
      name: 'UC 60',
      providerId: primary._id,
      externalProductId: 'EXT-60',
      costPrice: 10,
      profitMarginPct: 20,
      sellPrice: 50,
      fulfillment: 'api',
      isActive: true,
    });
    return { customer, wallet, primary, product };
  }

  it('prevents duplicate claims under concurrent claimDueOrders calls', async () => {
    const { customer, primary } = await seedBasics();
    await orderModel.create({
      orderNumber: 'ORD-CONC-1',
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
      status: 'processing',
      fulfillmentMethod: 'automatic',
      providerId: primary._id,
      providerOrderId: 'ID_CONC_1',
      nextSyncAt: new Date(Date.now() - 5000),
    });

    const [claimA, claimB] = await Promise.all([
      syncScheduler.claimDueOrders(10),
      syncScheduler.claimDueOrders(10),
    ]);
    expect(claimA.length + claimB.length).toBe(1);
  });

  it('marks provider_unknown on timeout without refunding, then resolves via uuid=1 and retries with SAME uuid if absent', async () => {
    const { customer, primary, product } = await seedBasics(200);
    const seenUuids: string[] = [];

    let callIndex = 0;
    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/client/api/profile')) {
        return new Response(JSON.stringify({ balance: '500', email: 'a@b.c' }), { status: 200 });
      }
      if (url.includes('/client/api/newOrder/')) {
        const parsed = new URL(url);
        seenUuids.push(parsed.searchParams.get('order_uuid') || '');
        callIndex += 1;
        if (callIndex === 1) {
          const abortErr = new Error('Timeout');
          abortErr.name = 'AbortError';
          throw abortErr;
        }
        return new Response(
          JSON.stringify({
            status: 'OK',
            data: { order_id: 'ID_RECOVERED', status: 'wait' },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/client/api/check')) {
        expect(url).toContain('uuid=1');
        // Provider says no order exists yet -> should trigger retry with SAME uuid
        return new Response(JSON.stringify({ status: 'OK', data: [] }), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    const { order } = await fulfillmentService.createProviderOrder({
      customerId: customer._id.toString(),
      storeProductId: product._id.toString(),
      quantity: 1,
      params: { playerId: '123456' },
    });

    expect(order.status).toBe('provider_unknown');
    expect(order.providerOrderUuid).toBeTruthy();

    // Wallet was debited once (200 - 50 = 150) and NOT refunded
    const walletAfterTimeout = await walletModel.findOne({ customerId: customer._id }).lean();
    expect(walletAfterTimeout?.balance).toBe(150);

    // Resolve via sync -> check?uuid=1 returns [], retries newOrder with SAME uuid
    await fulfillmentService.resolveUnknownOrder(order);
    const resolved = await orderModel.findById(order._id).lean();
    expect(resolved?.status).toBe('processing');
    expect(resolved?.providerOrderId).toBe('ID_RECOVERED');
    expect(seenUuids).toHaveLength(2);
    expect(seenUuids[0]).toBe(seenUuids[1]);
  });

  it('refunds rejected order exactly once even if applyProviderStatus is invoked twice', async () => {
    const { customer, primary } = await seedBasics(100);
    const order = await orderModel.create({
      orderNumber: 'ORD-REF-1',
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
      status: 'processing',
      fulfillmentMethod: 'automatic',
      providerId: primary._id,
      providerOrderId: 'ID_REJ_1',
    });

    await fulfillmentService.applyProviderStatus(order, {
      providerOrderId: 'ID_REJ_1',
      status: 'rejected',
      message: 'Out of stock',
      raw: { status: 'reject' },
    });
    // Second call must be a no-op (final state + unique idempotencyKey)
    await fulfillmentService.applyProviderStatus(order._id.toString(), {
      providerOrderId: 'ID_REJ_1',
      status: 'rejected',
      message: 'Out of stock',
      raw: { status: 'reject' },
    });

    const walletAfter = await walletModel.findOne({ customerId: customer._id }).lean();
    expect(walletAfter?.balance).toBe(150);
    const refundTxs = await txModel.find({ referenceId: 'ORD-REF-1', type: 'refund' }).lean();
    expect(refundTxs).toHaveLength(1);
    const finalOrder = await orderModel.findById(order._id).lean();
    expect(finalOrder?.status).toBe('failed');
    expect(finalOrder?.paymentStatus).toBe('refunded');
  });

  it('syncs two providers independently: skips provider in backoff while syncing healthy provider', async () => {
    const { customer, primary } = await seedBasics(300);
    const secondary = await providerModel.create({
      name: 'Gunes-Tek',
      code: 'GUNES_1',
      slug: 'gunes-1',
      baseUrl: 'https://api.gunes-tek.com',
      integrationType: 'api',
      adapterType: 'client-api-v1',
      adapterKey: 'client-api-v1',
      status: 'active',
      backoffUntil: new Date(Date.now() + 60_000), // In maintenance backoff!
    });

    const healthyOrder = await orderModel.create({
      orderNumber: 'ORD-HEALTHY',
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
      status: 'processing',
      fulfillmentMethod: 'automatic',
      providerId: primary._id,
      providerOrderId: 'ID_H1',
      nextSyncAt: new Date(Date.now() - 5000),
    });

    const backedOffOrder = await orderModel.create({
      orderNumber: 'ORD-BACKOFF',
      customerId: customer._id,
      customerSnapshot: {
        customerCode: customer.customerCode,
        displayName: customer.displayName,
        email: customer.email,
        phone: '',
        tier: '',
      },
      productId: 'p2',
      productName: 'UC 120',
      finalPrice: 50,
      originalPrice: 50,
      status: 'processing',
      fulfillmentMethod: 'automatic',
      providerId: secondary._id,
      providerOrderId: 'ID_B1',
      nextSyncAt: new Date(Date.now() - 5000),
    });

    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      expect(url).toContain('top1store.com');
      return new Response(
        JSON.stringify({
          status: 'OK',
          data: [{ order_id: 'ID_H1', status: 'accept', replay_api: 'CODE-777' }],
        }),
        { status: 200 },
      );
    }) as typeof fetch;

    await syncScheduler.syncDueOrders();

    const hAfter = await orderModel.findById(healthyOrder._id).lean();
    const bAfter = await orderModel.findById(backedOffOrder._id).lean();
    expect(hAfter?.status).toBe('completed');
    expect(hAfter?.replayApi).toBe('CODE-777');
    expect(bAfter?.status).toBe('processing');
  });

  it('picks up legacy processing orders without nextSyncAt and ignores completed legacy orders', async () => {
    const { customer, primary } = await seedBasics();
    await orderModel.create({
      orderNumber: 'ORD-LEG-PROC',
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
      status: 'processing',
      fulfillmentMethod: 'automatic',
      providerId: primary._id,
      providerOrderId: 'ID_LEG_1',
      nextSyncAt: null,
    });
    await orderModel.create({
      orderNumber: 'ORD-LEG-DONE',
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
      status: 'completed',
      fulfillmentMethod: 'automatic',
      providerId: primary._id,
      providerOrderId: 'ID_LEG_DONE',
      nextSyncAt: null,
    });

    const claimed = await syncScheduler.claimDueOrders(10);
    expect(claimed).toHaveLength(1);
    expect(claimed[0].orderNumber).toBe('ORD-LEG-PROC');
  });

  it('fails over ONLY on definitive failure (code 110) with a NEW uuid when ENABLE_PROVIDER_FAILOVER=true, without double-charging', async () => {
    process.env.ENABLE_PROVIDER_FAILOVER = 'true';
    const { customer, primary, product } = await seedBasics(200);
    const secondary = await providerModel.create({
      name: 'Gunes-Tek',
      code: 'GUNES_FB',
      slug: 'gunes-fb',
      baseUrl: 'https://api.gunes-tek.com',
      integrationType: 'api',
      adapterType: 'client-api-v1',
      adapterKey: 'client-api-v1',
      status: 'active',
    });
    await mappingModel.create({
      productId: product._id.toString(),
      providerId: secondary._id,
      externalProductId: 'GUNES-60',
      role: 'fallback',
      isAvailableForPurchase: true,
    });

    const uuids: string[] = [];
    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/client/api/profile')) {
        return new Response(JSON.stringify({ balance: '500' }), { status: 200 });
      }
      if (url.includes('top1store.com')) {
        uuids.push(new URL(url).searchParams.get('order_uuid') || '');
        return new Response(
          JSON.stringify({ status: 'error', code: 110, message: 'Unavailable' }),
          { status: 400 },
        );
      }
      if (url.includes('gunes-tek.com')) {
        uuids.push(new URL(url).searchParams.get('order_uuid') || '');
        return new Response(
          JSON.stringify({
            status: 'OK',
            data: { order_id: 'ID_GUNES_1', status: 'accept' },
          }),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    const { order } = await fulfillmentService.createProviderOrder({
      customerId: customer._id.toString(),
      storeProductId: product._id.toString(),
      quantity: 1,
    });

    expect(order.status).toBe('completed');
    expect(order.providerOrderId).toBe('ID_GUNES_1');
    expect(uuids).toHaveLength(2);
    expect(uuids[0]).not.toBe(uuids[1]);
    expect(order.attemptChain).toHaveLength(2);

    // Wallet debited only ONCE (200 - 50 = 150)
    const walletAfter = await walletModel.findOne({ customerId: customer._id }).lean();
    expect(walletAfter?.balance).toBe(150);
  });
});
