import {
  areDecimalPricesEqual,
  calculateOrderTotalCeil2,
  calculateOriginalCostDecimal,
  calculateSellPriceDecimal,
  calculateStoreProductImportPricing,
  convertProviderCostToStoreCurrency,
  formatProviderMoney,
  formatScaledCeilDecimal,
  normalizeDecimalInput,
  parseDecimalToScaled,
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

  it('Case 8: formatProviderMoney formats USD and other currencies without Number/toFixed', () => {
    expect(formatProviderMoney('0.8286932335', 'USD')).toBe('0.829 $');
    expect(formatProviderMoney('0.70622129', 'USD')).toBe('0.706 $');
    expect(formatProviderMoney('0.0000150671497', 'USD')).toBe('0.0000151 $');
    expect(formatProviderMoney('12', 'USD')).toBe('12.000 $');
    expect(formatProviderMoney('12', 'SAR')).toBe('12.000 SAR');
  });

  it('Case 9: Import pricing for Product 293 (55,000) & Product 15 (50,000) under MARKUP vs MARGIN (35%)', () => {
    const p293Markup = calculateStoreProductImportPricing({
      pricingType: 'QUANTITY_BASED_PRICE',
      baseAmountRaw: '0.0000150671497',
      providerCurrency: 'USD',
      quantity: 55000,
      allowedQuantities: [55000, 110000],
      costRatePerUsd: '50',
      profitMode: 'MARKUP',
      profitPct: 35,
    });
    // 0.8286932335 * 50 = 41.43466168 EGP; * 1.35 = 55.936793... -> ceil2 = 55.94
    expect(p293Markup.totalCostOriginalRaw).toBe('0.8286932335');
    expect(p293Markup.totalSellEgp).toBe('55.94');
    expect(Number(p293Markup.unitSellEgp)).toBeGreaterThan(0);

    const p293Margin = calculateStoreProductImportPricing({
      pricingType: 'QUANTITY_BASED_PRICE',
      baseAmountRaw: '0.0000150671497',
      providerCurrency: 'USD',
      quantity: 55000,
      allowedQuantities: [55000, 110000],
      costRatePerUsd: '50',
      profitMode: 'MARGIN',
      profitPct: 35,
    });
    // 41.43466168 / 0.65 = 63.745633... -> ceil2 = 63.75 (> MARKUP 55.94)
    expect(p293Margin.totalSellEgp).toBe('63.75');
    expect(Number(p293Margin.totalSellEgp)).toBeGreaterThan(
      Number(p293Markup.totalSellEgp),
    );

    const p15Markup = calculateStoreProductImportPricing({
      pricingType: 'UNIT_PRICE',
      baseAmountRaw: '0.0000141244258',
      providerCurrency: 'USD',
      quantity: 50000,
      costRatePerUsd: '50',
      profitMode: 'MARKUP',
      profitPct: 35,
    });
    expect(p15Markup.totalCostOriginalRaw).toBe('0.70622129');
    expect(p15Markup.totalSellEgp).toBe('47.67');
    expect(Number(p15Markup.totalSellEgp)).toBeGreaterThan(0);

    // MARGIN >= 100 rejected
    expect(() =>
      calculateStoreProductImportPricing({
        pricingType: 'UNIT_PRICE',
        baseAmountRaw: '0.0000141244258',
        providerCurrency: 'USD',
        quantity: 50000,
        costRatePerUsd: '50',
        profitMode: 'MARGIN',
        profitPct: 100,
      }),
    ).toThrow();
  });

  it('Case 10: Ceiling rounding boundaries & identical order total for non-minimum quantity', () => {
    expect(
      formatScaledCeilDecimal(parseDecimalToScaled('0.0095').scaled, 2),
    ).toBe('0.01');
    expect(
      formatScaledCeilDecimal(parseDecimalToScaled('0.00949999').scaled, 2),
    ).toBe('0.01');
    expect(
      formatScaledCeilDecimal(parseDecimalToScaled('12.0005').scaled, 2),
    ).toBe('12.01');
    expect(
      formatScaledCeilDecimal(parseDecimalToScaled('12.0000').scaled, 2),
    ).toBe('12.00');

    const importRes = calculateStoreProductImportPricing({
      pricingType: 'UNIT_PRICE',
      baseAmountRaw: '0.0000141244258',
      providerCurrency: 'USD',
      quantity: 50000,
      costRatePerUsd: '50',
      profitMode: 'MARKUP',
      profitPct: 35,
    });

    // Non-minimum quantity (e.g. 75,000) order total uses ceil2(unitSellEgp * 75000)
    const nonMinTotal = calculateOrderTotalCeil2(importRes.unitSellEgp, 75000);
    expect(nonMinTotal).toBe('71.51');

    // FIXED_USD mode: 0.70622129 USD + 0.20 USD = 0.90622129 USD * 50 = 45.3110645 -> ceil2 = 45.32
    const fixedUsdRes = calculateStoreProductImportPricing({
      pricingType: 'UNIT_PRICE',
      baseAmountRaw: '0.0000141244258',
      providerCurrency: 'USD',
      quantity: 50000,
      costRatePerUsd: '50',
      profitMode: 'FIXED_USD',
      profitPct: '0.2',
    });
    expect(fixedUsdRes.totalSellEgp).toBe('45.32');

    // Prompt verification example: 0.951 USD at 30% MARKUP -> 1.236 $
    const sim293 = calculateStoreProductImportPricing({
      pricingType: 'UNIT_PRICE',
      baseAmountRaw: '0.0003804',
      providerCurrency: 'USD',
      quantity: 2500,
      costRatePerUsd: '50',
      profitMode: 'MARKUP',
      profitPct: 30,
    });
    expect(sim293.totalCostDisplay).toBe('0.951 $');
    expect(sim293.totalSellOriginalDisplay).toBe('1.236 $');
    expect(sim293.profitOriginalDisplay).toBe('0.285 $');
  });
});
