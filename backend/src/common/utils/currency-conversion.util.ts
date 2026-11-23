import { BadRequestException } from '@nestjs/common';

export const STORE_BASE_CURRENCY_CODE = 'EGP';
export const USD_CURRENCY_CODE = 'USD';

/**
 * Fixed internal scale for arbitrary-precision BigInt decimal arithmetic: 10^18.
 */
const INTERNAL_SCALE_DIGITS = 18;
const INTERNAL_SCALE = 10n ** BigInt(INTERNAL_SCALE_DIGITS);

export interface DecimalRateValue {
  raw: string;
  scaled: bigint;
}

/**
 * Parses a positive decimal string or number into a scaled BigInt (10^18)
 * without using IEEE-754 floating-point math.
 */
export function parsePositiveDecimalToScaled(
  value: string | number | undefined | null,
  fieldName = 'rate',
): DecimalRateValue {
  if (value === undefined || value === null) {
    throw new BadRequestException(`قيمة (${fieldName}) مطلوبة.`);
  }

  const str = String(value).trim();
  if (!/^\d+(?:\.\d+)?$/.test(str)) {
    throw new BadRequestException(
      `قيمة (${fieldName}) غير صالحة؛ يجب أن تكون رقماً عشرياً موجباً.`,
    );
  }

  const [intPartRaw, fracPartRaw = ''] = str.split('.');
  const intPart = intPartRaw.replace(/^0+(?=\d)/, '') || '0';
  const paddedFrac = (fracPartRaw + '0'.repeat(INTERNAL_SCALE_DIGITS)).slice(
    0,
    INTERNAL_SCALE_DIGITS,
  );

  const scaled =
    BigInt(intPart) * INTERNAL_SCALE + BigInt(paddedFrac || '0');

  if (scaled <= 0n) {
    throw new BadRequestException(
      `قيمة (${fieldName}) يجب أن تكون أكبر من الصفر.`,
    );
  }

  const normalizedFrac = fracPartRaw.replace(/0+$/, '');
  const normalizedRaw = normalizedFrac
    ? `${intPart}.${normalizedFrac}`
    : intPart;

  return {
    raw: normalizedRaw,
    scaled,
  };
}

/**
 * Parses a non-negative decimal amount (>= 0) into a scaled BigInt (10^18).
 */
export function parseNonNegativeDecimalToScaled(
  value: string | number,
  fieldName = 'amount',
): DecimalRateValue {
  const str = String(value ?? '').trim();
  if (!/^\d+(?:\.\d+)?$/.test(str)) {
    throw new BadRequestException(
      `المبلغ (${fieldName}) يجب أن يكون رقماً غير سالب.`,
    );
  }

  const [intPartRaw, fracPartRaw = ''] = str.split('.');
  const intPart = intPartRaw.replace(/^0+(?=\d)/, '') || '0';
  const paddedFrac = (fracPartRaw + '0'.repeat(INTERNAL_SCALE_DIGITS)).slice(
    0,
    INTERNAL_SCALE_DIGITS,
  );

  const scaled =
    BigInt(intPart) * INTERNAL_SCALE + BigInt(paddedFrac || '0');

  const normalizedFrac = fracPartRaw.replace(/0+$/, '');
  const normalizedRaw = normalizedFrac
    ? `${intPart}.${normalizedFrac}`
    : intPart;

  return {
    raw: normalizedRaw,
    scaled,
  };
}

/**
 * Formats a scaled BigInt (10^18) with HALF-UP rounding to `decimals` (0..4) decimal places.
 */
export function formatScaledHalfUp(
  scaledValue: bigint,
  decimals: number,
): { formatted: string; numeric: number } {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 4) {
    throw new BadRequestException(
      'عدد الخانات العشرية يجب أن يكون بين 0 و 4.',
    );
  }

  const targetScale = 10n ** BigInt(decimals);
  const divisor = INTERNAL_SCALE / targetScale;
  const halfDivisor = divisor / 2n;

  const roundedUnits = (scaledValue + halfDivisor) / divisor;

  if (decimals === 0) {
    const formatted = roundedUnits.toString();
    return { formatted, numeric: Number(formatted) };
  }

  const intPart = roundedUnits / targetScale;
  const fracPart = roundedUnits % targetScale;
  const fracStr = fracPart.toString().padStart(decimals, '0');
  const formatted = `${intPart.toString()}.${fracStr}`;

  return {
    formatted,
    numeric: Number(formatted),
  };
}

