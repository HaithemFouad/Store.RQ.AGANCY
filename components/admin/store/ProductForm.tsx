"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FieldBuilder } from "@/components/admin/store/FieldBuilder";
import { PricingEditor } from "@/components/admin/store/PricingEditor";
import { PurchaseModalPreview } from "@/components/admin/store/PurchaseModalPreview";
import { SafeImage } from "@/components/store/SafeImage";
import { fetchAdminCategoriesApi } from "@/lib/api/admin-categories";
import {
  AdminProductsApiError,
  createAdminProductApi,
  updateAdminProductApi,
  uploadAdminStoreImageApi,
} from "@/lib/api/admin-products";
import { fetchAdminProvidersApi } from "@/lib/api/admin-providers";
import {
  DEFAULT_PRODUCT_ICON,
  resolveMaterialIconName,
  resolveStoreAssetUrl,
} from "@/lib/api/storefront";
import type {
  ProviderExternalProduct,
  ServiceProvider,
} from "@/lib/types/admin-provider";
import { containsSensitiveFieldKeyword } from "@/lib/mock/admin-store";
import type {
  ProductField,
  ProductOpeningType,
  ProductPackage,
  ProductPricingType,
  ProductServer,
  StoreProduct,
  StoreSection,
} from "@/lib/types/admin-store";

interface ProductFormProps {
  mode: "create" | "edit";
  defaultSectionId?: string;
  initialProduct?: StoreProduct;
  prefillFromProvider?: boolean;
}

const MAX_STORE_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_STORE_IMAGE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);
const VALID_PRODUCT_UPLOAD_REGEX =
  /^\/uploads\/(products|sections)\/[a-f0-9-]+(-thumb|-full)?\.webp$/;

const PRODUCT_ICON_OPTIONS = [
  { icon: "sports_esports", label: "ألعاب" },
  { icon: "redeem", label: "بطاقات" },
  { icon: "graphic_eq", label: "تطبيقات" },
  { icon: "cell_tower", label: "اتصالات" },
  { icon: "inventory_2", label: "منتج عام" },
];

function sanitizeInitialProductLogo(raw?: string | null): string {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return DEFAULT_PRODUCT_ICON;
  if (VALID_PRODUCT_UPLOAD_REGEX.test(trimmed)) return trimmed;
  if (/^[a-z][a-z0-9_]{1,40}$/.test(trimmed)) return trimmed;
  return DEFAULT_PRODUCT_ICON;
}

function hadInvalidStoredProductImage(product?: StoreProduct): boolean {
  if (!product) return false;
  const rawLogo = product.logo?.trim() ?? "";
  if (
    rawLogo &&
    !VALID_PRODUCT_UPLOAD_REGEX.test(rawLogo) &&
    !/^[a-z][a-z0-9_]{1,40}$/.test(rawLogo)
  ) {
    return true;
  }
  const rawBanner = product.banner?.trim() ?? "";
  if (rawBanner && !VALID_PRODUCT_UPLOAD_REGEX.test(rawBanner)) {
    return true;
  }
  return false;
}

function sanitizeInitialProductBanner(raw?: string | null): string {
  const trimmed = raw?.trim() ?? "";
  if (VALID_PRODUCT_UPLOAD_REGEX.test(trimmed)) return trimmed;
  return "";
}

const DEFAULT_SERVERS: ProductServer[] = [
  {
    id: "srv-p1",
    name: "P1-Auto",
    deliveryType: "auto",
    packages: [
      {
        id: "pkg-p1-default",
        name: "باقة 1,000 وحدة",
        amount: "1000",
        sellPrice: 55,
        costPrice: 48,
        fulfillment: "auto",
        isActive: true,
        order: 1,
      },
    ],
  },
];

const DEFAULT_NEW_PRODUCT_FIELDS: ProductField[] = [
  {
    id: "fld-default-qty",
    label: "الكمية المطلوبة",
    kind: "quantity",
    placeholder: "أدخل الكمية (الحد الأدنى 1)",
    required: true,
    min: 1,
    order: 1,
  },
  {
    id: "fld-default-userid",
    label: "معرف المستخدم (User ID)",
    kind: "user_id",
    placeholder: "أدخل معرف الحساب أو الـ ID",
    required: true,
    order: 2,
  },
];

