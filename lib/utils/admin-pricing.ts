import { fetchUsdEgpReferenceRateApi } from "@/lib/api/admin-currencies";
import { fetchPublicStoreCurrenciesApi } from "@/lib/api/storefront";
import type { StoreProduct } from "@/lib/types/admin-store";

export async function resolveAdminUsdToEgpRate(): Promise<number | null> {
  try {
    const ref = await fetchUsdEgpReferenceRateApi();
    const parsed = Number(ref?.rate);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  } catch {
    // fallback below
  }
  try {
    const curr = await fetchPublicStoreCurrenciesApi();
    const parsed = Number(curr.storeCurrency?.ratePerUsd);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export function formatAdminSinglePriceUsd(
  product: Pick<StoreProduct, "singlePrice" | "fields">,
  usdToEgpRate: number | null
): string {
  const unitSellEgp = product.singlePrice?.sellPrice ?? 0;
  const qtyMin = product.fields?.find((f) => f.kind === "quantity")?.min;
  const minQty = typeof qtyMin === "number" && qtyMin >= 1 ? qtyMin : 1;
  const totalEgp = unitSellEgp * minQty;

  if (usdToEgpRate && usdToEgpRate > 0) {
    const usdVal = totalEgp / usdToEgpRate;
    const decimals = usdVal > 0 && usdVal < 0.01 ? 6 : 3;
    return `${Number(usdVal.toFixed(decimals))} $`;
  }

  return `${Number(totalEgp.toFixed(2))} ج.م`;
}
