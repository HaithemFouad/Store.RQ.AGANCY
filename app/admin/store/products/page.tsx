"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ConfirmArchiveDeleteModal } from "@/components/admin/store/ConfirmArchiveDeleteModal";
import {
  FulfillmentBadge,
  OpeningTypeBadge,
  PricingTypeBadge,
} from "@/components/admin/store/StoreBadges";
import { SafeImage } from "@/components/store/SafeImage";
import {
  formatAdminSinglePriceUsd,
  resolveAdminUsdToEgpRate,
} from "@/lib/utils/admin-pricing";
import {
  AdminProductsApiError,
  bulkUpdateAdminProductsApi,
  deleteOrArchiveAdminProductApi,
  fetchAdminProductsApi,
  toggleAdminProductStatusApi,
} from "@/lib/api/admin-products";
import {
  DEFAULT_PRODUCT_ICON,
  resolveMaterialIconName,
  resolveStoreAssetUrl,
} from "@/lib/api/storefront";
import type {
  ProductFulfillmentType,
  ProductOpeningType,
  StoreProduct,
  StoreSection,
} from "@/lib/types/admin-store";

export default function AdminAllProductsPage() {
  const [sections, setSections] = useState<StoreSection[]>([]);
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [sectionFilter, setSectionFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "hidden">(
    "all"
  );
  const [openingFilter, setOpeningFilter] = useState<
    "all" | ProductOpeningType
  >("all");
  const [fulfillmentFilter, setFulfillmentFilter] = useState<
    "all" | ProductFulfillmentType
  >("all");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [targetProduct, setTargetProduct] = useState<StoreProduct | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [usdToEgpRate, setUsdToEgpRate] = useState<number | null>(null);

  const refreshData = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const [res, rate] = await Promise.all([
        fetchAdminProductsApi(),
        resolveAdminUsdToEgpRate(),
      ]);
      setSections(res.sections);
      setProducts(res.products);
      setUsdToEgpRate(rate);
    } catch (err) {
      setSections([]);
      setProducts([]);
      if (err instanceof AdminProductsApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("تعذر الاتصال بالخادم لتحميل قائمة المنتجات.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const sectionNameMap = useMemo(
    () => new Map(sections.map((s) => [s.id, s.name])),
    [sections]
  );

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (sectionFilter !== "all" && p.sectionId !== sectionFilter) {
        return false;
      }
      if (statusFilter === "active" && !p.isActive) return false;
      if (statusFilter === "hidden" && p.isActive) return false;
      if (openingFilter !== "all" && p.openingType !== openingFilter) {
        return false;
      }
      if (
        fulfillmentFilter !== "all" &&
        p.fulfillment !== fulfillmentFilter
      ) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          (p.nameEn ?? "").toLowerCase().includes(q) ||
          (p.sku ?? "").toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [
    products,
    sectionFilter,
    statusFilter,
    openingFilter,
    fulfillmentFilter,
    search,
  ]);

  const activeCount = useMemo(
    () => products.filter((p) => p.isActive).length,
    [products]
  );
  const hiddenCount = useMemo(
    () => products.filter((p) => !p.isActive).length,
    [products]
  );

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredProducts.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredProducts.map((p) => p.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkAction = async (action: "activate" | "deactivate") => {
    if (selectedIds.length === 0) return;
    setActionError(null);
    try {
      await bulkUpdateAdminProductsApi(selectedIds, action);
      setSelectedIds([]);
      await refreshData();
    } catch (err) {
      setActionError(
        err instanceof AdminProductsApiError
          ? err.message
          : "تعذر تنفيذ التحديث الجماعي للمنتجات عبر الخادم."
      );
    }
  };

  const handleToggleProduct = async (p: StoreProduct) => {
    setActionError(null);
    try {
      await toggleAdminProductStatusApi(p.id, !p.isActive);
      await refreshData();
    } catch (err) {
      setActionError(
        err instanceof AdminProductsApiError
          ? err.message
          : "تعذر تحديث حالة المنتج عبر الخادم."
      );
    }
  };

  const handleConfirmDeleteOrArchive = async () => {
    if (!targetProduct) return;
    setSubmitting(true);
    setActionError(null);
    try {
      await deleteOrArchiveAdminProductApi(targetProduct.id);
      setTargetProduct(null);
      await refreshData();
    } catch (err) {
      setTargetProduct(null);
      setActionError(
        err instanceof AdminProductsApiError
          ? err.message
          : "تعذر حذف أو أرشفة المنتج عبر الخادم."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-bold text-headline-sm text-on-surface">
              إدارة المنتجات
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary-container text-[11px] font-bold">
              جميع منتجات المتجر
            </span>
          </div>
          <p className="text-body-md text-secondary mt-1">
            عرض وإدارة كافة المنتجات والباقات والأسعار وطرق التنفيذ عبر جميع أقسام المتجر من مكان واحد.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/admin/store"
            className="px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface font-bold text-label-md hover:bg-surface-bright"
          >
            إدارة الأقسام
          </Link>
          <Link
            href="/admin/store/products/new"
            className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary font-bold text-label-lg hover:brightness-105 flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            إضافة منتج جديد
          </Link>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-highest/50">
          <p className="text-label-md text-secondary">إجمالي منتجات المتجر</p>
          <p className="text-headline-sm font-bold text-on-surface mt-1">
            {products.length} منتج
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-highest/50">
          <p className="text-label-md text-secondary">منتجات مفعلة للبيع</p>
          <p className="text-headline-sm font-bold text-tertiary mt-1">
            {activeCount} منتج
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-highest/50">
          <p className="text-label-md text-secondary">مسودة / مخفية</p>
          <p className="text-headline-sm font-bold text-primary-container mt-1">
            {hiddenCount} منتج
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="p-3.5 rounded-2xl bg-surface-container-low border border-surface-container-highest/50 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-secondary text-[20px]">
            search
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم المنتج، SKU، أو المعرف..."
            className="w-full h-10 pr-10 pl-3 rounded-xl bg-surface-container text-on-surface text-body-sm placeholder:text-secondary focus:outline-none focus:ring-1 focus:ring-primary-container"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="h-10 px-3 rounded-xl bg-surface-container text-on-surface text-body-sm border border-surface-container-highest"
          >
            <option value="all">كل الأقسام ({sections.length})</option>
            {sections.map((sec) => (
              <option key={sec.id} value={sec.id}>
                {sec.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | "active" | "hidden")
            }
            className="h-10 px-3 rounded-xl bg-surface-container text-on-surface text-body-sm border border-surface-container-highest"
          >
            <option value="all">الحالة: الكل</option>
            <option value="active">مفعل فقط</option>
            <option value="hidden">مخفي / مسودة</option>
          </select>

          <select
            value={openingFilter}
            onChange={(e) =>
              setOpeningFilter(e.target.value as "all" | ProductOpeningType)
            }
            className="h-10 px-3 rounded-xl bg-surface-container text-on-surface text-body-sm border border-surface-container-highest"
          >
            <option value="all">نوع الفتح: الكل</option>
            <option value="packages_page">صفحة باقات</option>
            <option value="direct_modal">نافذة مباشرة</option>
            <option value="server_first">اختيار سيرفر أولاً</option>
            <option value="custom">منتج مخصص</option>
          </select>

          <select
            value={fulfillmentFilter}
            onChange={(e) =>
              setFulfillmentFilter(
                e.target.value as "all" | ProductFulfillmentType
              )
            }
            className="h-10 px-3 rounded-xl bg-surface-container text-on-surface text-body-sm border border-surface-container-highest"
          >
            <option value="all">التنفيذ: الكل</option>
            <option value="auto">فوري تلقائي</option>
            <option value="manual">يدوي</option>
            <option value="api">API</option>
          </select>

          <div className="flex items-center gap-1 bg-surface-container p-1 rounded-xl border border-surface-container-highest/40">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="عرض جدولي"
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === "table"
                  ? "bg-primary-container text-on-primary"
                  : "text-secondary"
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">
                table_rows
              </span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="عرض شبكي"
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === "grid"
                  ? "bg-primary-container text-on-primary"
                  : "text-secondary"
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">
                grid_view
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Bulk Actions */}
      {selectedIds.length > 0 && (
        <div className="p-3 rounded-2xl bg-primary-container/10 border border-primary-container/40 flex flex-wrap items-center justify-between gap-3">
          <p className="text-body-sm font-bold text-primary-container">
            تم تحديد {selectedIds.length} منتجات:
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleBulkAction("activate")}
              className="px-3 py-1.5 rounded-xl bg-tertiary/15 text-tertiary font-bold text-label-md cursor-pointer"
            >
              تفعيل المحدد
            </button>
            <button
              type="button"
              onClick={() => handleBulkAction("deactivate")}
              className="px-3 py-1.5 rounded-xl bg-surface-container-high text-primary-container font-bold text-label-md cursor-pointer"
            >
              إخفاء / تعطيل المحدد
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-3 py-1.5 rounded-xl bg-surface-container text-secondary font-bold text-label-md cursor-pointer"
            >
              إلغاء التحديد
            </button>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {(errorMessage || actionError) && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-error-container/25 border border-error/40 text-error flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-xs font-bold">
            <span className="material-symbols-outlined text-[20px] shrink-0">
              error
            </span>
            <span>{errorMessage || actionError}</span>
          </div>
          {errorMessage && (
            <button
              type="button"
              onClick={() => void refreshData()}
              className="px-4 py-2 rounded-xl bg-error text-on-error font-label-sm text-xs font-bold hover:opacity-90 cursor-pointer shrink-0"
            >
              إعادة المحاولة
            </button>
          )}
        </div>
      )}

      {/* Products List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="h-16 rounded-2xl bg-surface-container-low animate-pulse"
            />
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="p-12 rounded-2xl bg-surface-container-low border border-dashed border-surface-container-highest text-center space-y-3">
          <span className="material-symbols-outlined text-secondary text-[36px]">
            inventory_2
          </span>
          <h3 className="font-bold text-title-md text-on-surface">
            {products.length === 0
              ? "لا توجد منتجات مسجلة في المتجر بعد"
              : "لا توجد منتجات مطابقة للتصفية الحالية"}
          </h3>
          <Link
            href="/admin/store/products/new"
            className="inline-flex px-5 py-2.5 rounded-xl bg-primary-container text-on-primary font-bold text-label-lg"
          >
            + إضافة منتج جديد
          </Link>
        </div>
      ) : viewMode === "table" ? (
        <div className="overflow-x-auto rounded-2xl bg-surface-container-low border border-surface-container-highest/50">
          <table className="w-full text-right text-body-sm min-w-[980px]">
            <thead className="bg-surface-container text-secondary text-[11px] font-bold">
              <tr>
                <th className="py-3 px-3">
                  <input
                    type="checkbox"
                    checked={
                      selectedIds.length > 0 &&
                      selectedIds.length === filteredProducts.length
                    }
                    onChange={toggleSelectAll}
                    aria-label="تحديد الكل"
                    className="accent-primary-container w-4 h-4 cursor-pointer"
                  />
                </th>
                <th className="py-3 px-3">المنتج</th>
                <th className="py-3 px-3">القسم</th>
                <th className="py-3 px-3">نوع الفتح</th>
                <th className="py-3 px-3">التسعير</th>
                <th className="py-3 px-3">التنفيذ والمزود</th>
                <th className="py-3 px-3">الباقات / السعر</th>
                <th className="py-3 px-3">الحالة</th>
                <th className="py-3 px-3">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-highest/40">
              {filteredProducts.map((product) => {
                const countLabel =
                  product.openingType === "server_first"
                    ? `${product.servers?.length ?? 0} سيرفرات`
                    : product.pricingType === "packages"
                      ? `${product.packages?.length ?? 0} باقات`
                      : formatAdminSinglePriceUsd(product, usdToEgpRate);
                return (
                  <tr
                    key={product.id}
                    className="hover:bg-surface-container/40 transition-colors"
                  >
                    <td className="py-3 px-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(product.id)}
                        onChange={() => toggleSelectOne(product.id)}
                        aria-label={`تحديد ${product.name}`}
                        className="accent-primary-container w-4 h-4 cursor-pointer"
                      />
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center text-primary-container shrink-0 overflow-hidden">
                          <SafeImage
                            src={
                              resolveStoreAssetUrl(product.banner) ||
                              resolveStoreAssetUrl(product.logo)
                            }
                            alt={product.name}
                            width={40}
                            height={40}
                            fallbackIcon={resolveMaterialIconName(
                              product.logo,
                              DEFAULT_PRODUCT_ICON
                            )}
                            iconClassName="material-symbols-outlined text-[20px] text-primary-container"
                          />
                        </div>
                        <div>
                          <p className="font-bold text-on-surface">
                            {product.name}
                          </p>
                          <p className="text-[11px] text-secondary">
                            {product.sku ? `كود: ${product.sku}` : product.id}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <Link
                        href={`/admin/store/${product.sectionId}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-high text-secondary hover:text-primary-container text-[11px] font-bold whitespace-nowrap"
                      >
                        {sectionNameMap.get(product.sectionId) ??
                          product.sectionId}
                      </Link>
                    </td>
                    <td className="py-3 px-3">
                      <OpeningTypeBadge type={product.openingType} />
                    </td>
                    <td className="py-3 px-3">
                      <PricingTypeBadge type={product.pricingType} />
                    </td>
                    <td className="py-3 px-3">
                      <div className="space-y-1">
                        <FulfillmentBadge type={product.fulfillment} />
                        {product.providerLabel && (
                          <p className="text-[10px] text-secondary">
                            {product.providerLabel}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-bold text-tertiary whitespace-nowrap">
                      {countLabel}
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={product.isActive}
                        onClick={() => handleToggleProduct(product)}
                        className={`w-10 h-5 rounded-full relative transition-colors cursor-pointer ${
                          product.isActive
                            ? "bg-tertiary"
                            : "bg-surface-container-highest"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 w-4 h-4 rounded-full bg-surface-container-lowest transition-all ${
                            product.isActive ? "left-0.5" : "right-0.5"
                          }`}
                        />
                      </button>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/admin/store/${product.sectionId}/products/${product.id}/edit`}
                          className="px-2.5 py-1.5 rounded-lg bg-surface-container-high text-on-surface hover:text-primary-container text-[11px] font-bold flex items-center gap-1"
                        >
                          <span className="material-symbols-outlined text-[15px]">
                            edit
                          </span>
                          تعديل
                        </Link>
                        <button
                          type="button"
                          onClick={() => setTargetProduct(product)}
                          className="p-1.5 rounded-lg bg-surface-container-high text-secondary hover:text-error cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            delete
                          </span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredProducts.map((product) => (
            <article
              key={product.id}
              className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-highest/50 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center text-primary-container shrink-0 overflow-hidden">
                    <SafeImage
                      src={
                        resolveStoreAssetUrl(product.banner) ||
                        resolveStoreAssetUrl(product.logo)
                      }
                      alt={product.name}
                      width={40}
                      height={40}
                      fallbackIcon={resolveMaterialIconName(
                        product.logo,
                        DEFAULT_PRODUCT_ICON
                      )}
                      iconClassName="material-symbols-outlined text-primary-container"
                    />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-body-md text-on-surface truncate">
                      {product.name}
                    </h3>
                    <p className="text-[11px] text-secondary">
                      {sectionNameMap.get(product.sectionId) ??
                        product.sectionId}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={product.isActive}
                  onClick={() => handleToggleProduct(product)}
                  className={`w-10 h-5 rounded-full relative transition-colors cursor-pointer shrink-0 ${
                    product.isActive
                      ? "bg-tertiary"
                      : "bg-surface-container-highest"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-4 h-4 rounded-full bg-surface-container-lowest transition-all ${
                      product.isActive ? "left-0.5" : "right-0.5"
                    }`}
                  />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <OpeningTypeBadge type={product.openingType} />
                <PricingTypeBadge type={product.pricingType} />
                <FulfillmentBadge type={product.fulfillment} />
              </div>
              <div className="pt-2 border-t border-surface-container-highest/40 flex items-center justify-between">
                <Link
                  href={`/admin/store/${product.sectionId}/products/${product.id}/edit`}
                  className="px-3 py-1.5 rounded-xl bg-primary-container text-on-primary font-bold text-label-md"
                >
                  تعديل المنتج
                </Link>
                <button
                  type="button"
                  onClick={() => setTargetProduct(product)}
                  className="p-2 rounded-xl bg-surface-container-high text-secondary hover:text-error cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[17px]">
                    delete
                  </span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmArchiveDeleteModal
        open={Boolean(targetProduct)}
        entityType="product"
        entityName={targetProduct?.name ?? ""}
        archiveOnly={Boolean(targetProduct?.hasOrders)}
        submitting={submitting}
        onCancel={() => setTargetProduct(null)}
        onConfirm={handleConfirmDeleteOrArchive}
      />
    </div>
  );
}
