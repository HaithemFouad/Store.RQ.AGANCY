/**
 * Pure BigInt decimal arithmetic helper for storefront multi-currency display.
 * Mirrors backend `convertFromStoreCurrency` (`amountInStoreCurrency / storeRatePerUsd * toRatePerUsd`)
 * with half-up rounding to target currency `decimals` (0..4) and NO IEEE-754 floating-point math.
 */

export const STORE_BASE_CURRENCY_CODE = "EGP";
export const STORE_BASE_CURRENCY_SYMBOL = "ج.م";

const INTERNAL_SCALE_DIGITS = 18;
const INTERNAL_SCALE = BigInt("1000000000000000000"); // 10^18
const ZERO = BigInt(0);
const TWO = BigInt(2);

function pow10(exp: number): bigint {
  return BigInt("1" + "0".repeat(Math.max(0, exp)));
}

function parseNonNegativeDecimalToScaled(
  value: string | number | undefined | null
): { raw: string; scaled: bigint } | null {
  if (value === undefined || value === null) return null;
  const str = String(value).trim();
  if (!/^\d+(?:\.\d+)?$/.test(str)) return null;

  const [intPartRaw, fracPartRaw = ""] = str.split(".");
  const intPart = intPartRaw.replace(/^0+(?=\d)/, "") || "0";
  const paddedFrac = (fracPartRaw + "0".repeat(INTERNAL_SCALE_DIGITS)).slice(
    0,
    INTERNAL_SCALE_DIGITS
  );

  const scaled = BigInt(intPart) * INTERNAL_SCALE + BigInt(paddedFrac || "0");
  const normalizedFrac = fracPartRaw.replace(/0+$/, "");
  const normalizedRaw = normalizedFrac
    ? `${intPart}.${normalizedFrac}`
    : intPart;

  return { raw: normalizedRaw, scaled };
}

function parsePositiveDecimalToScaled(
  value: string | number | undefined | null
): { raw: string; scaled: bigint } | null {
  const parsed = parseNonNegativeDecimalToScaled(value);
  if (!parsed || parsed.scaled <= ZERO) return null;
  return parsed;
}

/**
 * Computes exact `unitPrice * quantity` in the store base currency using BigInt decimal strings
 * (never floating-point multiplication) so the total can be converted directly to the target currency.
 */
export function multiplyStoreAmount(
  unitPriceInStoreCurrency: string | number,
  quantity: number
): string {
  const safeQty =
    Number.isInteger(quantity) && quantity >= 1 ? quantity : 1;
  const parsedUnit = parseNonNegativeDecimalToScaled(unitPriceInStoreCurrency);
  if (!parsedUnit) return "0";

  const totalScaled = parsedUnit.scaled * BigInt(safeQty);
  const intPart = totalScaled / INTERNAL_SCALE;
  const fracPart = totalScaled % INTERNAL_SCALE;

  if (fracPart === ZERO) {
    return intPart.toString();
  }

  const fracStr = fracPart
    .toString()
    .padStart(INTERNAL_SCALE_DIGITS, "0")
    .replace(/0+$/, "");
  return `${intPart.toString()}.${fracStr}`;
}

/**
 * Computes ceil2(unitSellEgp * quantity) using pure BigInt math.
 * Mirrors backend `calculateOrderTotalCeil2` identically.
 */
export function multiplyStoreAmountCeil2(
  unitPriceInStoreCurrency: string | number,
  quantity: number
): string {
  const safeQty =
    Number.isInteger(quantity) && quantity >= 1 ? quantity : 1;
  const parsedUnit = parseNonNegativeDecimalToScaled(unitPriceInStoreCurrency);
  if (!parsedUnit || parsedUnit.scaled === ZERO) return "0.00";

  const totalScaled = parsedUnit.scaled * BigInt(safeQty);
  const divisor = INTERNAL_SCALE / BigInt(100);
  const ceiledUnits = (totalScaled + divisor - BigInt(1)) / divisor;
  const intPart = ceiledUnits / BigInt(100);
  const fracPart = ceiledUnits % BigInt(100);
  return `${intPart.toString()}.${fracPart.toString().padStart(2, "0")}`;
}

/**
 * Formats a decimal string with thousand separators for display while keeping exact decimals.
 */
export function formatDecimalWithCommas(decimalStr: string): string {
  const trimmed = String(decimalStr ?? "").trim();
  if (!/^\d+(?:\.\d+)?$/.test(trimmed)) return trimmed;
  const [intPart, fracPart] = trimmed.split(".");
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fracPart !== undefined ? `${formattedInt}.${fracPart}` : formattedInt;
}

export interface TargetDisplayCurrencyRate {
  code: string;
  symbol: string;
  ratePerUsd: string;
  decimals: number;
}

export interface ConvertedDisplayCurrencyResult {
  amountInStoreCurrency: string;
  convertedFormatted: string;
  convertedWithCommas: string;
  displayLine: string;
  code: string;
  symbol: string;
}

/**
 * Converts an amount from the store base currency (EGP) into the selected active secondary currency:
 *   converted = amountInStoreCurrency / storeRatePerUsd * targetCurrency.ratePerUsd
 * Rounds half-up to `targetCurrency.decimals` (0..4).
 * Returns `null` if the store rate or target currency is missing/invalid.
 */
export function convertStoreAmountToCurrency(
  amountInStoreCurrency: string | number,
  storeRatePerUsd?: string | null,
  targetCurrency?: TargetDisplayCurrencyRate | null
): ConvertedDisplayCurrencyResult | null {
  if (!storeRatePerUsd || !targetCurrency) return null;

  const amount = parseNonNegativeDecimalToScaled(amountInStoreCurrency);
  const storeRate = parsePositiveDecimalToScaled(storeRatePerUsd);
  const targetRate = parsePositiveDecimalToScaled(targetCurrency.ratePerUsd);

  if (!amount || !storeRate || !targetRate) return null;

  const decimals = Number.isInteger(targetCurrency.decimals)
    ? Math.min(4, Math.max(0, targetCurrency.decimals))
    : 2;

  const targetScale = pow10(decimals);
  const numerator = amount.scaled * targetRate.scaled * targetScale;
  const denominator = storeRate.scaled * INTERNAL_SCALE;
  const roundedUnits = (numerator + denominator / TWO) / denominator;

  let convertedFormatted: string;
  if (decimals === 0) {
    convertedFormatted = roundedUnits.toString();
  } else {
    const intPart = roundedUnits / targetScale;
    const fracPart = roundedUnits % targetScale;
    const fracStr = fracPart.toString().padStart(decimals, "0");
    convertedFormatted = `${intPart.toString()}.${fracStr}`;
  }

  const convertedWithCommas = formatDecimalWithCommas(convertedFormatted);

  return {
    amountInStoreCurrency: amount.raw,
    convertedFormatted,
    convertedWithCommas,
    displayLine: `≈ ${convertedWithCommas} ${targetCurrency.symbol} تقريبي`,
    code: targetCurrency.code,
    symbol: targetCurrency.symbol,
  };
}
