import {
  areDecimalPricesEqual,
  calculateOriginalCostDecimal,
  calculateSellPriceDecimal,
  convertProviderCostToStoreCurrency,
  normalizeDecimalInput,
} from './provider-pricing-decimal.util';

describe('provider-pricing-decimal.util', () => {
  it('Case 1: Karak Chat UNIT_PRICE in USD (0.0000141244258 * 50000 = 0.70622129 USD)', () => {
    const cost = calculateOriginalCostDecimal({
      pricingType: 'UNIT_PRICE',
      baseAmount: '0.0000141244258',
      quantity: 50000,
    });
    expect(cost.amountRaw).toBe('0.70622129');
    expect(cost.quantityUsed).toBe(50000);

    const converted = convertProviderCostToStoreCurrency({
      amountInProviderCurrency: cost.amountRaw,
      providerCurrency: 'USD',
      storeCurrency: 'EGP',
      storeRatePerUsd: '50',
      targetDecimals: 4,
    });
    expect(converted?.storeCostRaw).toBe('35.3111');
    expect(converted?.exchangeRateUsed).toBe('50');
  });

  it('Case 2: Karak B QUANTITY_BASED_PRICE in USD (0.0000150671497 * 55000 = 0.8286932335 USD)', () => {
    const allowed = [55000, 110000, 220000];
    const cost = calculateOriginalCostDecimal({
      pricingType: 'QUANTITY_BASED_PRICE',
      baseAmount: '0.0000150671497',
      quantity: 55000,
      allowedQuantities: allowed,
    });
    expect(cost.amountRaw).toBe('0.8286932335');

    expect(() =>
      calculateOriginalCostDecimal({
        pricingType: 'QUANTITY_BASED_PRICE',
        baseAmount: '0.0000150671497',
        quantity: 60000,
        allowedQuantities: allowed,
      }),
    ).toThrow();
  });

  it('Case 3: FIXED_PACKAGE_PRICE does NOT multiply by quantity', () => {
    const cost = calculateOriginalCostDecimal({
      pricingType: 'FIXED_PACKAGE_PRICE',
      baseAmount: '0.9239177',
      quantity: 60,
    });
    expect(cost.amountRaw).toBe('0.9239177');
    expect(cost.quantityUsed).toBe(1);
  });

  it('Case 4: PER_1000_PRICE divides by 1000 accurately', () => {
    const cost = calculateOriginalCostDecimal({
      pricingType: 'PER_1000_PRICE',
      baseAmount: '1.25',
      quantity: 2500,
    });
    expect(cost.amountRaw).toBe('3.125');
  });

  it('Case 5: EGP-only provider keeps EGP without assuming USD', () => {
    const converted = convertProviderCostToStoreCurrency({
      amountInProviderCurrency: '120.5',
      providerCurrency: 'EGP',
      storeCurrency: 'EGP',
      storeRatePerUsd: '50',
      targetDecimals: 2,
    });
    expect(converted?.originalCurrency).toBe('EGP');
    expect(converted?.storeCostRaw).toBe('120.50');
    expect(converted?.exchangeRateUsed).toBe('1');
  });

  it('Case 6: Small price precision & scientific notation comparison without 0.0001 bug', () => {
    expect(normalizeDecimalInput(1.41244258e-5)).toBe('0.0000141244258');
    expect(areDecimalPricesEqual('0.0000141', '0.0000145')).toBe(false);
    expect(areDecimalPricesEqual('0.000014100', '0.0000141')).toBe(true);
  });

  it('Case 7: Calculates selling price from decimal cost & margin', () => {
    expect(calculateSellPriceDecimal('35.3111', 20, 2)).toBe(42.37);
  });
});
