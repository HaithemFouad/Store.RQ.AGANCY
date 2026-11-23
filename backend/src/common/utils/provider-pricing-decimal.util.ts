import { BadRequestException } from '@nestjs/common';

export type ProviderPricingType =
  | 'UNIT_PRICE'
  | 'FIXED_PACKAGE_PRICE'
  | 'PER_1000_PRICE'
  | 'QUANTITY_BASED_PRICE'
  | 'CUSTOM';

export type ProviderPricingMode = ProviderPricingType | 'AUTO_FROM_PRODUCT';
export type ProviderPricingStatus = 'resolved' | 'needs_review';
export type ProviderQuantityMode = 'range' | 'fixed_options' | 'package' | 'none';

const DECIMAL_SCALE_DIGITS = 24;
const DECIMAL_SCALE = 10n ** BigInt(DECIMAL_SCALE_DIGITS);
const THOUSAND = 1000n;
const HUNDRED = 100n;

/**
 * Converts a number or string (including scientific notation like 1.41244258e-5)
 * into a clean normalized non-negative decimal string without IEEE-754 drift.
 */
export function normalizeDecimalInput(
  value: string | number | null | undefined,
): string | null {
  if (value === undefined || value === null) return null;
  let str = String(value).trim();
  if (!str) return null;

  // Handle scientific notation (e.g. 1.5e-7 or 2.3e+4)
  if (/^[+-]?\d+(?:\.\d+)?[eE][+-]?\d+$/.test(str)) {
    const neg = str.startsWith('-');
    if (neg) return null;
    const unsigned = str.replace(/^\+/, '');
    const [mantissa, expStr] = unsigned.toLowerCase().split('e');
    const exp = parseInt(expStr, 10);
    const [intPart, fracPart = ''] = mantissa.split('.');
    const digits = (intPart + fracPart).replace(/^0+/, '') || '0';
    if (digits === '0') return '0';
    const decimalPos = intPart.length + exp;

    if (decimalPos <= 0) {
      str = `0.${'0'.repeat(-decimalPos)}${digits}`;
    } else if (decimalPos >= digits.length) {
      str = `${digits}${'0'.repeat(decimalPos - digits.length)}`;
    } else {
      str = `${digits.slice(0, decimalPos)}.${digits.slice(decimalPos)}`;
    }
  }

  if (!/^\d+(?:\.\d+)?$/.test(str)) return null;
  const [intRaw, fracRaw = ''] = str.split('.');
  const intPart = intRaw.replace(/^0+(?=\d)/, '') || '0';
  const fracPart = fracRaw.replace(/0+$/, '');
  return fracPart ? `${intPart}.${fracPart}` : intPart;
}

export function parseDecimalToScaled(
  value: string | number | null | undefined,
  fieldName = 'amount',
): { raw: string; scaled: bigint } {
  const normalized = normalizeDecimalInput(value);
  if (normalized === null) {
    throw new BadRequestException(
      `قيمة (${fieldName}) غير صالحة للحساب العشري.`,
    );
  }
  const [intPart, fracPart = ''] = normalized.split('.');
  const paddedFrac = (fracPart + '0'.repeat(DECIMAL_SCALE_DIGITS)).slice(
    0,
    DECIMAL_SCALE_DIGITS,
  );
  const scaled = BigInt(intPart) * DECIMAL_SCALE + BigInt(paddedFrac || '0');
  return { raw: normalized, scaled };
}

export function formatScaledExact(scaled: bigint): string {
  if (scaled <= 0n) return '0';
  const intPart = scaled / DECIMAL_SCALE;
  const fracPart = scaled % DECIMAL_SCALE;
  if (fracPart === 0n) return intPart.toString();
  const fracStr = fracPart
    .toString()
    .padStart(DECIMAL_SCALE_DIGITS, '0')
    .replace(/0+$/, '');
  return `${intPart.toString()}.${fracStr}`;
}

