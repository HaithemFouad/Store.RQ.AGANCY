import {
  normalizeDecimalInput,
  type ProviderPricingMode,
  type ProviderPricingStatus,
  type ProviderPricingType,
  type ProviderQuantityMode,
} from '../../../common/utils/provider-pricing-decimal.util';
import type {
  ProviderAdapterContext,
  ProviderCatalogProduct,
} from './provider-adapter.interface';

function toFiniteNumber(val: unknown): number | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const num = Number(val);
  return Number.isFinite(num) ? num : undefined;
}

function toPositiveInt(val: unknown): number | null {
  const num = toFiniteNumber(val);
  if (num === undefined || num <= 0) return null;
  return Math.floor(num);
}

function extractString(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return trimmed || undefined;
}

function extractAllowedQuantities(rawQtyValues: unknown): number[] {
  if (!Array.isArray(rawQtyValues)) return [];
  const nums: number[] = [];
  for (const entry of rawQtyValues) {
    const n = toPositiveInt(entry);
    if (n !== null && !nums.includes(n)) {
      nums.push(n);
    }
  }
  return nums.sort((a, b) => a - b);
}

/**
 * Resolves pricingType, quantityMode, sourceCurrency, and pricingStatus uniformly
 * using: (1) explicit product raw fields, (2) Provider Default config, without guessing unknown currencies.
 */
export function resolveCatalogItemPricing(
  item: ProviderCatalogProduct,
  options?: {
    ctx?: ProviderAdapterContext;
    adapterDefaultCurrency?: string | null;
    adapterDefaultPricingMode?: ProviderPricingMode;
  },
): {
  currency: string | null;
  pricingType: ProviderPricingType;
  quantityMode: ProviderQuantityMode;
  pricingStatus: ProviderPricingStatus;
} {
  const rawObj =
    item.raw && typeof item.raw === 'object'
      ? (item.raw as Record<string, unknown>)
      : {};

  // 1. Source currency: explicit item.currency -> provider DB default -> adapter default -> null (needs_review)
  const resolvedCurrency =
    item.currency?.trim().toUpperCase() ||
    options?.ctx?.defaultSourceCurrency?.trim().toUpperCase() ||
    options?.adapterDefaultCurrency?.trim().toUpperCase() ||
    null;

  // 2. Pricing mode & quantity mode
  const providerMode =
    options?.ctx?.defaultPricingMode &&
    options.ctx.defaultPricingMode !== 'AUTO_FROM_PRODUCT'
      ? options.ctx.defaultPricingMode
      : options?.adapterDefaultPricingMode &&
          options.adapterDefaultPricingMode !== 'AUTO_FROM_PRODUCT'
        ? options.adapterDefaultPricingMode
        : 'AUTO_FROM_PRODUCT';

  let pricingType: ProviderPricingType = item.pricingType ?? 'FIXED_PACKAGE_PRICE';
  let quantityMode: ProviderQuantityMode = item.quantityMode ?? 'none';

  if (providerMode !== 'AUTO_FROM_PRODUCT') {
    pricingType = providerMode;
    if (
      item.allowedQuantities &&
      item.allowedQuantities.length > 0
    ) {
      quantityMode = 'fixed_options';
    } else if (
      item.minQuantity !== null &&
      item.minQuantity !== undefined
    ) {
      quantityMode = 'range';
    } else if (pricingType === 'FIXED_PACKAGE_PRICE') {
      quantityMode = 'package';
    }
  } else if (!item.pricingType) {
    const rawProductType = String(rawObj.product_type ?? '')
      .trim()
      .toLowerCase();

    if (
      rawProductType === 'specificpackage' ||
      (item.allowedQuantities && item.allowedQuantities.length > 0)
    ) {
      pricingType = 'QUANTITY_BASED_PRICE';
      quantityMode = 'fixed_options';
    } else if (rawProductType === 'package') {
      pricingType = 'FIXED_PACKAGE_PRICE';
      quantityMode = 'package';
    } else if (
      rawProductType === 'amount' ||
      (item.minQuantity !== null && item.minQuantity !== undefined)
    ) {
      pricingType = 'UNIT_PRICE';
      quantityMode = 'range';
    } else {
      pricingType = 'FIXED_PACKAGE_PRICE';
      quantityMode = 'package';
    }
  }

  const hasValidPrice =
    item.costPriceRaw !== null &&
    item.costPriceRaw !== undefined &&
    item.price !== undefined &&
    Number.isFinite(item.price) &&
    item.price > 0;

  const pricingStatus: ProviderPricingStatus =
    resolvedCurrency && hasValidPrice ? 'resolved' : 'needs_review';

  return {
    currency: resolvedCurrency,
    pricingType,
    quantityMode,
    pricingStatus,
  };
}