export function ProductForm({
  mode,
  defaultSectionId,
  initialProduct,
  prefillFromProvider = false,
}: ProductFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [importedBanner, setImportedBanner] = useState<string | null>(null);
  const [sections, setSections] = useState<StoreSection[]>([]);
  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [providersLoading, setProvidersLoading] = useState(true);
  const [selectedSectionId, setSelectedSectionId] = useState(
    initialProduct?.sectionId ?? defaultSectionId ?? ""
  );

  const [isDirty, setIsDirty] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // Basic Info
  const [name, setName] = useState(initialProduct?.name ?? "");
  const [nameEn, setNameEn] = useState(initialProduct?.nameEn ?? "");
  const [sku, setSku] = useState(initialProduct?.sku ?? "");
  const [description, setDescription] = useState(
    initialProduct?.description ?? ""
  );
  const [logo, setLogo] = useState(
    sanitizeInitialProductLogo(initialProduct?.logo)
  );
  const [banner, setBanner] = useState(
    sanitizeInitialProductBanner(initialProduct?.banner)
  );
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const [sanitizedImageNotice, setSanitizedImageNotice] = useState<boolean>(() =>
    hadInvalidStoredProductImage(initialProduct)
  );
  const [isActive, setIsActive] = useState(initialProduct?.isActive ?? true);
  const [isVisible, setIsVisible] = useState(
    initialProduct?.isVisible ?? initialProduct?.isActive ?? true
  );

  // Opening Type & Packages Mode
  const [openingType, setOpeningType] = useState<ProductOpeningType>(
    initialProduct?.openingType ?? "packages_page"
  );
  const [pricingType, setPricingType] = useState<ProductPricingType>(
    initialProduct?.pricingType ?? "packages"
  );

  // Fulfillment & Service Provider (manual vs auto)
  const [executionMode, setExecutionMode] = useState<"auto" | "manual">(
    initialProduct?.fulfillment === "manual" ? "manual" : "auto"
  );
  const [selectedProviderId, setSelectedProviderId] = useState(
    initialProduct?.providerId ?? ""
  );
  const [selectedProvider, setSelectedProvider] = useState(
    initialProduct?.providerLabel ?? ""
  );
  const [externalProviderId, setExternalProviderId] = useState(
    initialProduct?.externalProviderId ?? ""
  );

  // Pricing Data
  const [singlePrice, setSinglePrice] = useState<{
    sellPrice: number;
    costPrice: number;
  }>(initialProduct?.singlePrice ?? { sellPrice: 0, costPrice: 0 });

  const [packages, setPackages] = useState<ProductPackage[]>(
    initialProduct?.packages ?? [
      {
        id: "pkg-init-1",
        name: "60 UC",
        amount: "60 شدة",
        sellPrice: 48,
        costPrice: 42,
        fulfillment: "auto",
        isActive: true,
        order: 1,
      },
    ]
  );

  const [servers, setServers] = useState<ProductServer[]>(
    initialProduct?.servers && initialProduct.servers.length > 0
      ? initialProduct.servers
      : DEFAULT_SERVERS
  );
  const [activeServerId, setActiveServerId] = useState<string | undefined>(
    initialProduct?.servers?.[0]?.id ?? DEFAULT_SERVERS[0]?.id
  );

  // Customer Fields Toggle + Builder
  const [needsCustomerFields, setNeedsCustomerFields] = useState(
    initialProduct ? initialProduct.fields.length > 0 : true
  );
  const [fields, setFields] = useState<ProductField[]>(
    initialProduct?.fields ??
      (mode === "create" ? DEFAULT_NEW_PRODUCT_FIELDS : [])
  );

  useEffect(() => {
    if (mode !== "create" || !prefillFromProvider) return;
    const raw =
      typeof window !== "undefined"
        ? sessionStorage.getItem("rokn_provider_product_prefill")
        : null;
    if (!raw) return;

    Promise.resolve().then(() => {
      try {
        const data = JSON.parse(raw) as ProviderExternalProduct;
        setName(data.name || "");
        if (data.suggestedSectionId) {
          setSelectedSectionId(data.suggestedSectionId);
        }
        setExecutionMode("auto");
        if (data.providerId) setSelectedProviderId(data.providerId);
        if (data.providerName) setSelectedProvider(data.providerName);
        setExternalProviderId(data.externalId || "");

        const hasPackages = Boolean(data.packages && data.packages.length > 0);
        setOpeningType(
          data.isMultiServer
            ? "server_first"
            : hasPackages
              ? "packages_page"
              : "direct_modal"
        );
        setPricingType(hasPackages ? "packages" : "single");

        const baseCost = data.costPriceEgp ?? data.costPrice ?? data.price ?? 0;
        const suggestedSell =
          baseCost > 0 ? Math.ceil(baseCost * 1.15 * 100) / 100 : 0;
        setSinglePrice({
          costPrice: baseCost,
          sellPrice: suggestedSell,
        });

        const minQty =
          typeof data.minQuantity === "number" && data.minQuantity >= 1
            ? data.minQuantity
            : 1;
        const maxQty =
          typeof data.maxQuantity === "number" && data.maxQuantity >= minQty
            ? data.maxQuantity
            : undefined;

        setNeedsCustomerFields(true);
        setFields([
          {
            id: "fld-default-qty",
            label: "الكمية المطلوبة",
            kind: "quantity",
            placeholder: `أدخل الكمية (الحد الأدنى ${minQty})`,
            required: true,
            min: minQty,
            ...(maxQty !== undefined ? { max: maxQty } : {}),
            order: 1,
          },
          {
            id: "fld-default-userid",
            label: "معرف المستخدم (User ID)",
            kind: "user_id",
            placeholder: "أدخل معرف الحساب أو الـ ID",
            required: true,
            order: 2,
          },
        ]);

        if (data.packages && data.packages.length > 0) {
          const mappedPkgs: ProductPackage[] = data.packages.map((p, idx) => ({
            id: `pkg-imp-${idx + 1}`,
            name: p.name,
            amount: p.amount,
            costPrice: p.costPrice,
            sellPrice: Math.ceil(p.costPrice * 1.15 * 100) / 100,
            fulfillment: "auto",
            isActive: true,
            order: idx + 1,
          }));
          setPackages(mappedPkgs);
          if (data.isMultiServer) {
            setServers([
              {
                id: "srv-p1-imp",
                name: "P1-Auto",
                deliveryType: "auto",
                packages: mappedPkgs,
              },
            ]);
            setActiveServerId("srv-p1-imp");
          }
        }

        const usdNote =
          data.costPriceUsd !== null && data.costPriceUsd !== undefined
            ? ` ($${data.costPriceUsd})`
            : "";
        setImportedBanner(
          `تم استيراد بيانات "${data.name}" من المزود (${data.providerName ?? "API"}) بتكلفة أساسية ${baseCost} ج.م${usdNote} وحد أدنى للكمية ${minQty}. عدّل سعر البيع المناسب قبل الحفظ.`
        );
        sessionStorage.removeItem("rokn_provider_product_prefill");
      } catch {
        // Ignore malformed prefill payload
      }
    });
  }, [mode, prefillFromProvider]);

  useEffect(() => {
    let active = true;
    setProvidersLoading(true);
    Promise.all([
      fetchAdminCategoriesApi().catch(() => []),
      fetchAdminProvidersApi().catch(() => []),
    ])
      .then(([list, provs]) => {
        if (!active) return;
        setSections(list);
        const apiProviders = provs.filter((p) => p.integrationType === "api");
        setProviders(apiProviders);
        setSelectedSectionId((prev) => prev || (list[0]?.id ?? ""));
      })
      .finally(() => {
        if (active) setProvidersLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!isDirty) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const markDirty = () => {
    if (!isDirty) setIsDirty(true);
    if (formError) setFormError(null);
  };

  const isUploadedLogo = VALID_PRODUCT_UPLOAD_REGEX.test(logo);
  const resolvedLogoPreviewUrl = isUploadedLogo
    ? resolveStoreAssetUrl(logo)
    : undefined;

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!ALLOWED_STORE_IMAGE_MIMES.has(file.type)) {
      setImageUploadError(
        "صيغة الصورة غير مدعومة. الصيغ المسموحة فقط: PNG, JPEG, WEBP."
      );
      return;
    }
    if (file.size > MAX_STORE_IMAGE_BYTES) {
      setImageUploadError(
        "حجم الصورة يتجاوز الحد الأقصى المسموح به (5 ميجابايت)."
      );
      return;
    }

    setImageUploadError(null);
    setUploadingImage(true);
    try {
      const uploaded = await uploadAdminStoreImageApi("product", file);
      setLogo(uploaded.fullUrl);
      setBanner(uploaded.thumbUrl);
      markDirty();
    } catch (err) {
      setImageUploadError(
        err instanceof Error && err.message
          ? err.message
          : "تعذر رفع صورة المنتج."
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRemoveUploadedLogo = () => {
    setLogo(DEFAULT_PRODUCT_ICON);
    setBanner("");
    setImageUploadError(null);
    setSanitizedImageNotice(false);
    markDirty();
  };

  const handleOpeningTypeChange = (nextType: ProductOpeningType) => {
    setOpeningType(nextType);
    if (nextType === "server_first") {
      setPricingType("packages");
      if (servers.length === 0) {
        setServers(DEFAULT_SERVERS);
        setActiveServerId(DEFAULT_SERVERS[0].id);
      }
    }
    markDirty();
  };

  const validateForm = (): string | null => {
    if (!name.trim()) return "يرجى إدخال اسم المنتج بالعربية.";
    if (!selectedSectionId) return "يرجى تحديد القسم الذي ينتمي إليه المنتج.";
    if (executionMode === "auto" && !selectedProvider.trim()) {
      return "يرجى اختيار مزود الخدمة المتاح أو التحويل إلى التنفيذ اليدوي.";
    }

    if (openingType === "server_first") {
      if (servers.length === 0) return "أضف سيرفراً واحداً على الأقل.";
      for (const srv of servers) {
        if (!srv.name.trim()) return "يوجد سيرفر بدون اسم.";
        if (srv.packages.length === 0) {
          return `السيرفر "${srv.name}" يجب أن يحتوي على باقة واحدة على الأقل.`;
        }
      }
    } else if (pricingType === "packages") {
      if (packages.length === 0) {
        return "اخترت نظام الباقات؛ يرجى إضافة باقة واحدة على الأقل.";
      }
      for (const pkg of packages) {
        if (!pkg.name.trim()) return "يوجد باقة بدون اسم.";
        if (!pkg.amount.trim()) return `يرجى تحديد الكمية للباقة "${pkg.name}".`;
        if (pkg.sellPrice <= 0) {
          return `سعر الباقة "${pkg.name}" يجب أن يكون أكبر من صفر.`;
        }
      }
    } else if (singlePrice.sellPrice <= 0) {
      return "يرجى إدخال السعر الأساسي للمنتج.";
    }

    if (needsCustomerFields) {
      for (const f of fields) {
        if (!f.label.trim()) return "يوجد حقل عميل بدون اسم ظاهر.";
        const sensitiveMsg = containsSensitiveFieldKeyword(f.label);
        if (sensitiveMsg) return sensitiveMsg;
      }
    }

    return null;
  };

  const handleSave = async (
    publishActive: boolean,
    publishVisible: boolean = isVisible
  ) => {
    const err = validateForm();
    if (err) {
      setFormError(err);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        nameEn: nameEn.trim() || undefined,
        sku: sku.trim() || undefined,
        description:
          description.trim() || `شحن وتوفير ${name.trim()} بأفضل سعر.`,
        logo: logo.trim() || "inventory_2",
        banner: isUploadedLogo ? banner.trim() || logo.trim() : "",
        isActive: publishActive,
        isVisible: publishVisible,
        openingType,
        pricingType: (openingType === "server_first"
          ? "packages"
          : pricingType) as ProductPricingType,
        fulfillment: executionMode,
        providerId:
          executionMode === "auto"
            ? selectedProviderId || undefined
            : undefined,
        providerLabel:
          executionMode === "auto" ? selectedProvider : "تنفيذ يدوي عبر المشرف",
        externalProviderId:
          executionMode === "auto"
            ? externalProviderId.trim() || undefined
            : undefined,
        fields: needsCustomerFields ? fields : [],
        singlePrice:
          openingType !== "server_first" && pricingType === "single"
            ? singlePrice
            : undefined,
        packages:
          openingType !== "server_first" && pricingType === "packages"
            ? packages
            : undefined,
        servers: openingType === "server_first" ? servers : undefined,
      };

      if (mode === "create") {
        await createAdminProductApi(selectedSectionId, payload);
      } else if (initialProduct) {
        await updateAdminProductApi(initialProduct.id, {
          sectionId: selectedSectionId,
          ...payload,
        });
      }

      await queryClient.invalidateQueries({ queryKey: ["storefront"] });
      setIsDirty(false);
      router.push(`/admin/store/${selectedSectionId}`);
    } catch (err) {
      setFormError(
        err instanceof AdminProductsApiError
          ? err.message
          : "تعذر حفظ بيانات المنتج. يرجى المحاولة مرة أخرى."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  };

  const backHref = selectedSectionId
    ? `/admin/store/${selectedSectionId}`
    : "/admin/store";

  const handleCancelNavigation = (e: React.MouseEvent) => {
    if (
      isDirty &&
      !window.confirm("لديك تغييرات غير محفوظة. هل تريد المغادرة دون حفظ؟")
    ) {
      e.preventDefault();
    }
  };

  const selectedSectionName =
    sections.find((s) => s.id === selectedSectionId)?.name ?? "المتجر";

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-label-md text-secondary">
            <Link
              href="/admin/store"
              onClick={handleCancelNavigation}
              className="hover:text-on-surface"
            >
              المتجر
            </Link>
            <span>/</span>
            {selectedSectionId && (
              <>
                <Link
                  href={`/admin/store/${selectedSectionId}`}
                  onClick={handleCancelNavigation}
                  className="hover:text-on-surface"
                >
                  {selectedSectionName}
                </Link>
                <span>/</span>
              </>
            )}
            <span className="text-primary-container font-bold">
              {mode === "create" ? "إضافة منتج جديد" : "تعديل منتج"}
            </span>
          </div>
          <h1 className="font-bold text-headline-sm text-on-surface">
            {mode === "create"
              ? "إضافة منتج جديد للمتجر"
              : `تعديل المنتج: ${name || initialProduct?.name}`}
          </h1>
          <p className="text-body-sm text-secondary">
            صفحة مستقلة لتحديد القسم التابع له المنتج، نظام الباقات والأسعار، وطريقة التنفيذ ومزود الخدمة.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="px-3.5 py-2 rounded-xl bg-surface-container text-secondary hover:text-on-surface border border-surface-container-highest font-bold text-label-md cursor-pointer flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[18px]">
              visibility
            </span>
            {showPreview ? "إخفاء المعاينة" : "معاينة نافذة الشراء"}
          </button>
          <Link
            href={backHref}
            onClick={handleCancelNavigation}
            className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface font-bold text-label-lg hover:bg-surface-bright"
          >
            إلغاء
          </Link>
        </div>
      </div>

      {/* Imported from Provider Banner */}
      {importedBanner && (
        <div className="p-4 rounded-2xl bg-tertiary/10 border border-tertiary/30 text-tertiary font-bold text-body-sm flex items-center gap-2.5">
          <span className="material-symbols-outlined text-[22px] shrink-0">
            cloud_done
          </span>
          <span>{importedBanner}</span>
        </div>
      )}

      {/* Validation Error Alert */}
      {formError && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-error-container/30 border border-error/50 text-error font-bold text-body-md flex items-center gap-2.5"
        >
          <span className="material-symbols-outlined text-[22px]">error</span>
          <span>{formError}</span>
        </div>
      )}

      <div
        className={`grid gap-6 items-start ${
          showPreview ? "grid-cols-1 xl:grid-cols-12" : "grid-cols-1"
        }`}
      >
        <div className={showPreview ? "xl:col-span-7 space-y-6" : "space-y-6"}>
          {/* 1. Basic Info + Section Selection */}
          <section className="p-5 rounded-2xl bg-surface-container-low border border-surface-container-highest/60 space-y-5">
            <div className="flex items-center gap-2 border-b border-surface-container-highest/40 pb-3">
              <span className="material-symbols-outlined text-primary-container">
                inventory_2
              </span>
              <h2 className="font-bold text-title-md text-on-surface">
                بيانات المنتج والقسم
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-label-md font-bold text-on-surface mb-1.5">
                  اسم المنتج بالعربية <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    markDirty();
                  }}
                  placeholder="مثال: ببجي موبايل جلوبال"
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container"
                />
              </div>

              <div>
                <label className="block text-label-md font-bold text-on-surface mb-1.5">
                  اسم المنتج بالإنجليزية (اختياري)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={nameEn}
                  onChange={(e) => {
                    setNameEn(e.target.value);
                    markDirty();
                  }}
                  placeholder="e.g. PUBG Mobile Global"
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container"
                />
              </div>

              <div>
                <label className="block text-label-md font-bold text-on-surface mb-1.5">
                  القسم التابع له المنتج <span className="text-error">*</span>
                </label>
                <select
                  value={selectedSectionId}
                  disabled={mode === "edit"}
                  onChange={(e) => {
                    setSelectedSectionId(e.target.value);
                    markDirty();
                  }}
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container disabled:opacity-60"
                >
                  {sections.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-label-md font-bold text-on-surface mb-1.5">
                  طريقة الفتح / نوع المنتج <span className="text-error">*</span>
                </label>
                <select
                  value={openingType}
                  onChange={(e) =>
                    handleOpeningTypeChange(e.target.value as ProductOpeningType)
                  }
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container"
                >
                  <option value="packages_page">صفحة باقات (مثل الألعاب)</option>
                  <option value="direct_modal">نافذة شراء مباشرة</option>
                  <option value="server_first">
                    اختيار سيرفر أولاً (مثل تطبيقات الشات)
                  </option>
                  <option value="custom">منتج مخصص (Custom)</option>
                </select>
              </div>
            </div>

            {/* Pricing System Switch */}
            {openingType !== "server_first" && (
              <div>
                <label className="block text-label-md font-bold text-on-surface mb-1.5">
                  نظام الباقات والتسعير
                </label>
                <select
                  value={pricingType}
                  onChange={(e) => {
                    setPricingType(e.target.value as ProductPricingType);
                    markDirty();
                  }}
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container"
                >
                  <option value="packages">
                    يوجد باقات (إضافة باقات بأسماء وكميات وأسعار مختلفة)
                  </option>
                  <option value="single">سعر واحد ثابت (بدون باقات)</option>
                </select>
              </div>
            )}
          </section>

          {/* 2. Execution & Service Provider (Manual vs Auto) */}
          <section className="p-5 rounded-2xl bg-surface-container-low border border-surface-container-highest/60 space-y-4">
            <div className="flex items-center gap-2 border-b border-surface-container-highest/40 pb-3">
              <span className="material-symbols-outlined text-tertiary">
                bolt
              </span>
              <h2 className="font-bold text-title-md text-on-surface">
                إعداد التنفيذ ومزود الخدمة
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-label-md font-bold text-on-surface mb-1.5">
                  طريقة التنفيذ <span className="text-error">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setExecutionMode("auto");
                      markDirty();
                    }}
                    className={`h-11 rounded-xl font-bold text-label-lg border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      executionMode === "auto"
                        ? "bg-tertiary/15 border-tertiary text-tertiary"
                        : "bg-surface-container border-surface-container-highest text-secondary hover:text-on-surface"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      bolt
                    </span>
                    تلقائي
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExecutionMode("manual");
                      markDirty();
                    }}
                    className={`h-11 rounded-xl font-bold text-label-lg border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      executionMode === "manual"
                        ? "bg-primary-container/15 border-primary-container text-primary-container"
                        : "bg-surface-container border-surface-container-highest text-secondary hover:text-on-surface"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      engineering
                    </span>
                    يدوي
                  </button>
                </div>
              </div>

              {executionMode === "auto" ? (
                <div>
                  <label className="block text-label-md font-bold text-on-surface mb-1.5">
                    مزود الخدمة المتاح <span className="text-error">*</span>
                  </label>
                  {providersLoading ? (
                    <div className="h-11 px-3.5 rounded-xl bg-surface-container border border-surface-container-highest flex items-center text-body-sm text-secondary">
                      جاري تحميل مزودي الخدمة...
                    </div>
                  ) : providers.length > 0 ? (
                    <select
                      value={selectedProviderId || selectedProvider}
                      onChange={(e) => {
                        const val = e.target.value;
                        const matched = providers.find(
                          (p) => p.id === val || p.name === val
                        );
                        setSelectedProviderId(matched?.id ?? "");
                        setSelectedProvider(matched?.name ?? val);
                        markDirty();
                      }}
                      className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container"
                    >
                      <option value="">اختر مزود الخدمة...</option>
                      {providers.map((prov) => (
                        <option key={prov.id} value={prov.id}>
                          {prov.name} (
                          {prov.status === "active" ? "متصل" : "يتطلب إعداد"})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="p-3 rounded-xl bg-surface-container border border-surface-container-highest flex items-center justify-between gap-2 text-body-sm text-secondary">
                      <span>لا يوجد مزودو خدمة API مضافون حالياً.</span>
                      <Link
                        href="/admin/provider"
                        className="text-primary-container font-bold hover:underline shrink-0"
                      >
                        إضافة مزود خدمة
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-surface-container border border-surface-container-highest flex items-center gap-2.5 text-body-sm text-secondary">
                  <span className="material-symbols-outlined text-primary-container text-[20px]">
                    info
                  </span>
                  <span>
                    سيتم استلام طلبات هذا المنتج وتنفيذها يدوياً عبر فريق الإدارة.
                  </span>
                </div>
              )}

              {executionMode === "auto" && (
                <div className="md:col-span-2">
                  <label className="block text-label-md font-bold text-on-surface mb-1.5">
                    المعرف الخارجي لدى المزود (External Product ID - اختياري)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={externalProviderId}
                    onChange={(e) => {
                      setExternalProviderId(e.target.value);
                      markDirty();
                    }}
                    placeholder="اختياري — مثال: PROD_1024"
                    className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container"
                  />
                </div>
              )}
            </div>
          </section>

          {/* 3. Packages OR Single Price */}
          <section className="p-5 rounded-2xl bg-surface-container-low border border-primary-container/30 space-y-4">
            <div className="flex items-center justify-between border-b border-surface-container-highest/40 pb-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary-container">
                  layers
                </span>
                <div>
                  <h2 className="font-bold text-title-md text-on-surface">
                    {openingType === "server_first"
                      ? "السيرفرات والباقات"
                      : pricingType === "packages"
                        ? "باقات المنتج"
                        : "السعر الأساسي والربحية"}
                  </h2>
                  <p className="text-[11px] text-secondary">
                    {pricingType === "packages" || openingType === "server_first"
                      ? "أضف الباقات المرتبطة بهذا المنتج مع الاسم والكمية والسعر بالجنيه المصري."
                      : "حدد سعر البيع الأساسي وسعر التكلفة لحساب الربح تلقائياً."}
                  </p>
                </div>
              </div>
            </div>

            <PricingEditor
              openingType={openingType}
              pricingType={pricingType}
              singlePrice={singlePrice}
              packages={packages}
              servers={servers}
              activeServerId={activeServerId}
              onActiveServerChange={setActiveServerId}
              onPricingTypeChange={(nextType) => {
                setPricingType(nextType);
                markDirty();
              }}
              onSinglePriceChange={(next) => {
                setSinglePrice(next);
                markDirty();
              }}
              onPackagesChange={(next) => {
                setPackages(next);
                markDirty();
              }}
              onServersChange={(next) => {
                setServers(next);
                markDirty();
              }}
            />
          </section>

          {/* 4. Customer Input Fields Toggle */}
          <section className="p-5 rounded-2xl bg-surface-container-low border border-surface-container-highest/60 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="needs-customer-fields"
                className="flex items-center gap-2.5 cursor-pointer select-none"
              >
                <input
                  id="needs-customer-fields"
                  type="checkbox"
                  checked={needsCustomerFields}
                  onChange={(e) => {
                    setNeedsCustomerFields(e.target.checked);
                    markDirty();
                  }}
                  className="w-4 h-4 accent-primary-container cursor-pointer"
                />
                <span className="font-bold text-body-md text-on-surface">
                  يحتاج بيانات العميل (خانات مثل Player ID / رقم الهاتف / البريد)
                </span>
              </label>
              <span className="text-[11px] text-secondary">
                {needsCustomerFields ? `${fields.length} خانات` : "معطل"}
              </span>
            </div>

            {needsCustomerFields && (
              <FieldBuilder
                fields={fields}
                onChange={(nextFields) => {
                  setFields(nextFields);
                  markDirty();
                }}
              />
            )}
          </section>

          {/* 5. Image, Description & Status */}
          <section className="p-5 rounded-2xl bg-surface-container-low border border-surface-container-highest/60 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2 space-y-2.5">
                <label className="block text-label-md font-bold text-on-surface">
                  صورة المنتج أو الأيقونة
                </label>

                {sanitizedImageNotice && (
                  <div className="p-2.5 rounded-xl bg-primary-container/15 border border-primary-container/35 text-primary-container text-xs font-bold flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px]">
                      info
                    </span>
                    <span>
                      تم استبدال رابط صورة قديم غير صالح بالأيقونة الافتراضية ({DEFAULT_PRODUCT_ICON}). يمكنك رفع صورة جديدة أو حفظ المنتج كما هو.
                    </span>
                  </div>
                )}

                {imageUploadError && (
                  <div className="p-2.5 rounded-xl bg-error-container/30 border border-error/40 text-error text-xs font-bold">
                    {imageUploadError}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <label className="flex-1 flex items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-container border border-dashed border-outline-variant/60 cursor-pointer hover:border-primary-container/60">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-surface-container-high flex items-center justify-center shrink-0 overflow-hidden border border-surface-container-highest">
                        <SafeImage
                          src={resolvedLogoPreviewUrl}
                          alt={name || "معاينة صورة المنتج"}
                          width={48}
                          height={48}
                          fallbackIcon={resolveMaterialIconName(
                            logo,
                            "inventory_2"
                          )}
                          iconClassName="material-symbols-outlined text-primary-container text-[24px]"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-label-md font-bold text-on-surface truncate">
                          {uploadingImage
                            ? "جاري رفع ومعالجة صورة المنتج..."
                            : isUploadedLogo
                              ? "تم رفع صورة المنتج بنجاح"
                              : "رفع صورة مخصصة للمنتج (PNG, JPG, WEBP)"}
                        </p>
                        <p className="text-[11px] text-secondary truncate" dir={isUploadedLogo ? "ltr" : "rtl"}>
                          {isUploadedLogo
                            ? logo
                            : "حد أقصى 5MB — يتم توليد نسخة مصغرة (300px) وكاملة (1000px) بصيغة WebP"}
                        </p>
                      </div>
                    </div>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={uploadingImage || saving}
                      onChange={handleLogoUpload}
                      className="sr-only"
                    />
                    <span className="px-3 py-1.5 rounded-lg bg-surface-container-high text-on-surface text-xs font-bold shrink-0">
                      {uploadingImage
                        ? "جاري الرفع..."
                        : isUploadedLogo
                          ? "تغيير الصورة"
                          : "اختر ملف"}
                    </span>
                  </label>

                  {isUploadedLogo && (
                    <button
                      type="button"
                      onClick={handleRemoveUploadedLogo}
                      className="px-3.5 py-2.5 rounded-xl bg-surface-container text-error hover:bg-error-container/20 border border-error/30 text-xs font-bold cursor-pointer shrink-0"
                    >
                      إزالة الصورة
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap pt-1">
                  <span className="text-[11px] text-secondary">
                    أو اختر أيقونة افتراضية:
                  </span>
                  {PRODUCT_ICON_OPTIONS.map((opt) => {
                    const selected = logo === opt.icon;
                    return (
                      <button
                        key={opt.icon}
                        type="button"
                        onClick={() => {
                          setLogo(opt.icon);
                          setBanner("");
                          setImageUploadError(null);
                          markDirty();
                        }}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                          selected
                            ? "bg-primary-container/15 border-primary-container text-primary-container"
                            : "bg-surface-container border-surface-container-highest text-secondary hover:text-on-surface"
                        }`}
                      >
                        <span className="material-symbols-outlined text-[15px]">
                          {opt.icon}
                        </span>
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-label-md font-bold text-on-surface mb-1.5">
                  متاح للشراء وظهور المنتج
                </label>
                <select
                  value={
                    !isVisible
                      ? "hidden"
                      : isActive
                        ? "available"
                        : "unavailable"
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "available") {
                      setIsVisible(true);
                      setIsActive(true);
                    } else if (val === "unavailable") {
                      setIsVisible(true);
                      setIsActive(false);
                    } else {
                      setIsVisible(false);
                    }
                    markDirty();
                  }}
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest"
                >
                  <option value="available">متاح للشراء (ظاهر للعملاء)</option>
                  <option value="unavailable">
                    غير متاح للشراء (ظاهر كـ غير متاح)
                  </option>
                  <option value="hidden">مخفي / مسودة (إخفاء عن العملاء)</option>
                </select>
              </div>

              <div>
                <label className="block text-label-md font-bold text-on-surface mb-1.5">
                  رمز SKU (اختياري)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={sku}
                  onChange={(e) => {
                    setSku(e.target.value);
                    markDirty();
                  }}
                  placeholder="PUBG-GLB"
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-label-md font-bold text-on-surface mb-1.5">
                  وصف مختصر
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    markDirty();
                  }}
                  placeholder="وصف مختصر يظهر للعميل..."
                  className="w-full p-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest resize-none"
                />
              </div>
            </div>

            {/* Footer Save / Cancel */}
            <div className="pt-3 border-t border-surface-container-highest/40 flex flex-wrap items-center justify-end gap-2.5">
              <Link
                href={backHref}
                onClick={handleCancelNavigation}
                className="px-5 py-2.5 rounded-xl bg-surface-container-high text-on-surface font-bold text-label-lg hover:bg-surface-bright"
              >
                إلغاء
              </Link>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(isActive, false)}
                className="px-5 py-2.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest font-bold text-label-lg hover:bg-surface-container-high cursor-pointer disabled:opacity-50"
              >
                حفظ كمسودة (مخفي)
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(isActive, isVisible)}
                className="px-6 py-2.5 rounded-xl bg-primary-container text-on-primary font-bold text-label-lg hover:brightness-105 cursor-pointer disabled:opacity-50"
              >
                {saving
                  ? "جاري الحفظ..."
                  : mode === "create"
                    ? "حفظ وإضافة المنتج"
                    : "حفظ التعديلات"}
              </button>
            </div>
          </section>
        </div>

        {/* Optional Live Purchase Modal Preview */}
        {showPreview && (
          <div className="xl:col-span-5 xl:sticky xl:top-20">
            <PurchaseModalPreview
              productName={name}
              logo={logo}
              openingType={openingType}
              pricingType={pricingType}
              fulfillment={executionMode}
              fields={needsCustomerFields ? fields : []}
              singlePrice={singlePrice}
              packages={packages}
              servers={servers}
              activeServerId={activeServerId}
            />
          </div>
        )}
      </div>
    </div>
  );
}
