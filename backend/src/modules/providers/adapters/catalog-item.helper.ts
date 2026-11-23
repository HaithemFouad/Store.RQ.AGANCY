import type { ProviderCatalogProduct } from './provider-adapter.interface';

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

/**
 * Normalizes a raw product object from external provider APIs (Top1Store, BrandOneCard, SMM v2, Custom REST).
 * Extracts category, price(s), currency, min/max quantity, availability, and params uniformly.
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

  // Prices & Multi-currency extraction
  const secondaryPrices: Record<string, number> = {};
  const egpPrice =
    toFiniteNumber(obj.price_egp) ??
    toFiniteNumber(obj.egp_price) ??
    toFiniteNumber(obj.priceEgp);
  const usdPrice =
    toFiniteNumber(obj.price_usd) ??
    toFiniteNumber(obj.usd_price) ??
    toFiniteNumber(obj.priceUsd);

  if (egpPrice !== undefined && egpPrice >= 0) {
    secondaryPrices.EGP = egpPrice;
  }
  if (usdPrice !== undefined && usdPrice >= 0) {
    secondaryPrices.USD = usdPrice;
  }

  if (obj.prices && typeof obj.prices === 'object' && !Array.isArray(obj.prices)) {
    for (const [k, v] of Object.entries(obj.prices as Record<string, unknown>)) {
      const n = toFiniteNumber(v);
      if (n !== undefined && n >= 0) {
        secondaryPrices[k.trim().toUpperCase()] = n;
      }
    }
  }

  const rawCurrency =
    extractString(obj.currency)?.toUpperCase() ??
    extractString(obj.currency_code)?.toUpperCase() ??
    (egpPrice !== undefined && usdPrice === undefined
      ? 'EGP'
      : usdPrice !== undefined && egpPrice === undefined
        ? 'USD'
        : undefined);

  const primaryPrice =
    toFiniteNumber(obj.price) ??
    toFiniteNumber(obj.rate) ??
    toFiniteNumber(obj.cost) ??
    toFiniteNumber(obj.amount) ??
    (rawCurrency === 'USD' ? usdPrice : undefined) ??
    egpPrice ??
    usdPrice;

  if (primaryPrice !== undefined && rawCurrency) {
    secondaryPrices[rawCurrency] = primaryPrice;
  }

  // Min / Max quantity extraction
  const qtyValuesObj =
    obj.qty_values &&
    typeof obj.qty_values === 'object' &&
    !Array.isArray(obj.qty_values)
      ? (obj.qty_values as Record<string, unknown>)
      : null;

  const minQuantity =
    toPositiveInt(obj.min) ??
    toPositiveInt(obj.min_qty) ??
    toPositiveInt(obj.minQuantity) ??
    toPositiveInt(obj.min_quantity) ??
    toPositiveInt(obj.min_order) ??
    toPositiveInt(obj.minimum) ??
    toPositiveInt(obj.qty_min) ??
    toPositiveInt(qtyValuesObj?.min);

  const maxQuantity =
    toPositiveInt(obj.max) ??
    toPositiveInt(obj.max_qty) ??
    toPositiveInt(obj.maxQuantity) ??
    toPositiveInt(obj.max_quantity) ??
    toPositiveInt(obj.max_order) ??
    toPositiveInt(obj.maximum) ??
    toPositiveInt(obj.qty_max) ??
    toPositiveInt(qtyValuesObj?.max);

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
      ? obj.fields.map((f) =>
          typeof f === 'object' && f !== null
            ? String((f as Record<string, unknown>).name ?? (f as Record<string, unknown>).key ?? '')
            : String(f),
        ).filter(Boolean)
      : undefined;

  return {
    externalId,
    name,
    categoryId,
    categoryLabel,
    price: primaryPrice,
    currency: rawCurrency,
    secondaryPrices:
      Object.keys(secondaryPrices).length > 0 ? secondaryPrices : undefined,
    minQuantity,
    maxQuantity,
    available: availability !== 'unavailable',
    availability,
    params,
    raw: obj,
  };
}