export function formatScaledHalfUpDecimal(
  scaled: bigint,
  decimals: number,
): string {
  const safeDecimals = Math.min(8, Math.max(0, Math.trunc(decimals)));
  const targetScale = 10n ** BigInt(safeDecimals);
  const divisor = DECIMAL_SCALE / targetScale;
  const halfDivisor = divisor / 2n;
  const roundedUnits = (scaled + halfDivisor) / divisor;

  if (safeDecimals === 0) {
    return roundedUnits.toString();
  }
  const intPart = roundedUnits / targetScale;
  const fracPart = roundedUnits % targetScale;
  return `${intPart.toString()}.${fracPart.toString().padStart(safeDecimals, '0')}`;
}

/**
 * Compares two decimal prices accurately (preserving tiny values like 0.0000141 vs 0.0000145).
 */
export function areDecimalPricesEqual(
  a: string | number | null | undefined,
  b: string | number | null | undefined,
): boolean {
  const normA = normalizeDecimalInput(a);
  const normB = normalizeDecimalInput(b);
  if (normA === null || normB === null) return normA === normB;
  return parseDecimalToScaled(normA).scaled === parseDecimalToScaled(normB).scaled;
}

export interface CalculateOriginalCostInput {
  pricingType: ProviderPricingType;
  baseAmount: string | number;
  quantity?: number;
  allowedQuantities?: number[];
  customAmount?: string | number;
}

export interface CalculateOriginalCostResult {
  amountRaw: string;
  amountNumber: number;
  quantityUsed: number;
  pricingType: ProviderPricingType;
}

/**
 * Calculates total provider cost in the provider's ORIGINAL currency using BigInt decimal math.
 * Never multiplies FIXED_PACKAGE_PRICE by quantity and never rounds unit prices to 0.
 */
export function calculateOriginalCostDecimal(
  input: CalculateOriginalCostInput,
): CalculateOriginalCostResult {
  const parsedBase = parseDecimalToScaled(input.baseAmount, 'baseAmount');

  if (input.pricingType === 'FIXED_PACKAGE_PRICE') {
    return {
      amountRaw: parsedBase.raw,
      amountNumber: Number(parsedBase.raw),
      quantityUsed: 1,
      pricingType: 'FIXED_PACKAGE_PRICE',
    };
  }

  if (input.pricingType === 'CUSTOM') {
    const customParsed = parseDecimalToScaled(
      input.customAmount ?? input.baseAmount,
      'customAmount',
    );
    const qty =
      input.quantity !== undefined &&
      Number.isInteger(input.quantity) &&
      input.quantity >= 1
        ? input.quantity
        : 1;
    return {
      amountRaw: customParsed.raw,
      amountNumber: Number(customParsed.raw),
      quantityUsed: qty,
      pricingType: 'CUSTOM',
    };
  }

  const qty = input.quantity ?? 1;
  if (!Number.isInteger(qty) || qty < 1) {
    throw new BadRequestException('الكمية يجب أن تكون عدداً صحيحاً أكبر من 0.');
  }

  if (
    input.pricingType === 'QUANTITY_BASED_PRICE' &&
    Array.isArray(input.allowedQuantities) &&
    input.allowedQuantities.length > 0 &&
    !input.allowedQuantities.includes(qty)
  ) {
    throw new BadRequestException(
      `الكمية (${qty}) غير موجودة ضمن الكميات المسموحة لهذا المنتج.`,
    );
  }

  const totalScaled =
    input.pricingType === 'PER_1000_PRICE'
      ? (parsedBase.scaled * BigInt(qty)) / THOUSAND
      : parsedBase.scaled * BigInt(qty);

  const amountRaw = formatScaledExact(totalScaled);
  return {
    amountRaw,
    amountNumber: Number(amountRaw),
    quantityUsed: qty,
    pricingType: input.pricingType,
  };
}

export interface ConvertProviderCostToStoreInput {
  amountInProviderCurrency: string | number;
  providerCurrency: string;
  storeCurrency?: string;
  storeRatePerUsd?: string | number | null;
  providerCurrencyRatePerUsd?: string | number | null;
  targetDecimals?: number;
}

