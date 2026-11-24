"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  addProviderProductToStoreApi,
  AdminProvidersApiError,
  fetchAllProviderCatalogApi,
  getCachedProviderCatalogApi,
  updateMappingProfitMarginApi,
} from "@/lib/api/admin-providers";
import type {
  CachedProviderCatalogResponse,
  CachedProviderProduct,
  ProviderPricingType,
  ServiceProvider,
} from "@/lib/types/admin-provider";

const PRICING_TYPE_LABELS: Record<ProviderPricingType, string> = {
  UNIT_PRICE: "سعر وحدة",
  FIXED_PACKAGE_PRICE: "باقة ثابتة",
  PER_1000_PRICE: "لكل 1000",
  QUANTITY_BASED_PRICE: "كميات محددة",
  CUSTOM: "تسعير مخصص",
};

interface ProviderCatalogModalProps {
  provider: ServiceProvider;
  initialCatalog?: CachedProviderCatalogResponse | null;
  onClose: () => void;
  onToast: (tone: "success" | "error", text: string) => void;
}

function calcSellPrice(cost: number, marginPct: number): number {
  const safeCost = Number.isFinite(cost) && cost >= 0 ? cost : 0;
  const safeMargin = Number.isFinite(marginPct) && marginPct >= 0 ? marginPct : 0;
  return Math.round(safeCost * (1 + safeMargin / 100) * 100) / 100;
}