export interface ConvertStoreCurrencyOptions {
  amountInStoreCurrency: string | number;
  storeRatePerUsd: string | number;
  targetRatePerUsd: string | number;
  targetDecimals: number;
}

export interface ConvertStoreCurrencyResult {
  amountInStoreCurrency: string;
  convertedFormatted: string;
  convertedAmount: number;
  targetDecimals: number;
}

/**
 * Converts an amount from the store base currency (e.g. EGP) to a target display currency:
 *   converted = amountInStoreCurrency / storeRatePerUsd * targetRatePerUsd
 * Uses pure integer/BigInt decimal math and rounds half-up to `targetDecimals` (0..4).
 */
export function convertFromStoreCurrency(
  options: ConvertStoreCurrencyOptions,
): ConvertStoreCurrencyResult {
  const amount = parseNonNegativeDecimalToScaled(
    options.amountInStoreCurrency,
    'amountInStoreCurrency',
  );
  const storeRate = parsePositiveDecimalToScaled(
    options.storeRatePerUsd,
    'storeRatePerUsd',
  );
  const targetRate = parsePositiveDecimalToScaled(
    options.targetRatePerUsd,
    'targetRatePerUsd',
  );

  if (
    !Number.isInteger(options.targetDecimals) ||
    options.targetDecimals < 0 ||
    options.targetDecimals > 4
  ) {
    throw new BadRequestException(
      'عدد الخانات العشرية للعملة المستهدفة يجب أن يكون بين 0 و 4.',
    );
  }

  const targetScale = 10n ** BigInt(options.targetDecimals);
  // We want roundedUnits = roundHalfUp( (amount.scaled * targetRate.scaled * targetScale) / (storeRate.scaled * INTERNAL_SCALE) )
  const numerator = amount.scaled * targetRate.scaled * targetScale;
  const denominator = storeRate.scaled * INTERNAL_SCALE;
  const roundedUnits = (numerator + denominator / 2n) / denominator;

  let convertedFormatted: string;
  if (options.targetDecimals === 0) {
    convertedFormatted = roundedUnits.toString();
  } else {
    const intPart = roundedUnits / targetScale;
    const fracPart = roundedUnits % targetScale;
    const fracStr = fracPart.toString().padStart(options.targetDecimals, '0');
    convertedFormatted = `${intPart.toString()}.${fracStr}`;
  }

  return {
    amountInStoreCurrency: amount.raw,
    convertedFormatted,
    convertedAmount: Number(convertedFormatted),
    targetDecimals: options.targetDecimals,
  };
}

/**
 * Calculates the absolute percentage change between `oldRate` and `newRate`
 * in basis points (1% = 100 bps, 30% = 3000 bps) using exact BigInt arithmetic.
 */
export function calculateRateChangeBasisPoints(
  oldRatePerUsd: string | number,
  newRatePerUsd: string | number,
): { basisPoints: bigint; percentageFormatted: string; exceedsThirtyPercent: boolean } {
  const oldVal = parsePositiveDecimalToScaled(oldRatePerUsd, 'oldRatePerUsd');
  const newVal = parsePositiveDecimalToScaled(newRatePerUsd, 'newRatePerUsd');

  const diff =
    newVal.scaled >= oldVal.scaled
      ? newVal.scaled - oldVal.scaled
      : oldVal.scaled - newVal.scaled;

  // basisPoints = roundHalfUp((diff * 10000) / oldVal.scaled)
  const basisPoints = (diff * 10000n + oldVal.scaled / 2n) / oldVal.scaled;
  const exceedsThirtyPercent = diff * 100n > oldVal.scaled * 30n;

  const wholePct = basisPoints / 100n;
  const fracPct = (basisPoints % 100n).toString().padStart(2, '0');

  return {
    basisPoints,
    percentageFormatted: `${wholePct.toString()}.${fracPct}%`,
    exceedsThirtyPercent,
  };
}