/**
 * Normalizes a raw product object from external provider APIs.
 * Preserves exact decimal strings (`costPriceRaw`), separates local display conversion values
 * from primary billing currency, and extracts allowedQuantities / min / max uniformly.
 */
export function normalizeRawProviderCatalogItem(
  rawItem: unknown,
): ProviderCatalogProduct {
  const obj = (rawItem && typeof rawItem === 'object' ? rawItem : {}) as Record<
    string,
    unknown
  >;

  const externalId = String(
    obj.id ?? obj.product_id ?? obj.service ?? obj.service_id ?? '',
  ).trim();
  const name = String(obj.name ?? obj.title ?? obj.service_name ?? '').trim();

  // Category extraction (supports flat fields or nested category object)
  const categoryObj =
    obj.category && typeof obj.category === 'object' && !Array.isArray(obj.category)
      ? (obj.category as Record<string, unknown>)
      : null;

  const rawCatId =
    obj.category_id ??
    obj.cat_id ??
    obj.group_id ??
    obj.section_id ??
    obj.parent_id ??
    categoryObj?.id ??
    categoryObj?.category_id;
  const categoryId =
    rawCatId !== undefined && rawCatId !== null && String(rawCatId).trim() !== ''
      ? String(rawCatId).trim()
      : undefined;

  const categoryLabel =
    extractString(obj.category_name) ??
    extractString(obj.category_title) ??
    extractString(obj.categoryName) ??
    extractString(obj.group_name) ??
    extractString(obj.section_name) ??
    extractString(categoryObj?.name) ??
    extractString(categoryObj?.title) ??
    (typeof obj.category === 'string' ? extractString(obj.category) : undefined) ??
    extractString(obj.type);

  // Prices & Multi-currency extraction (keep exact decimal strings!)
  const secondaryPrices: Record<string, number> = {};
  const localDisplayPrices: Record<string, string> = {};

  const egpRaw = normalizeDecimalInput(
    (obj.price_egp ?? obj.egp_price ?? obj.priceEgp) as string | number | undefined,
  );
  const usdRaw = normalizeDecimalInput(
    (obj.price_usd ?? obj.usd_price ?? obj.priceUsd) as string | number | undefined,
  );

  if (egpRaw !== null) {
    secondaryPrices.EGP = Number(egpRaw);
    localDisplayPrices.EGP = egpRaw;
  }
  if (usdRaw !== null) {
    secondaryPrices.USD = Number(usdRaw);
    localDisplayPrices.USD = usdRaw;
  }

  if (obj.prices && typeof obj.prices === 'object' && !Array.isArray(obj.prices)) {
    for (const [k, v] of Object.entries(obj.prices as Record<string, unknown>)) {
      const dec = normalizeDecimalInput(v as string | number | undefined);
      if (dec !== null) {
        const code = k.trim().toUpperCase();
        secondaryPrices[code] = Number(dec);
        localDisplayPrices[code] = dec;
      }
    }
  }

  const rawCurrency =
    extractString(obj.currency)?.toUpperCase() ??
    extractString(obj.currency_code)?.toUpperCase() ??
    (egpRaw !== null && usdRaw === null
      ? 'EGP'
      : usdRaw !== null && egpRaw === null
        ? 'USD'
        : undefined);

  const rawPrimaryInput =
    obj.price ??
    obj.rate ??
    obj.cost ??
    obj.amount ??
    (rawCurrency === 'USD' ? obj.price_usd ?? obj.usd_price : undefined) ??
    obj.price_egp ??
    obj.egp_price ??
    obj.price_usd ??
    obj.usd_price;

  const costPriceRaw = normalizeDecimalInput(
    rawPrimaryInput as string | number | undefined,
  );
  const primaryPrice = costPriceRaw !== null ? Number(costPriceRaw) : undefined;

  if (primaryPrice !== undefined && rawCurrency) {
    secondaryPrices[rawCurrency] = primaryPrice;
  }

  // Min / Max / Discrete Allowed Quantities extraction
  const allowedQuantities = extractAllowedQuantities(obj.qty_values);
  const qtyValuesObj =
    obj.qty_values &&
    typeof obj.qty_values === 'object' &&
    !Array.isArray(obj.qty_values)
      ? (obj.qty_values as Record<string, unknown>)
      : null;

  const minQuantity =
    allowedQuantities.length > 0
      ? allowedQuantities[0]
      : (toPositiveInt(obj.min) ??
          toPositiveInt(obj.min_qty) ??
          toPositiveInt(obj.minQuantity) ??
          toPositiveInt(obj.min_quantity) ??
          toPositiveInt(obj.min_order) ??
          toPositiveInt(obj.minimum) ??
          toPositiveInt(obj.qty_min) ??
          toPositiveInt(qtyValuesObj?.min));

  const maxQuantity =
    allowedQuantities.length > 0
      ? allowedQuantities[allowedQuantities.length - 1]
      : (toPositiveInt(obj.max) ??
          toPositiveInt(obj.max_qty) ??
          toPositiveInt(obj.maxQuantity) ??
          toPositiveInt(obj.max_quantity) ??
          toPositiveInt(obj.max_order) ??
          toPositiveInt(obj.maximum) ??
          toPositiveInt(obj.qty_max) ??
          toPositiveInt(qtyValuesObj?.max));

  // Availability extraction
  let availability: 'available' | 'unavailable' | 'unknown' = 'unknown';
  if (obj.available !== undefined) {
    availability = obj.available ? 'available' : 'unavailable';
  } else if (obj.in_stock !== undefined) {
    availability = obj.in_stock ? 'available' : 'unavailable';
  } else if (obj.is_active !== undefined) {
    availability = obj.is_active ? 'available' : 'unavailable';
  } else if (obj.status !== undefined) {
    const s = String(obj.status).trim().toLowerCase();
    if (
      ['inactive', 'unavailable', 'disabled', 'out_of_stock', 'false', '0'].includes(s)
    ) {
      availability = 'unavailable';
    } else if (
      ['active', 'available', 'enabled', 'in_stock', 'true', '1'].includes(s)
    ) {
      availability = 'available';
    }
  }

  const params = Array.isArray(obj.params)
    ? obj.params.map((p) => String(p))
    : Array.isArray(obj.fields)
      ? obj.fields
          .map((f) =>
            typeof f === 'object' && f !== null
              ? String(
                  (f as Record<string, unknown>).name ??
                    (f as Record<string, unknown>).key ??
                    '',
                )
              : String(f),
          )
          .filter(Boolean)
      : undefined;

  return {
    externalId,
    name,
    categoryId,
    categoryLabel,
    price: primaryPrice,
    costPriceRaw,
    currency: rawCurrency,
    allowedQuantities:
      allowedQuantities.length > 0 ? allowedQuantities : undefined,
    secondaryPrices:
      Object.keys(secondaryPrices).length > 0 ? secondaryPrices : undefined,
    localDisplayPrices:
      Object.keys(localDisplayPrices).length > 0
        ? localDisplayPrices
        : undefined,
    minQuantity,
    maxQuantity,
    available: availability !== 'unavailable',
    availability,
    params,
    raw: obj,
  };
}