function AvailabilityBadge({
  availability,
}: {
  availability: CachedProviderProduct["availability"];
}) {
  if (availability === "available") {
    return (
      <span className="px-2 py-0.5 rounded-full bg-tertiary/15 text-tertiary text-[10px] font-bold">
        متاح
      </span>
    );
  }
  if (availability === "unavailable") {
    return (
      <span className="px-2 py-0.5 rounded-full bg-error-container/40 text-error text-[10px] font-bold">
        غير متاح
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-full bg-surface-container-high text-secondary text-[10px] font-bold">
      غير معروف
    </span>
  );
}

export function ProviderCatalogModal({
  provider,
  initialCatalog = null,
  onClose,
  onToast,
}: ProviderCatalogModalProps) {
  const router = useRouter();
  const [catalog, setCatalog] =
    useState<CachedProviderCatalogResponse | null>(initialCatalog);
  const [loading, setLoading] = useState(!initialCatalog);
  const [fetchingAll, setFetchingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Add-to-store form state
  const [addingProduct, setAddingProduct] =
    useState<CachedProviderProduct | null>(null);
  const [marginInput, setMarginInput] = useState<string>("20");
  const [submittingAdd, setSubmittingAdd] = useState(false);

  // Edit margin state for already-added products
  const [editingMarginId, setEditingMarginId] = useState<string | null>(null);
  const [editMarginValue, setEditMarginValue] = useState<string>("0");
  const [savingMarginId, setSavingMarginId] = useState<string | null>(null);

  const loadCached = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getCachedProviderCatalogApi(provider.id);
      setCatalog(data);
    } catch (err) {
      setError(
        err instanceof AdminProvidersApiError || err instanceof Error
          ? err.message
          : "تعذر تحميل الكتالوج المحفوظ."
      );
    } finally {
      setLoading(false);
    }
  }, [provider.id]);

  useEffect(() => {
    if (!initialCatalog) {
      void loadCached();
    }
  }, [initialCatalog, loadCached]);

  const handleFetchAllProducts = async () => {
    if (fetchingAll) return;
    setFetchingAll(true);
    setError(null);
    try {
      const fresh = await fetchAllProviderCatalogApi(provider.id);
      setCatalog(fresh);
      setSelectedCategoryId("all");
      onToast(
        "success",
        `تم جلب وحفظ ${fresh.products.length} منتجاً من "${provider.name}".`
      );
    } catch (err) {
      const message =
        err instanceof AdminProvidersApiError || err instanceof Error
          ? err.message
          : "تعذر جلب جميع المنتجات من المزود.";
      setError(message);
      onToast("error", message);
    } finally {
      setFetchingAll(false);
    }
  };

  const handleConfirmAddToStore = async () => {
    if (!addingProduct) return;
    const margin = Number(marginInput);
    if (!Number.isFinite(margin) || margin < 0 || margin > 1000) {
      setError("يرجى إدخال نسبة ربح صالحة (0% إلى 1000%).");
      return;
    }

    setSubmittingAdd(true);
    setError(null);
    try {
      await addProviderProductToStoreApi(provider.id, {
        externalProductId: addingProduct.externalId,
        profitMarginPct: margin,
      });
      onToast(
        "success",
        `تمت إضافة "${addingProduct.name}" إلى المتجر بنسبة ربح ${margin}%.`
      );
      setAddingProduct(null);
      await loadCached();
    } catch (err) {
      const message =
        err instanceof AdminProvidersApiError || err instanceof Error
          ? err.message
          : "تعذر إضافة المنتج إلى المتجر.";
      setError(message);
    } finally {
      setSubmittingAdd(false);
    }
  };

  const handleSaveMarginUpdate = async (product: CachedProviderProduct) => {
    if (!product.mappingId) return;
    const margin = Number(editMarginValue);
    if (!Number.isFinite(margin) || margin < 0 || margin > 1000) {
      setError("يرجى إدخال نسبة ربح صالحة (0% إلى 1000%).");
      return;
    }

    setSavingMarginId(product.mappingId);
    setError(null);
    try {
      const updated = await updateMappingProfitMarginApi(
        product.mappingId,
        margin
      );
      setEditingMarginId(null);
      onToast(
        "success",
        `تم تحديث نسبة الربح إلى ${updated.profitMarginPct}% (سعر البيع: ${updated.calculatedSellPrice}).`
      );
      await loadCached();
    } catch (err) {
      const message =
        err instanceof AdminProvidersApiError || err instanceof Error
          ? err.message
          : "تعذر تحديث نسبة الربح.";
      setError(message);
    } finally {
      setSavingMarginId(null);
    }
  };

  const filteredProducts = useMemo(() => {
    if (!catalog) return [];
    const q = searchQuery.trim().toLowerCase();
    return catalog.products.filter((p) => {
      if (selectedCategoryId !== "all" && p.categoryId !== selectedCategoryId) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.externalId.toLowerCase().includes(q) ||
        (p.categoryLabel ?? "").toLowerCase().includes(q)
      );
    });
  }, [catalog, selectedCategoryId, searchQuery]);

  const groupedByCategory = useMemo(() => {
    const groups = new Map<
      string,
      { categoryId: string; categoryLabel: string; items: CachedProviderProduct[] }
    >();
    for (const item of filteredProducts) {
      const catId = item.categoryId || "__other__";
      const catLabel = item.categoryLabel || "منتجات أخرى";
      const existing = groups.get(catId);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.set(catId, {
          categoryId: catId,
          categoryLabel: catLabel,
          items: [item],
        });
      }
    }
    return Array.from(groups.values());
  }, [filteredProducts]);

  const handleOpenInProductForm = (ext: CachedProviderProduct) => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem(
        "rokn_provider_product_prefill",
        JSON.stringify({
          externalId: ext.externalId,
          name: ext.name,
          providerId: provider.id,
          providerName: provider.name,
          categoryId: ext.categoryId,
          categoryLabel: ext.categoryLabel,
          costPrice: ext.costPrice,
          costPriceRaw: ext.costPriceRaw ?? null,
          costPriceEgp: ext.costPriceEgp ?? null,
          costPriceUsd: ext.costPriceUsd ?? null,
          currency: ext.currency,
          pricingType: ext.pricingType,
          allowedQuantities: ext.allowedQuantities ?? [],
          minQuantity: ext.minQuantity ?? null,
          maxQuantity: ext.maxQuantity ?? null,
          minQuantityTotalRaw: ext.minQuantityTotalRaw ?? null,
          minQuantityTotalDisplay: ext.minQuantityTotalDisplay ?? null,
          available: ext.available,
        })
      );
    }
    onClose();
    router.push("/admin/store/products/new?prefill=provider");
  };

  const unavailableLinkedCount = useMemo(() => {
    if (!catalog) return 0;
    return catalog.products.filter(
      (p) => p.addedToStore && p.availability === "unavailable"
    ).length;
  }, [catalog]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-container-lowest/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`كتالوج منتجات ${provider.name}`}
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-surface-container border border-surface-container-highest shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-surface-container-highest/50 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-title-md text-on-surface">
              كتالوج منتجات المزود: {provider.name}
            </h3>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-secondary mt-0.5">
              <span>
                آخر جلب:{" "}
                {catalog?.lastCatalogFetchAt
                  ? new Date(catalog.lastCatalogFetchAt).toLocaleString("ar-EG")
                  : "لم يتم الجلب بعد"}
              </span>
              {catalog?.lastSyncedAt && (
                <span>
                  • آخر مزامنة:{" "}
                  {new Date(catalog.lastSyncedAt).toLocaleString("ar-EG")}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={fetchingAll}
              onClick={() => void handleFetchAllProducts()}
              className="h-9 px-3.5 rounded-xl bg-primary-container text-on-primary font-bold text-[12px] hover:brightness-105 cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              <span
                className={`material-symbols-outlined text-[16px] ${
                  fetchingAll ? "animate-spin" : ""
                }`}
              >
                {fetchingAll ? "sync" : "cloud_download"}
              </span>
              {fetchingAll ? "جاري جلب جميع المنتجات..." : "تحديث الكتالوج من المزود"}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-1.5 rounded-lg text-secondary hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">
                close
              </span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {fetchingAll && (
            <div className="p-3 rounded-xl bg-primary-container/10 border border-primary-container/30 text-primary-container text-body-sm font-bold flex items-center gap-2">
              <span className="material-symbols-outlined animate-spin text-[18px]">
                progress_activity
              </span>
              <span>
                جاري جلب جميع المنتجات وتصنيفها وتخزينها في قاعدة البيانات...
              </span>
            </div>
          )}

          {unavailableLinkedCount > 0 && (
            <div className="p-3 rounded-xl bg-error-container/25 border border-error/40 text-error text-body-sm font-bold flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">
                warning
              </span>
              <span>
                تنبيه: يوجد {unavailableLinkedCount} منتج مضاف للمتجر أصبح غير متاح لدى المزود وتم إيقاف شرائه مؤقتاً.
              </span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-error-container/30 border border-error/40 text-error text-body-sm font-bold">
              {error}
            </div>
          )}

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-16 rounded-xl bg-surface-container-low animate-pulse"
                />
              ))}
            </div>
          ) : !catalog || catalog.products.length === 0 ? (
            <div className="p-10 rounded-2xl bg-surface-container-low border border-dashed border-surface-container-highest text-center space-y-3">
              <span className="material-symbols-outlined text-secondary text-[34px]">
                inventory_2
              </span>
              <p className="font-bold text-body-md text-on-surface">
                لا توجد منتجات محفوظة محلياً لهذا المزود بعد
              </p>
              <p className="text-body-sm text-secondary">
                اضغط على «جلب جميع المنتجات» لجلب الكتالوج وحفظه في قاعدة البيانات.
              </p>
              <button
                type="button"
                disabled={fetchingAll}
                onClick={() => void handleFetchAllProducts()}
                className="h-10 px-4 rounded-xl bg-primary-container text-on-primary font-bold text-label-md cursor-pointer inline-flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[18px]">
                  cloud_download
                </span>
                جلب جميع المنتجات
              </button>
            </div>
          ) : (
            <>
              {/* Dynamic Provider Category Tabs */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId("all")}
                  className={`px-3 py-1.5 rounded-xl text-[12px] font-bold cursor-pointer ${
                    selectedCategoryId === "all"
                      ? "bg-primary-container text-on-primary"
                      : "bg-surface-container-low text-secondary hover:text-on-surface border border-surface-container-highest/60"
                  }`}
                >
                  الكل ({catalog.products.length})
                </button>
                {catalog.categories.map((cat) => (
                  <button
                    key={cat.externalCategoryId}
                    type="button"
                    onClick={() =>
                      setSelectedCategoryId(cat.externalCategoryId)
                    }
                    className={`px-3 py-1.5 rounded-xl text-[12px] font-bold cursor-pointer ${
                      selectedCategoryId === cat.externalCategoryId
                        ? "bg-primary-container text-on-primary"
                        : "bg-surface-container-low text-secondary hover:text-on-surface border border-surface-container-highest/60"
                    }`}
                  >
                    {cat.name} ({cat.productCount})
                  </button>
                ))}
              </div>

              {/* Search by Name or External ID */}
              <div className="relative">
                <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-secondary text-[18px]">
                  search
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث باسم المنتج أو Product ID..."
                  className="w-full h-10 pr-10 pl-3 rounded-xl bg-surface-container-low text-on-surface text-body-sm border border-surface-container-highest"
                />
              </div>

              {/* Add-to-Store Inline Form */}
              {addingProduct && (
                <div className="p-4 rounded-2xl bg-primary-container/10 border border-primary-container/40 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-title-sm text-on-surface">
                      إضافة منتج إلى المتجر
                    </h4>
                    <button
                      type="button"
                      onClick={() => setAddingProduct(null)}
                      className="text-secondary hover:text-on-surface text-xs font-bold cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-body-sm">
                    <div>
                      <p className="text-[11px] text-secondary">اسم المنتج</p>
                      <p className="font-bold text-on-surface">
                        {addingProduct.name}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-secondary">القسم الأصلي</p>
                      <p className="font-bold text-on-surface">
                        {addingProduct.categoryLabel}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-secondary">معرف المزود</p>
                      <p dir="ltr" className="font-mono text-on-surface text-right">
                        {addingProduct.externalId}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-secondary">سعر التكلفة</p>
                      <p
                        dir="ltr"
                        className="font-bold text-primary-container font-mono text-right"
                      >
                        {addingProduct.costPriceRaw ?? addingProduct.costPrice}{" "}
                        {addingProduct.currency ?? "غير محددة"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-secondary">الحد الأدنى للكمية</p>
                      <p className="font-bold text-on-surface font-mono">
                        {addingProduct.minQuantity ?? 1}
                        {addingProduct.maxQuantity
                          ? ` - ${addingProduct.maxQuantity}`
                          : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-end gap-3 pt-1">
                    <div className="w-44">
                      <label className="block text-[11px] font-bold text-on-surface mb-1">
                        نسبة الربح %
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={1000}
                        step="0.5"
                        dir="ltr"
                        value={marginInput}
                        onChange={(e) => setMarginInput(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest font-mono"
                      />
                    </div>

                    <div className="px-3.5 py-2 rounded-xl bg-surface-container border border-surface-container-highest">
                      <p className="text-[10px] text-secondary">
                        سعر البيع المحسوب
                      </p>
                      <p className="font-bold text-primary-container font-mono">
                        {calcSellPrice(
                          addingProduct.costPrice,
                          Number(marginInput)
                        )}{" "}
                        {addingProduct.currency}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={submittingAdd}
                      onClick={() => void handleConfirmAddToStore()}
                      className="h-10 px-5 rounded-xl bg-primary-container text-on-primary font-bold text-label-md hover:brightness-105 cursor-pointer disabled:opacity-50"
                    >
                      {submittingAdd ? "جاري الحفظ..." : "تأكيد الإضافة السريعة"}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenInProductForm(addingProduct)}
                      className="h-10 px-4 rounded-xl bg-surface-container-high text-on-surface hover:text-primary-container border border-surface-container-highest font-bold text-label-md cursor-pointer flex items-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        open_in_new
                      </span>
                      فتح في صفحة إضافة منتج
                    </button>
                  </div>
                </div>
              )}

              {/* Products Grouped by Provider Sections/Categories */}
              <div className="space-y-5">
                {groupedByCategory.map((group) => (
                  <div key={group.categoryId} className="space-y-2.5">
                    <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-surface-container-high/70 border border-surface-container-highest/60">
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-[18px] text-primary-container">
                          folder_open
                        </span>
                        <h4 className="font-bold text-body-sm text-on-surface">
                          قسم: {group.categoryLabel}
                        </h4>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-surface-container text-secondary text-[11px] font-bold">
                        {group.items.length} منتج
                      </span>
                    </div>

                    <div className="space-y-2">
                      {group.items.map((ext) => {
                        const isEditingThis =
                          editingMarginId !== null &&
                          editingMarginId === ext.mappingId;
                        return (
                          <div
                            key={ext.externalId}
                            className="p-3.5 rounded-xl bg-surface-container-low border border-surface-container-highest/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="font-bold text-body-sm text-on-surface">
                                  {ext.name}
                                </p>
                                <span className="px-2 py-0.5 rounded bg-surface-container-high text-secondary text-[10px] font-bold">
                                  {ext.categoryLabel}
                                </span>
                                <AvailabilityBadge availability={ext.availability} />
                                {ext.pricingType && (
                                  <span className="px-2 py-0.5 rounded bg-surface-container-highest text-primary-container text-[10px] font-bold">
                                    {PRICING_TYPE_LABELS[ext.pricingType] ??
                                      ext.pricingType}
                                  </span>
                                )}
                                {ext.pricingStatus === "needs_review" && (
                                  <span className="px-2 py-0.5 rounded-full bg-error-container/30 text-error text-[10px] font-bold">
                                    يحتاج مراجعة
                                  </span>
                                )}
                                {ext.addedToStore && (
                                  <span className="px-2 py-0.5 rounded-full bg-primary-container/15 text-primary-container text-[10px] font-bold">
                                    مضاف للمتجر
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-secondary">
                                <span>
                                  سعر الوحدة الأصلي:{" "}
                                  <strong
                                    dir="ltr"
                                    className="text-primary-container font-mono"
                                  >
                                    {ext.costPriceRaw ?? ext.costPrice}{" "}
                                    {ext.currency ?? "غير محددة"}
                                  </strong>
                                </span>
                                {ext.pricingType === "FIXED_PACKAGE_PRICE" ? (
                                  <span>• باقة ثابتة</span>
                                ) : ext.allowedQuantities &&
                                  ext.allowedQuantities.length > 0 ? (
                                  <span>
                                    • كميات مسموحة:{" "}
                                    <strong className="text-on-surface font-mono">
                                      {ext.allowedQuantities
                                        .slice(0, 3)
                                        .join(", ")}
                                      {ext.allowedQuantities.length > 3
                                        ? ` (+${ext.allowedQuantities.length - 3})`
                                        : ""}
                                    </strong>
                                  </span>
                                ) : (
                                  <span>
                                    • الحد الأدنى:{" "}
                                    <strong className="text-on-surface font-mono">
                                      {ext.minQuantity ?? 1}
                                    </strong>
                                    {ext.maxQuantity ? (
                                      <>
                                        {" "}
                                        (الأقصى:{" "}
                                        <strong className="text-on-surface font-mono">
                                          {ext.maxQuantity}
                                        </strong>
                                        )
                                      </>
                                    ) : null}
                                  </span>
                                )}
                                <span>
                                  • ID:{" "}
                                  <span className="font-mono">
                                    {ext.externalId}
                                  </span>
                                </span>
                                {ext.addedToStore &&
                                  ext.profitMarginPct !== null && (
                                    <span>
                                      • ربح:{" "}
                                      <strong className="text-on-surface">
                                        {ext.profitMarginPct}%
                                      </strong>{" "}
                                      • سعر البيع:{" "}
                                      <strong className="text-primary-container">
                                        {ext.calculatedSellPrice} {ext.currency}
                                      </strong>
                                    </span>
                                  )}
                              </div>

                              {ext.minQuantityTotalRaw && ext.currency && (
                                <div className="flex flex-wrap items-center gap-2 text-[11px] text-secondary">
                                  <span>
                                    {ext.pricingType === "FIXED_PACKAGE_PRICE"
                                      ? "تكلفة الباقة: "
                                      : `التكلفة عند الحد الأدنى (${(ext.minQuantityForCalc ?? 1).toLocaleString("en-US")}): `}
                                    <strong
                                      dir="ltr"
                                      className="text-on-surface font-mono"
                                    >
                                      {ext.minQuantityTotalRaw} {ext.currency}
                                    </strong>
                                  </span>
                                  {ext.minQuantityTotalDisplay && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary-container/15 border border-primary-container/30 text-primary-container font-bold">
                                      <span>السعر المختصر:</span>
                                      <span dir="ltr" className="font-mono">
                                        {ext.minQuantityTotalDisplay}
                                      </span>
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {ext.addedToStore && ext.mappingId ? (
                                isEditingThis ? (
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="number"
                                      min={0}
                                      max={1000}
                                      step="0.5"
                                      dir="ltr"
                                      value={editMarginValue}
                                      onChange={(e) =>
                                        setEditMarginValue(e.target.value)
                                      }
                                      className="w-20 h-9 px-2 rounded-lg bg-surface-container text-on-surface border border-surface-container-highest font-mono text-xs"
                                    />
                                    <button
                                      type="button"
                                      disabled={
                                        savingMarginId === ext.mappingId
                                      }
                                      onClick={() =>
                                        void handleSaveMarginUpdate(ext)
                                      }
                                      className="h-9 px-3 rounded-lg bg-tertiary text-on-tertiary font-bold text-[12px] cursor-pointer disabled:opacity-50"
                                    >
                                      {savingMarginId === ext.mappingId
                                        ? "..."
                                        : "حفظ"}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingMarginId(null)}
                                      className="h-9 px-2.5 rounded-lg bg-surface-container-high text-secondary font-bold text-[12px] cursor-pointer"
                                    >
                                      إلغاء
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingMarginId(ext.mappingId);
                                      setEditMarginValue(
                                        String(ext.profitMarginPct ?? 0)
                                      );
                                    }}
                                    className="h-9 px-3 rounded-xl bg-surface-container-high text-on-surface hover:text-primary-container font-bold text-[12px] cursor-pointer flex items-center gap-1"
                                  >
                                    <span className="material-symbols-outlined text-[15px]">
                                      percent
                                    </span>
                                    تعديل الربح
                                  </button>
                                )
                              ) : (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenInProductForm(ext)}
                                    title="فتح في صفحة إضافة منتج بكامل البيانات"
                                    className="h-9 px-3 rounded-xl bg-surface-container-high text-on-surface hover:text-primary-container border border-surface-container-highest font-bold text-[12px] cursor-pointer flex items-center gap-1"
                                  >
                                    <span className="material-symbols-outlined text-[15px]">
                                      edit_note
                                    </span>
                                    إضافة وتعديل
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAddingProduct(ext);
                                      setMarginInput("20");
                                      setError(null);
                                    }}
                                    className="h-9 px-3.5 rounded-xl bg-primary-container text-on-primary font-bold text-[12px] hover:brightness-105 cursor-pointer flex items-center gap-1"
                                  >
                                    <span className="material-symbols-outlined text-[16px]">
                                      add
                                    </span>
                                    إضافة للمتجر
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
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