export interface ConvertProviderCostToStoreResult {
  originalAmountRaw: string;
  originalCurrency: string;
  storeCostRaw: string;
  storeCostNumber: number;
  storeCurrency: string;
  exchangeRateUsed: string;
}

/**
 * Converts a provider cost (in its original currency) to the store currency (EGP)
 * using the store's configured rates (BigInt decimal math, half-up rounding only at the final step).
 */
export function convertProviderCostToStoreCurrency(
  input: ConvertProviderCostToStoreInput,
): ConvertProviderCostToStoreResult | null {
  const fromCur = input.providerCurrency.trim().toUpperCase();
  const toCur = (input.storeCurrency || 'EGP').trim().toUpperCase();
  const parsedAmount = parseDecimalToScaled(
    input.amountInProviderCurrency,
    'amountInProviderCurrency',
  );
  const decimals = input.targetDecimals ?? 4;

  if (fromCur === toCur) {
    const storeCostRaw = formatScaledHalfUpDecimal(parsedAmount.scaled, decimals);
    return {
      originalAmountRaw: parsedAmount.raw,
      originalCurrency: fromCur,
      storeCostRaw,
      storeCostNumber: Number(storeCostRaw),
      storeCurrency: toCur,
      exchangeRateUsed: '1',
    };
  }

  if (!input.storeRatePerUsd) {
    return null;
  }
  const storeRate = parseDecimalToScaled(input.storeRatePerUsd, 'storeRatePerUsd');
  if (storeRate.scaled <= 0n) return null;

  if (fromCur === 'USD') {
    const convertedScaled =
      (parsedAmount.scaled * storeRate.scaled) / DECIMAL_SCALE;
    const storeCostRaw = formatScaledHalfUpDecimal(convertedScaled, decimals);
    return {
      originalAmountRaw: parsedAmount.raw,
      originalCurrency: fromCur,
      storeCostRaw,
      storeCostNumber: Number(storeCostRaw),
      storeCurrency: toCur,
      exchangeRateUsed: storeRate.raw,
    };
  }

  if (!input.providerCurrencyRatePerUsd) {
    return null;
  }
  const fromRate = parseDecimalToScaled(
    input.providerCurrencyRatePerUsd,
    'providerCurrencyRatePerUsd',
  );
  if (fromRate.scaled <= 0n) return null;

  // amount / fromRate * storeRate
  const convertedScaled =
    (parsedAmount.scaled * storeRate.scaled) / fromRate.scaled;
  const effectiveRateScaled =
    (storeRate.scaled * DECIMAL_SCALE) / fromRate.scaled;
  const storeCostRaw = formatScaledHalfUpDecimal(convertedScaled, decimals);

  return {
    originalAmountRaw: parsedAmount.raw,
    originalCurrency: fromCur,
    storeCostRaw,
    storeCostNumber: Number(storeCostRaw),
    storeCurrency: toCur,
    exchangeRateUsed: formatScaledHalfUpDecimal(effectiveRateScaled, 6),
  };
}

/**
 * Calculates sell price from store cost and profitMarginPct using BigInt decimal arithmetic.
 */
export function calculateSellPriceDecimal(
  costInStoreCurrency: string | number,
  profitMarginPct: string | number,
  decimals = 2,
): number {
  const parsedCost = parseDecimalToScaled(costInStoreCurrency, 'cost');
  const parsedMargin = parseDecimalToScaled(profitMarginPct || 0, 'margin');
  // cost * (100 + margin) / 100
  const hundredScaled = HUNDRED * DECIMAL_SCALE;
  const factorScaled = hundredScaled + parsedMargin.scaled;
  const sellScaled =
    (parsedCost.scaled * factorScaled) / (HUNDRED * DECIMAL_SCALE);
  return Number(formatScaledHalfUpDecimal(sellScaled, decimals));
}
