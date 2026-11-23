import { Types } from 'mongoose';
import { ProviderCatalogSyncService } from './provider-catalog-sync.service';

describe('ProviderCatalogSyncService Regression Audit', () => {
  const providerId = new Types.ObjectId('6b03b36dfd05cbf67c097ae4');

  function createService(options: {
    providerDoc: Record<string, unknown>;
    productDocs: Array<Record<string, unknown>>;
    remoteItems?: Array<Record<string, unknown>>;
  }) {
    const providerModel = {
      findById: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(options.providerDoc),
      }),
      updateOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ acknowledged: true }),
      }),
      collection: {
        findOneAndUpdate: jest.fn().mockResolvedValue(options.providerDoc),
      },
    };

    const categoryModel = {
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([]),
        }),
      }),
    };

    const providerProductModel = {
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(options.productDocs),
        }),
        exec: jest.fn().mockResolvedValue(options.productDocs),
      }),
      create: jest.fn(),
    };

    const mappingModel = {
      find: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue([]),
      }),
    };

    const storeProductModel = {
      updateOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ acknowledged: true }),
      }),
    };

    const changeHistoryModel = {
      create: jest.fn(),
    };

    const credentialsService = {
      getDecryptedCredentialsInternal: jest.fn().mockResolvedValue({}),
    };

    const adapterRegistry = {
      getAdapter: jest.fn().mockReturnValue({
        fetchCatalog: jest.fn().mockResolvedValue(options.remoteItems ?? []),
      }),
    };

    const auditLogsService = {
      record: jest.fn().mockResolvedValue(undefined),
    };

    const connection = {
      collection: jest.fn().mockReturnValue({
        findOne: jest.fn().mockResolvedValue({ ratePerUsd: '50' }),
      }),
    };

    return new ProviderCatalogSyncService(
      providerModel as never,
      categoryModel as never,
      providerProductModel as never,
      mappingModel as never,
      storeProductModel as never,
      changeHistoryModel as never,
      credentialsService as never,
      adapterRegistry as never,
      auditLogsService as never,
      connection as never,
    );
  }

  it('Test 2 & 3: defaultSourceCurrency=USD resolves products 15 & 293 to USD, and defaultPricingMode=UNIT_PRICE does NOT overwrite detected QUANTITY_BASED_PRICE or FIXED_PACKAGE_PRICE', async () => {
    const service = createService({
      providerDoc: {
        _id: providerId,
        name: 'top1store',
        code: 'TOP1STORE',
        adapterType: 'technorex_compatible',
        defaultSourceCurrency: 'USD',
        defaultPricingMode: 'UNIT_PRICE',
      },
      productDocs: [
        {
          _id: new Types.ObjectId(),
          externalId: '15',
          name: 'karak chat',
          categoryId: 'cat_42',
          categoryName: 'KARAK CHAT',
          costPrice: 0.0000141244258,
          costPriceRaw: '0.0000141244258',
          currency: null,
          pricingType: 'UNIT_PRICE',
          quantityMode: 'range',
          allowedQuantities: [],
          pricingOverride: null,
          availability: 'available',
          params: ['ID'],
        },
        {
          _id: new Types.ObjectId(),
          externalId: '293',
          name: 'Karak B',
          categoryId: 'cat_42',
          categoryName: 'KARAK CHAT',
          costPrice: 0.0000150671497,
          costPriceRaw: '0.0000150671497',
          currency: null,
          pricingType: 'QUANTITY_BASED_PRICE',
          quantityMode: 'fixed_options',
          allowedQuantities: [55000, 110000],
          pricingOverride: null,
          availability: 'available',
          params: ['ID'],
        },
        {
          _id: new Types.ObjectId(),
          externalId: '282',
          name: 'Pubg Mobile 60 UC',
          categoryId: 'cat_99',
          categoryName: 'Pubg Mobile',
          costPrice: 0.9239177,
          costPriceRaw: '0.9239177',
          currency: null,
          pricingType: 'FIXED_PACKAGE_PRICE',
          quantityMode: 'package',
          allowedQuantities: [],
          pricingOverride: null,
          availability: 'available',
          params: ['ID'],
        },
      ],
    });

    const catalog = await service.getCachedCatalog(providerId.toString());
    const p15 = catalog.products.find((p) => p.externalId === '15')!;
    const p293 = catalog.products.find((p) => p.externalId === '293')!;
    const p282 = catalog.products.find((p) => p.externalId === '282')!;

    expect(p15.currency).toBe('USD');
    expect(p15.pricingType).toBe('UNIT_PRICE');
    expect(p15.pricingStatus).toBe('resolved');

    expect(p293.currency).toBe('USD');
    expect(p293.pricingType).toBe('QUANTITY_BASED_PRICE');
    expect(p293.pricingStatus).toBe('resolved');

    expect(p282.currency).toBe('USD');
    expect(p282.pricingType).toBe('FIXED_PACKAGE_PRICE');
    expect(p282.pricingStatus).toBe('resolved');
  });

  it('Test 5: getCachedCatalog computes minQuantityTotalRaw & minQuantityTotalEgp for Product 15 (50,000), Product 293 (55,000), and Product 282 (fixed package) without double multiplication', async () => {
    const service = createService({
      providerDoc: {
        _id: providerId,
        name: 'top1store',
        code: 'TOP1STORE',
        adapterType: 'technorex_compatible',
        defaultSourceCurrency: 'USD',
        defaultPricingMode: 'AUTO_FROM_PRODUCT',
      },
      productDocs: [
        {
          _id: new Types.ObjectId(),
          externalId: '15',
          name: 'karak chat',
          categoryId: 'cat_42',
          categoryName: 'KARAK CHAT',
          costPrice: 0.0000141244258,
          costPriceRaw: '0.0000141244258',
          currency: null,
          pricingType: 'UNIT_PRICE',
          quantityMode: 'range',
          minQuantity: 50000,
          allowedQuantities: [],
          pricingOverride: null,
          availability: 'available',
          params: ['ID'],
        },
        {
          _id: new Types.ObjectId(),
          externalId: '293',
          name: 'Karak B',
          categoryId: 'cat_42',
          categoryName: 'KARAK CHAT',
          costPrice: 0.0000150671497,
          costPriceRaw: '0.0000150671497',
          currency: null,
          pricingType: 'QUANTITY_BASED_PRICE',
          quantityMode: 'fixed_options',
          allowedQuantities: [55000, 110000],
          pricingOverride: null,
          availability: 'available',
          params: ['ID'],
        },
        {
          _id: new Types.ObjectId(),
          externalId: '282',
          name: 'Pubg Mobile 60 UC',
          categoryId: 'cat_99',
          categoryName: 'Pubg Mobile',
          costPrice: 0.9239177,
          costPriceRaw: '0.9239177',
          currency: null,
          pricingType: 'FIXED_PACKAGE_PRICE',
          quantityMode: 'package',
          minQuantity: 60,
          allowedQuantities: [],
          pricingOverride: null,
          availability: 'available',
          params: ['ID'],
        },
      ],
    });

    const catalog = await service.getCachedCatalog(providerId.toString());
    const p15 = catalog.products.find((p) => p.externalId === '15')!;
    const p293 = catalog.products.find((p) => p.externalId === '293')!;
    const p282 = catalog.products.find((p) => p.externalId === '282')!;

    expect(p15.minQuantityForCalc).toBe(50000);
    expect(p15.minQuantityTotalRaw).toBe('0.70622129');
    expect(p15.minQuantityTotalEgp).toBe('35.3111');

    expect(p293.minQuantityForCalc).toBe(55000);
    expect(p293.minQuantityTotalRaw).toBe('0.8286932335');
    expect(p293.minQuantityTotalEgp).toBe('41.4347');

    // FIXED_PACKAGE_PRICE must NOT multiply by minQuantity=60
    expect(p282.minQuantityForCalc).toBe(1);
    expect(p282.minQuantityTotalRaw).toBe('0.9239177');
    expect(p282.minQuantityTotalEgp).toBe('46.1959');
  });

  it('Test 4: pricingOverride takes priority over everything and is preserved after syncProviderPrices', async () => {
    const productDoc: Record<string, unknown> = {
      _id: new Types.ObjectId(),
      externalId: '293',
      name: 'Karak B',
      categoryId: 'cat_42',
      categoryName: 'KARAK CHAT',
      costPrice: 0.0000150671497,
      costPriceRaw: '0.0000150671497',
      currency: null,
      pricingType: 'QUANTITY_BASED_PRICE',
      quantityMode: 'fixed_options',
      allowedQuantities: [55000, 110000],
      pricingOverride: {
        pricingType: 'CUSTOM',
        sourceCurrency: 'EUR',
      },
      availability: 'available',
      params: ['ID'],
      save: jest.fn().mockResolvedValue(undefined),
    };

    const service = createService({
      providerDoc: {
        _id: providerId,
        name: 'top1store',
        code: 'TOP1STORE',
        adapterType: 'technorex_compatible',
        integrationType: 'api',
        status: 'active',
        defaultSourceCurrency: 'USD',
        defaultPricingMode: 'UNIT_PRICE',
      },
      productDocs: [productDoc],
      remoteItems: [
        {
          externalId: '293',
          name: 'Karak B',
          price: 0.000016,
          costPriceRaw: '0.000016',
          pricingType: 'QUANTITY_BASED_PRICE',
          quantityMode: 'fixed_options',
          allowedQuantities: [55000, 110000],
          availability: 'available',
        },
      ],
    });

    await service.syncProviderPricesAndAvailability(
      providerId.toString(),
      'manual',
    );

    expect(productDoc.pricingOverride).toEqual({
      pricingType: 'CUSTOM',
      sourceCurrency: 'EUR',
    });

    const catalog = await service.getCachedCatalog(providerId.toString());
    const p293 = catalog.products[0];
    expect(p293.currency).toBe('EUR');
    expect(p293.pricingType).toBe('CUSTOM');
    expect(p293.pricingStatus).toBe('resolved');
  });
});
