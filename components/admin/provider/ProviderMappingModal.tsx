"use client";

import { useEffect, useState } from "react";
import { fetchAdminProductsApi } from "@/lib/api/admin-products";
import {
  AdminProvidersApiError,
  fetchAdminProviderMappingsApi,
  upsertAdminProviderMappingApi,
} from "@/lib/api/admin-providers";
import type { ServiceProvider } from "@/lib/types/admin-provider";
import type { StoreProduct } from "@/lib/types/admin-store";

interface ProviderMappingModalProps {
  provider: ServiceProvider;
  onClose: () => void;
}

export function ProviderMappingModal({
  provider,
  onClose,
}: ProviderMappingModalProps) {
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [mappings, setMappings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchAdminProductsApi(),
      fetchAdminProviderMappingsApi(provider.id),
    ])
      .then(([prodRes, provMappings]) => {
        if (!active) return;
        setProducts(prodRes.products ?? []);
        const map: Record<string, string> = {};
        for (const m of provMappings) {
          map[m.productId] = m.externalProductId;
        }
        setMappings(map);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof AdminProvidersApiError || err instanceof Error
            ? err.message
            : "تعذر تحميل بيانات ربط المنتجات من الخادم."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [provider.id]);

  const handleSaveMapping = async (product: StoreProduct) => {
    setSavingId(product.id);
    setError(null);
    try {
      const extId = (mappings[product.id] ?? "").trim();
      await upsertAdminProviderMappingApi(provider.id, {
        productId: product.id,
        productName: product.name,
        sectionId: product.sectionId,
        externalProductId: extId,
      });
    } catch (err) {
      setError(
        err instanceof AdminProvidersApiError || err instanceof Error
          ? err.message
          : "تعذر حفظ ربط المنتج."
      );
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-container-lowest/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`ربط المنتجات مع ${provider.name}`}
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-surface-container border border-surface-container-highest shadow-2xl overflow-hidden">
        <div className="p-5 border-b border-surface-container-highest/50 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-title-md text-on-surface">
              ربط منتجات المتجر مع: {provider.name}
            </h3>
            <p className="text-[11px] text-secondary">
              حدد المعرف الخارجي (External ID) لكل منتج لتوجيه الطلبات تلقائياً إلى هذا المزود.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-secondary hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {error && (
            <div className="p-3 rounded-xl bg-error-container/30 border border-error/40 text-error text-body-sm font-bold">
              {error}
            </div>
          )}
          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-14 rounded-xl bg-surface-container-low animate-pulse"
                />
              ))}
            </div>
          ) : (
            products.map((product) => {
              const extVal = mappings[product.id] ?? "";
              const isMapped = Boolean(extVal.trim());
              return (
                <div
                  key={product.id}
                  className="p-3.5 rounded-xl bg-surface-container-low border border-surface-container-highest/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-body-md text-on-surface truncate">
                        {product.name}
                      </p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          isMapped
                            ? "bg-tertiary/15 text-tertiary"
                            : "bg-surface-container-high text-secondary"
                        }`}
                      >
                        {isMapped ? "مربوط" : "غير مربوط"}
                      </span>
                    </div>
                    <p className="text-[11px] text-secondary">
                      {product.sku || product.id}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="text"
                      dir="ltr"
                      value={extVal}
                      onChange={(e) =>
                        setMappings((prev) => ({
                          ...prev,
                          [product.id]: e.target.value,
                        }))
                      }
                      placeholder="External ID"
                      className="w-36 h-9 px-2.5 rounded-lg bg-surface-container text-on-surface border border-surface-container-highest font-mono text-[12px]"
                    />
                    <button
                      type="button"
                      disabled={savingId === product.id}
                      onClick={() => handleSaveMapping(product)}
                      className="h-9 px-3 rounded-lg bg-primary-container text-on-primary font-bold text-[12px] cursor-pointer disabled:opacity-50"
                    >
                      {savingId === product.id ? "..." : "حفظ"}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="p-4 bg-surface-container-low border-t border-surface-container-highest/40 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-surface-container-high text-on-surface font-bold text-label-lg cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
}
