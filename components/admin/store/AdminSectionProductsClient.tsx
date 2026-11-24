"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { notFound } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ConfirmArchiveDeleteModal } from "@/components/admin/store/ConfirmArchiveDeleteModal";
import {
  FulfillmentBadge,
  OpeningTypeBadge,
  PricingTypeBadge,
  SectionStatusBadge,
} from "@/components/admin/store/StoreBadges";
import { SafeImage } from "@/components/store/SafeImage";
import {
  formatAdminSinglePriceUsd,
  resolveAdminUsdToEgpRate,
} from "@/lib/utils/admin-pricing";
import { fetchAdminCategoryByIdApi } from "@/lib/api/admin-categories";
import {
  bulkUpdateAdminProductsApi,
  deleteOrArchiveAdminProductApi,
  fetchAdminSectionProductsApi,
  toggleAdminProductStatusApi,
} from "@/lib/api/admin-products";
import {
  resolveMaterialIconName,
  resolveStoreAssetUrl,
} from "@/lib/api/storefront";
import type {
  ProductFulfillmentType,
  ProductOpeningType,
  StoreProduct,
  StoreSection,
} from "@/lib/types/admin-store";

export function AdminSectionProductsClient({
  sectionId,
}: {
  sectionId: string;
}) {
  const queryClient = useQueryClient();
  const [section, setSection] = useState<StoreSection | null | undefined>(
    undefined
  );
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [demoMode, setDemoMode] = useState<"default" | "loading" | "empty">(
    "default"
  );

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "available" | "unavailable" | "hidden" | "archived"
  >("all");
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

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sec, prods, rate] = await Promise.all([
        fetchAdminCategoryByIdApi(sectionId),
        fetchAdminSectionProductsApi(sectionId),
        resolveAdminUsdToEgpRate(),
      ]);
      setSection(sec);
      setProducts(prods);
      setUsdToEgpRate(rate);
    } finally {
      setLoading(false);
    }
  }, [sectionId]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchAdminCategoryByIdApi(sectionId),
      fetchAdminSectionProductsApi(sectionId),
      resolveAdminUsdToEgpRate(),
    ])
      .then(([sec, prods, rate]) => {
        if (active) {
          setSection(sec);
          setProducts(prods);
          setUsdToEgpRate(rate);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sectionId]);

  if (section === null) {
    notFound();
  }

  const filteredProducts = useMemo(() => {
    if (demoMode === "empty") return [];
    return products.filter((p) => {
      const visible = p.isVisible ?? p.isActive;
      if (
        statusFilter === "available" &&
        (p.isArchived || !visible || !p.isActive)
      ) {
        return false;
      }
      if (
        statusFilter === "unavailable" &&
        (p.isArchived || !visible || p.isActive)
      ) {
        return false;
      }
      if (statusFilter === "hidden" && (p.isArchived || visible)) {
        return false;
      }
      if (statusFilter === "archived" && !p.isArchived) {
        return false;
      }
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
          (p.sku ?? "").toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [
    products,
    statusFilter,
    openingFilter,
    fulfillmentFilter,
    search,
    demoMode,
  ]);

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

  const handleBulkAction = async (
    action: "activate" | "deactivate" | "show" | "hide"
  ) => {
    if (selectedIds.length === 0) return;
    await bulkUpdateAdminProductsApi(selectedIds, action);
    setSelectedIds([]);
    await loadData();
    await queryClient.invalidateQueries({ queryKey: ["storefront"] });
  };

  const handleToggleProduct = async (p: StoreProduct) => {
    await toggleAdminProductStatusApi(p.id, !p.isActive);
    await loadData();
    await queryClient.invalidateQueries({ queryKey: ["storefront"] });
  };

  const handleToggleProductVisibility = async (p: StoreProduct) => {
    const currentVisible = p.isVisible ?? p.isActive;
    await toggleAdminProductStatusApi(p.id, p.isActive, !currentVisible);
    await loadData();
    await queryClient.invalidateQueries({ queryKey: ["storefront"] });
  };

  const handleConfirmDeleteOrArchive = async () => {
    if (!targetProduct) return;
    setSubmitting(true);
    try {
      await deleteOrArchiveAdminProductApi(targetProduct.id);
      setTargetProduct(null);
      await loadData();
      await queryClient.invalidateQueries({ queryKey: ["storefront"] });
    } finally {
      setSubmitting(false);
    }
  };

  const isLoadingView =
    loading || demoMode === "loading" || section === undefined;
  const activeCount = products.filter(
    (p) => !p.isArchived && (p.isVisible ?? p.isActive) && p.isActive
  ).length;
  const hiddenCount = products.filter(
    (p) => !p.isArchived && !(p.isVisible ?? p.isActive)
  ).length;

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl bg-surface-container-low border border-surface-container-highest/50 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-label-md text-secondary">
            <Link href="/admin" className="hover:text-on-surface">
              لوحة التحكم
            </Link>
            <span>/</span>
            <Link href="/admin/store" className="hover:text-on-surface">
              المتجر
            </Link>
            <span>/</span>
            <span className="text-primary-container font-bold">
              {section?.name ?? "..."}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-bold text-headline-sm text-on-surface">
              {section?.name ?? "جاري التحميل..."}
            </h1>
            {section && (
              <SectionStatusBadge
                isActive={section.isActive}
                isArchived={section.isArchived}
              />
            )}
          </div>
          <p className="text-body-sm text-secondary max-w-2xl">
            {section?.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/admin/store"
            className="px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface font-bold text-label-md hover:bg-surface-bright flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[18px]">
              arrow_forward
            </span>
            العودة للأقسام
          </Link>
          <Link
            href={`/admin/store/products/new?sectionId=${sectionId}`}
            className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary font-bold text-label-lg hover:brightness-105 flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            إضافة منتج جديد
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-highest/50">
          <p className="text-label-md text-secondary">إجمالي المنتجات</p>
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

      <div className="p-3.5 rounded-2xl bg-surface-container-low border border-surface-container-highest/50 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-secondary text-[20px]">
            search
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث عن منتج أو SKU..."
            className="w-full h-10 pr-10 pl-3 rounded-xl bg-surface-container text-on-surface text-body-sm placeholder:text-secondary focus:outline-none focus:ring-1 focus:ring-primary-container"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value as
                  | "all"
                  | "available"
                  | "unavailable"
                  | "hidden"
                  | "archived"
              )
            }
            className="h-10 px-3 rounded-xl bg-surface-container text-on-surface text-body-sm border border-surface-container-highest"
          >
            <option value="all">الكل</option>
            <option value="available">متاح</option>
            <option value="unavailable">غير متاح</option>
            <option value="hidden">مخفي</option>
            <option value="archived">مؤرشف</option>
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
            <option value="all">طريقة التنفيذ: الكل</option>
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

      {selectedIds.length > 0 && (
        <div className="p-3 rounded-2xl bg-primary-container/10 border border-primary-container/40 flex flex-wrap items-center justify-between gap-3">
          <p className="text-body-sm font-bold text-primary-container">
            تم تحديد {selectedIds.length} منتجات — تطبيق عمليات جماعية:
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleBulkAction("activate")}
              className="px-3 py-1.5 rounded-xl bg-tertiary/15 text-tertiary font-bold text-label-md cursor-pointer"
            >
              تفعيل الشراء (متاح)
            </button>
            <button
              type="button"
              onClick={() => handleBulkAction("deactivate")}
              className="px-3 py-1.5 rounded-xl bg-error-container/25 text-error font-bold text-label-md cursor-pointer"
            >
              إيقاف الشراء (غير متاح)
            </button>
            <button
              type="button"
              onClick={() => handleBulkAction("show")}
              className="px-3 py-1.5 rounded-xl bg-surface-container-high text-on-surface font-bold text-label-md cursor-pointer"
            >
              إظهار للعملاء
            </button>
            <button
              type="button"
              onClick={() => handleBulkAction("hide")}
              className="px-3 py-1.5 rounded-xl bg-surface-container-high text-primary-container font-bold text-label-md cursor-pointer"
            >
              إخفاء عن العملاء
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

      {isLoadingView ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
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
            لا توجد منتجات مطابقة في هذا القسم
          </h3>
          <p className="text-body-sm text-secondary">
            أضف منتجاً جديداً لهذا القسم أو عدّل عوامل التصفية.
          </p>
          <Link
            href={`/admin/store/products/new?sectionId=${sectionId}`}
            className="inline-flex px-5 py-2.5 rounded-xl bg-primary-container text-on-primary font-bold text-label-lg"
          >
            + إضافة منتج جديد
          </Link>
        </div>
      ) : viewMode === "table" ? (
        <div className="overflow-x-auto rounded-2xl bg-surface-container-low border border-surface-container-highest/50">
          <table className="w-full text-right text-body-sm min-w-[920px]">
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
                <th className="py-3 px-3">المنتج والخدمة</th>
                <th className="py-3 px-3">نوع الفتح</th>
                <th className="py-3 px-3">نوع التسعير</th>
                <th className="py-3 px-3">طريقة التنفيذ</th>
                <th className="py-3 px-3">الباقات / السيرفرات</th>
                <th className="py-3 px-3">متاح للشراء</th>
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
                              "inventory_2"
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
                      <OpeningTypeBadge type={product.openingType} />
                    </td>
                    <td className="py-3 px-3">
                      <PricingTypeBadge type={product.pricingType} />
                    </td>
                    <td className="py-3 px-3">
                      <FulfillmentBadge type={product.fulfillment} />
                    </td>
                    <td className="py-3 px-3 font-bold text-tertiary whitespace-nowrap">
                      {countLabel}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          role="switch"
                          title="متاح للشراء"
                          aria-label={`متاح للشراء: ${product.name}`}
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
                        <SectionStatusBadge
                          isActive={product.isActive}
                          isVisible={product.isVisible ?? product.isActive}
                          isArchived={product.isArchived}
                        />
                        <button
                          type="button"
                          onClick={() => handleToggleProductVisibility(product)}
                          title={
                            (product.isVisible ?? product.isActive)
                              ? "إخفاء عن العملاء"
                              : "إظهار للعملاء"
                          }
                          aria-label={
                            (product.isVisible ?? product.isActive)
                              ? `إخفاء ${product.name} عن العملاء`
                              : `إظهار ${product.name} للعملاء`
                          }
                          className={`p-1 rounded-lg transition-colors cursor-pointer ${
                            (product.isVisible ?? product.isActive)
                              ? "bg-surface-container-high text-secondary hover:text-on-surface"
                              : "bg-primary-container/20 text-primary-container"
                          }`}
                        >
                          <span className="material-symbols-outlined text-[15px]">
                            {(product.isVisible ?? product.isActive)
                              ? "visibility"
                              : "visibility_off"}
                          </span>
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/admin/store/${sectionId}/products/${product.id}/edit`}
                          aria-label={`تعديل ${product.name}`}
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
                          aria-label={`حذف أو أرشفة ${product.name}`}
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
                        "inventory_2"
                      )}
                      iconClassName="material-symbols-outlined text-[20px] text-primary-container"
                    />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-body-md text-on-surface truncate">
                      {product.name}
                    </h3>
                    <p className="text-[11px] text-secondary">{product.sku}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <SectionStatusBadge
                    isActive={product.isActive}
                    isVisible={product.isVisible ?? product.isActive}
                    isArchived={product.isArchived}
                  />
                  <button
                    type="button"
                    role="switch"
                    title="متاح للشراء"
                    aria-label={`متاح للشراء: ${product.name}`}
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
              </div>
              <div className="flex flex-wrap gap-1.5">
                <OpeningTypeBadge type={product.openingType} />
                <PricingTypeBadge type={product.pricingType} />
                <FulfillmentBadge type={product.fulfillment} />
              </div>
              <div className="pt-2 border-t border-surface-container-highest/40 flex items-center justify-between">
                <Link
                  href={`/admin/store/${sectionId}/products/${product.id}/edit`}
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
