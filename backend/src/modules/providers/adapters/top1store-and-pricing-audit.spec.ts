import {
  calculateOriginalCostDecimal,
  calculateSellPriceDecimal,
  convertProviderCostToStoreCurrency,
} from '../../../common/utils/provider-pricing-decimal.util';
import { BrandOneCardAdapter } from './brand-one-card.adapter';
import {
  normalizeRawProviderCatalogItem,
  resolveCatalogItemPricing,
} from './catalog-item.helper';
import { Top1StoreAdapter } from './generic-rest.adapter';
import type { ProviderAdapterContext } from './provider-adapter.interface';

describe('Post-Implementation Audit: Top1StoreAdapter & Unified Pricing', () => {
  const baseCtx: ProviderAdapterContext = {
    providerId: 'prov-1',
    code: 'TOP1STORE',
    baseUrl: 'https://api.top1store.com',
    timeoutMs: 5000,
    authType: 'api-token',
    authParamName: 'api-token',
    defaultSourceCurrency: null,
    defaultPricingMode: 'AUTO_FROM_PRODUCT',
    endpoints: {
      products: '/client/api/products',
    },
    credentials: { apiToken: 'test-token' },
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('Audit 6: Top1StoreAdapter resolves Karak Chat (UNIT_PRICE), Karak B (QUANTITY_BASED_PRICE), and PUBG 60 UC (FIXED_PACKAGE_PRICE) with deduplicated category enrichment', async () => {
    const fetchMock = jest.fn(async (url: string) => {
      if (url.includes('/client/api/products')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            {
              id: 15,
              name: 'karak chat',
              price: 0.0000141244258,
              base_price: null,
              parent_id: 42,
              category_name: 'KARAK CHAT',
              product_type: 'amount',
              qty_values: { min: '50000', max: '55000000' },
              available: true,
            },
            {
              id: 293,
              name: 'Karak B',
              price: 0.0000150671497,
              base_price: null,
              parent_id: 42,
              category_name: 'KARAK CHAT',
              product_type: 'specificPackage',
              qty_values: ['55000', '110000', '220000'],
              available: true,
            },
            {
              id: 282,
              name: 'Pubg Mobile 60 UC',
              price: 0.9239177,
              base_price: null,
              parent_id: 99,
              category_name: 'Pubg Mobile',
              product_type: 'package',
              qty_values: null,
              available: true,
            },
          ],
        } as Response;
      }

      if (url.includes('/client/api/content/42')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            { id: 15, base_price: 15.1 },
            { id: 293, base_price: 15 },
          ],
        } as Response;
      }

      // Simulate enrichment failure on category 99 to verify graceful fallback
      return {
        ok: false,
        status: 500,
        json: async () => ({}),
      } as Response;
    });

    global.fetch = fetchMock as unknown as typeof fetch;

    const adapter = new Top1StoreAdapter();
    const products = await adapter.fetchCatalog(baseCtx);

    expect(products).toHaveLength(3);

    // Deduplication: category 42 had 2 products, called only ONCE
    const content42Calls = fetchMock.mock.calls.filter(([u]) =>
      String(u).includes('/client/api/content/42'),
    );
    expect(content42Calls).toHaveLength(1);

    const karakChat = products.find((p) => p.externalId === '15')!;
    expect(karakChat.currency).toBe('USD');
    expect(karakChat.pricingType).toBe('UNIT_PRICE');
    expect(karakChat.quantityMode).toBe('range');
    expect(karakChat.minQuantity).toBe(50000);
    expect(karakChat.costPriceRaw).toBe('0.0000141244258');
    expect((karakChat.raw as Record<string, unknown>).base_price).toBe(15.1);

    const karakCost = calculateOriginalCostDecimal({
      pricingType: karakChat.pricingType!,
      baseAmount: karakChat.costPriceRaw!,
      quantity: 50000,
    });
    expect(karakCost.amountRaw).toBe('0.70622129');

    const karakB = products.find((p) => p.externalId === '293')!;
    expect(karakB.currency).toBe('USD');
    expect(karakB.pricingType).toBe('QUANTITY_BASED_PRICE');
    expect(karakB.quantityMode).toBe('fixed_options');
    expect(karakB.allowedQuantities).toEqual([55000, 110000, 220000]);
    const karakBCost = calculateOriginalCostDecimal({
      pricingType: karakB.pricingType!,
      baseAmount: karakB.costPriceRaw!,
      quantity: 55000,
      allowedQuantities: karakB.allowedQuantities,
    });
    expect(karakBCost.amountRaw).toBe('0.8286932335');

    // Category 99 enrichment failed gracefully without corrupting PUBG 60 UC
    const pubg = products.find((p) => p.externalId === '282')!;
    expect(pubg.currency).toBe('USD');
    expect(pubg.pricingType).toBe('FIXED_PACKAGE_PRICE');
    expect(pubg.quantityMode).toBe('package');
    const pubgCost = calculateOriginalCostDecimal({
      pricingType: pubg.pricingType!,
      baseAmount: pubg.costPriceRaw!,
      quantity: 60,
    });
    expect(pubgCost.amountRaw).toBe('0.9239177');
    expect(pubgCost.quantityUsed).toBe(1);
  });

  it('Audit 2 & 3: Provider Default + Unknown Currency marks needs_review without guessing, and CUSTOM/PER_1000_PRICE compute accurately', () => {
    const unknownItem = normalizeRawProviderCatalogItem({
      id: 77,
      name: 'Mystery Product',
      price: 12.5,
    });
    const resolvedUnknown = resolveCatalogItemPricing(unknownItem, {
      ctx: { ...baseCtx, defaultSourceCurrency: null },
    });
    expect(resolvedUnknown.currency).toBeNull();
    expect(resolvedUnknown.pricingStatus).toBe('needs_review');

    const egpProviderCtx: ProviderAdapterContext = {
      ...baseCtx,
      code: 'LOCAL_EGP',
      defaultSourceCurrency: 'EGP',
      defaultPricingMode: 'PER_1000_PRICE',
    };
    const resolvedEgp = resolveCatalogItemPricing(unknownItem, {
      ctx: egpProviderCtx,
    });
    expect(resolvedEgp.currency).toBe('EGP');
    expect(resolvedEgp.pricingType).toBe('PER_1000_PRICE');
    expect(resolvedEgp.pricingStatus).toBe('resolved');

    const per1000Cost = calculateOriginalCostDecimal({
      pricingType: 'PER_1000_PRICE',
      baseAmount: '12.5',
      quantity: 2000,
    });
    expect(per1000Cost.amountRaw).toBe('25');

    const customCost = calculateOriginalCostDecimal({
      pricingType: 'CUSTOM',
      baseAmount: '10',
      customAmount: '18.75',
      quantity: 3,
    });
    expect(customCost.amountRaw).toBe('18.75');

    // Audit 4: Margin applied once on store EGP cost
    const storeCost = convertProviderCostToStoreCurrency({
      amountInProviderCurrency: '0.9239177',
      providerCurrency: 'USD',
      storeCurrency: 'EGP',
      storeRatePerUsd: '50',
      targetDecimals: 4,
    })!;
    expect(storeCost.storeCostRaw).toBe('46.1959');
    expect(calculateSellPriceDecimal(storeCost.storeCostRaw, 20, 2)).toBe(
      55.44,
    );
  });

  it('Regression 1: Provider defaultSourceCurrency=null with profile returning EGP does NOT store EGP; product stays undefined/needs_review', async () => {
    const fetchMock = jest.fn(async (url: string) => {
      if (url.includes('/client/api/profile')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({ balance: '100', currency: 'EGP' }),
        } as Response;
      }
      if (url.includes('/client/api/products')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify([
              {
                id: 293,
                name: 'Karak B',
                price: 0.0000150671497,
                base_price: null,
                parent_id: 42,
                category_name: 'KARAK CHAT',
                product_type: 'specificPackage',
                qty_values: ['55000', '110000', '220000'],
                available: true,
              },
            ]),
        } as Response;
      }
      return {
        ok: false,
        status: 404,
        text: async () => '{}',
      } as Response;
    });

    global.fetch = fetchMock as unknown as typeof fetch;

    const brandAdapter = new BrandOneCardAdapter();
    const products = await brandAdapter.fetchCatalog({
      ...baseCtx,
      defaultSourceCurrency: null,
    });

    expect(products).toHaveLength(1);
    const prod293 = products[0];
    expect(prod293.externalId).toBe('293');
    expect(prod293.currency).toBeUndefined();
    expect(prod293.pricingType).toBe('QUANTITY_BASED_PRICE');
    expect(prod293.pricingStatus).toBe('needs_review');
    expect(prod293.costPriceRaw).toBe('0.0000150671497');
  });

  it('Regression 2: BrandOneCardAdapter with defaultSourceCurrency=USD resolves Product 293 to USD even when product omits currency', async () => {
    const fetchMock = jest.fn(async (url: string) => {
      if (url.includes('/client/api/products')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify([
              {
                id: 293,
                name: 'Karak B',
                price: 0.0000150671497,
                base_price: null,
                parent_id: 42,
                category_name: 'KARAK CHAT',
                product_type: 'specificPackage',
                qty_values: ['55000', '110000', '220000'],
                available: true,
              },
            ]),
        } as Response;
      }
      return {
        ok: false,
        status: 404,
        text: async () => '{}',
      } as Response;
    });

    global.fetch = fetchMock as unknown as typeof fetch;

    const brandAdapter = new BrandOneCardAdapter();
    const products = await brandAdapter.fetchCatalog({
      ...baseCtx,
      defaultSourceCurrency: 'USD',
    });

    expect(products).toHaveLength(1);
    const prod293 = products[0];
    expect(prod293.externalId).toBe('293');
    expect(prod293.currency).toBe('USD');
    expect(prod293.pricingType).toBe('QUANTITY_BASED_PRICE');
    expect(prod293.pricingStatus).toBe('resolved');
  });
});
