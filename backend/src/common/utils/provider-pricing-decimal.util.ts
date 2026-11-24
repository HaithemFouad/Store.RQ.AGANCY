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
 * Formats a scaled BigInt (10^24) rounding UP (ceiling) to `decimals` (0..8) decimal places.
 * Ensures selling prices never round down to 0 or below cost.
 */
export function formatScaledCeilDecimal(
  scaled: bigint,
  decimals: number,
): string {
  if (scaled <= 0n) {
    const safeDecimals = Math.min(8, Math.max(0, Math.trunc(decimals)));
    return safeDecimals === 0 ? '0' : `0.${'0'.repeat(safeDecimals)}`;
  }
  const safeDecimals = Math.min(8, Math.max(0, Math.trunc(decimals)));
  const targetScale = 10n ** BigInt(safeDecimals);
  const divisor = DECIMAL_SCALE / targetScale;
  const ceiledUnits = (scaled + divisor - 1n) / divisor;

  if (safeDecimals === 0) {
    return ceiledUnits.toString();
  }
  const intPart = ceiledUnits / targetScale;
  const fracPart = ceiledUnits % targetScale;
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

/**
 * Formats a provider money decimal string using pure BigInt/string half-up rounding (NO Number/toFixed):
 * - >= 0.01: rounded half-up to 3 decimal places (e.g. "0.8286932335" -> "0.829", "12" -> "12.000")
 * - > 0 and < 0.01: rounded half-up to 3 significant digits (e.g. "0.0000150671497" -> "0.0000151")
 * - Suffix: "$" for USD, otherwise the currency code itself.
 */
export function formatProviderMoney(
  amountStr: string | null | undefined,
  currency: string | null | undefined,
): string | null {
  const normalized = normalizeDecimalInput(amountStr);
  const cleanCurrency = currency?.trim().toUpperCase();
  if (normalized === null || !cleanCurrency) return null;

  const { scaled } = parseDecimalToScaled(normalized, 'amountStr');
  const threshold = DECIMAL_SCALE / 100n; // 0.01
  let formattedNumber: string;

  if (scaled === 0n) {
    formattedNumber = '0.000';
  } else if (scaled >= threshold) {
    formattedNumber = formatScaledHalfUpDecimal(scaled, 3);
  } else {
    // Find leading zeros after decimal point: e.g. "0.000015067" -> frac = "000015067"
    const [, frac = ''] = normalized.split('.');
    const firstNonZeroIdx = frac.search(/[1-9]/);
    if (firstNonZeroIdx === -1) {
      formattedNumber = '0.000';
    } else {
      const decimalsNeeded = Math.min(20, firstNonZeroIdx + 3);
      formattedNumber = formatScaledHalfUpDecimal(scaled, decimalsNeeded);
    }
  }

  const unitSuffix = cleanCurrency === 'USD' ? '$' : cleanCurrency;
  return `${formattedNumber} ${unitSuffix}`;
}

export type ProviderProfitMode = 'MARKUP' | 'MARGIN' | 'FIXED_USD';

export interface CalculateStoreImportPricingInput {
  pricingType: ProviderPricingType;
  baseAmountRaw: string | number;
  providerCurrency: string;
  quantity?: number;
  allowedQuantities?: number[];
  costRatePerUsd: string | number;
  providerCurrencyRatePerUsd?: string | number | null;
  profitMode: ProviderProfitMode;
  profitPct: string | number;
  minProfitEgp?: string | number | null;
  storeCurrency?: string;
}

export interface CalculateStoreImportPricingResult {
  pricingType: ProviderPricingType;
  providerCurrency: string;
  unitCostOriginalRaw: string;
  quantityUsed: number;
  totalCostOriginalRaw: string;
  totalCostDisplay: string | null;
  costRatePerUsd: string;
  unitCostEgp: string;
  totalCostEgp: string;
  profitMode: ProviderProfitMode;
  profitPct: string;
  totalSellEgp: string;
  unitSellEgp: string;
  totalSellOriginalRaw: string;
  totalSellOriginalDisplay: string | null;
  profitOriginalRaw: string;
  profitOriginalDisplay: string | null;
  profitEgp: string;
  effectiveMarginPct: string;
  effectiveMarkupPct: string;
  warnings: string[];
}

/**
 * Pure BigInt decimal calculation for importing a provider product into the store.
 * - MARKUP: sell = cost * (1 + p/100)
 * - MARGIN: sell = cost / (1 - p/100), rejecting p >= 100
 * - totalSellEgp is always ceiled to 2 decimals.
 * - unitSellEgp is ceiled to 8 decimals (`totalSellEgp / quantityUsed`).
 * - Rejects if totalSellEgp <= 0 or totalSellEgp < totalCostEgp.
 */
export function calculateStoreProductImportPricing(
  input: CalculateStoreImportPricingInput,
): CalculateStoreImportPricingResult {
  const storeCurrency = (input.storeCurrency || 'EGP').trim().toUpperCase();
  const providerCurrency = input.providerCurrency.trim().toUpperCase();
  const parsedBase = parseDecimalToScaled(input.baseAmountRaw, 'baseAmountRaw');
  const parsedMargin = parseDecimalToScaled(input.profitPct, 'profitPct');
  const parsedRate = parseDecimalToScaled(input.costRatePerUsd, 'costRatePerUsd');

  if (parsedRate.scaled <= 0n) {
    throw new BadRequestException('سعر الصرف المستخدم يجب أن يكون أكبر من الصفر.');
  }

  if (input.profitMode === 'MARGIN' && parsedMargin.scaled >= HUNDRED * DECIMAL_SCALE) {
    throw new BadRequestException(
      'نسبة هامش الربح (MARGIN) يجب أن تكون أقل من 100%.',
    );
  }

  const origCost = calculateOriginalCostDecimal({
    pricingType: input.pricingType,
    baseAmount: parsedBase.raw,
    quantity: input.quantity,
    allowedQuantities: input.allowedQuantities,
  });

  const convertedTotal = convertProviderCostToStoreCurrency({
    amountInProviderCurrency: origCost.amountRaw,
    providerCurrency,
    storeCurrency,
    storeRatePerUsd: parsedRate.raw,
    providerCurrencyRatePerUsd: input.providerCurrencyRatePerUsd,
    targetDecimals: 8,
  });

  if (!convertedTotal) {
    throw new BadRequestException(
      `تعذر تحويل التكلفة من (${providerCurrency}) إلى (${storeCurrency})؛ يرجى التأكد من سعر الصرف.`,
    );
  }

  const totalCostEgpScaled = parseDecimalToScaled(
    convertedTotal.storeCostRaw,
    'totalCostEgp',
  ).scaled;

  if (totalCostEgpScaled <= 0n) {
    throw new BadRequestException('التكلفة المحسوبة يجب أن تكون أكبر من الصفر.');
  }

  const qtyBig = BigInt(origCost.quantityUsed);
  const unitCostEgpScaled = totalCostEgpScaled / qtyBig;
  const unitCostEgp = formatScaledHalfUpDecimal(unitCostEgpScaled, 8);
  const totalCostEgp = formatScaledHalfUpDecimal(totalCostEgpScaled, 8);

  const hundredScaled = HUNDRED * DECIMAL_SCALE;
  let rawSellScaled: bigint;
  const warnings: string[] = [];

  if (parsedMargin.scaled === 0n) {
    warnings.push('قيمة الربح تساوي 0؛ لن يتم تحقيق هامش ربح على هذا المنتج.');
  }

  if (input.profitMode === 'MARKUP') {
    const factorScaled = hundredScaled + parsedMargin.scaled;
    rawSellScaled = (totalCostEgpScaled * factorScaled) / hundredScaled;
  } else if (input.profitMode === 'MARGIN') {
    const denomScaled = hundredScaled - parsedMargin.scaled;
    rawSellScaled = (totalCostEgpScaled * hundredScaled) / denomScaled;
  } else {
    // FIXED_USD: add fixed USD profit converted to store EGP using costRatePerUsd
    const fixedProfitEgpScaled =
      (parsedMargin.scaled * parsedRate.scaled) / DECIMAL_SCALE;
    rawSellScaled = totalCostEgpScaled + fixedProfitEgpScaled;
  }

  if (input.minProfitEgp !== undefined && input.minProfitEgp !== null && String(input.minProfitEgp).trim() !== '') {
    const minProfitParsed = parseDecimalToScaled(input.minProfitEgp, 'minProfitEgp');
    const minSellScaled = totalCostEgpScaled + minProfitParsed.scaled;
    if (minSellScaled > rawSellScaled) {
      rawSellScaled = minSellScaled;
    }
  }

  const totalSellEgp = formatScaledCeilDecimal(rawSellScaled, 2);
  const totalSellCeiledScaled = parseDecimalToScaled(totalSellEgp, 'totalSellEgp').scaled;

  if (totalSellCeiledScaled <= 0n) {
    throw new BadRequestException('سعر البيع المحسوب يجب أن يكون أكبر من الصفر.');
  }

  if (totalSellCeiledScaled < totalCostEgpScaled) {
    throw new BadRequestException(
      'سعر البيع المحسوب أقل من التكلفة الفعلية؛ يرجى زيادة نسبة الربح.',
    );
  }

  // unitSellEgp = ceil8(totalSellEgp / quantityUsed)
  const unitSellScaled =
    origCost.pricingType === 'FIXED_PACKAGE_PRICE'
      ? totalSellCeiledScaled
      : (totalSellCeiledScaled + qtyBig - 1n) / qtyBig;
  const unitSellEgp =
    origCost.pricingType === 'FIXED_PACKAGE_PRICE'
      ? totalSellEgp
      : formatScaledCeilDecimal(unitSellScaled, 8);

  const profitScaled = totalSellCeiledScaled - totalCostEgpScaled;
  const profitEgp = formatScaledHalfUpDecimal(profitScaled, 2);

  // Original currency sell & profit (for display without frontend Number math)
  const totalCostOrigScaled = parseDecimalToScaled(
    origCost.amountRaw,
    'totalCostOriginalRaw',
  ).scaled;
  let totalSellOrigScaled: bigint;
  if (input.profitMode === 'MARKUP') {
    totalSellOrigScaled =
      (totalCostOrigScaled * (hundredScaled + parsedMargin.scaled)) /
      hundredScaled;
  } else if (input.profitMode === 'MARGIN') {
    totalSellOrigScaled =
      (totalCostOrigScaled * hundredScaled) /
      (hundredScaled - parsedMargin.scaled);
  } else {
    totalSellOrigScaled = totalCostOrigScaled + parsedMargin.scaled;
  }
  const profitOrigScaled =
    totalSellOrigScaled > totalCostOrigScaled
      ? totalSellOrigScaled - totalCostOrigScaled
      : 0n;
  const totalSellOriginalRaw = formatScaledExact(totalSellOrigScaled);
  const profitOriginalRaw = formatScaledExact(profitOrigScaled);
  const totalSellOriginalDisplay = formatProviderMoney(
    totalSellOriginalRaw,
    providerCurrency,
  );
  const profitOriginalDisplay = formatProviderMoney(
    profitOriginalRaw,
    providerCurrency,
  );

  // effectiveMarkupPct = profit / cost * 100
  const markupScaled = (profitScaled * hundredScaled) / totalCostEgpScaled;
  // effectiveMarginPct = profit / sell * 100
  const marginScaled = (profitScaled * hundredScaled) / totalSellCeiledScaled;

  return {
    pricingType: origCost.pricingType,
    providerCurrency,
    unitCostOriginalRaw: parsedBase.raw,
    quantityUsed: origCost.quantityUsed,
    totalCostOriginalRaw: origCost.amountRaw,
    totalCostDisplay: formatProviderMoney(origCost.amountRaw, providerCurrency),
    costRatePerUsd: parsedRate.raw,
    unitCostEgp,
    totalCostEgp,
    profitMode: input.profitMode,
    profitPct: parsedMargin.raw,
    totalSellEgp,
    unitSellEgp,
    totalSellOriginalRaw,
    totalSellOriginalDisplay,
    profitOriginalRaw,
    profitOriginalDisplay,
    profitEgp,
    effectiveMarginPct: formatScaledHalfUpDecimal(marginScaled, 2),
    effectiveMarkupPct: formatScaledHalfUpDecimal(markupScaled, 2),
    warnings,
  };
}

/**
 * Computes order total in store currency: ceil2(unitSellEgp * quantity).
 * Identical rule to frontend `multiplyStoreAmountCeil2` in `lib/utils/currency-conversion.ts`.
 */
export function calculateOrderTotalCeil2(
  unitSellEgp: string | number,
  quantity: number,
): string {
  const safeQty = Number.isInteger(quantity) && quantity >= 1 ? quantity : 1;
  const parsedUnit = parseDecimalToScaled(unitSellEgp, 'unitSellEgp');
  const totalScaled = parsedUnit.scaled * BigInt(safeQty);
  return formatScaledCeilDecimal(totalScaled, 2);
}
