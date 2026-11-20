"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FieldBuilder } from "@/components/admin/store/FieldBuilder";
import { PricingEditor } from "@/components/admin/store/PricingEditor";
import { PurchaseModalPreview } from "@/components/admin/store/PurchaseModalPreview";
import { fetchAdminProviders } from "@/lib/mock/admin-provider";
import type {
  ProviderExternalProduct,
  ServiceProvider,
} from "@/lib/types/admin-provider";
import {
  AVAILABLE_SERVICE_PROVIDERS,
  containsSensitiveFieldKeyword,
  createAdminProduct,
  fetchAdminStoreSections,
  updateAdminProduct,
} from "@/lib/mock/admin-store";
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

export function ProductForm({
  mode,
  defaultSectionId,
  initialProduct,
  prefillFromProvider = false,
}: ProductFormProps) {
  const router = useRouter();
  const [importedBanner, setImportedBanner] = useState<string | null>(null);
  const [sections, setSections] = useState<StoreSection[]>([]);
  const [providers, setProviders] = useState<ServiceProvider[]>([]);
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
  const [logo, setLogo] = useState(initialProduct?.logo ?? "sports_esports");
  const [isActive, setIsActive] = useState(initialProduct?.isActive ?? true);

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
  const [selectedProvider, setSelectedProvider] = useState(
    initialProduct?.providerLabel || AVAILABLE_SERVICE_PROVIDERS[0].name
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
    initialProduct?.fields ?? []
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
        const data = JSON.parse(raw) as ProviderExternalProduct & {
          providerName?: string;
        };
        setName(data.name);
        setSelectedSectionId(data.suggestedSectionId);
        setExecutionMode("auto");
        if (data.providerName) setSelectedProvider(data.providerName);
        setExternalProviderId(data.externalId);
        setOpeningType(data.isMultiServer ? "server_first" : "packages_page");
        setPricingType("packages");
        setSinglePrice({
          costPrice: data.costPrice,
          sellPrice: Math.ceil(data.costPrice * 1.15),
        });
        if (data.packages && data.packages.length > 0) {
          const mappedPkgs: ProductPackage[] = data.packages.map((p, idx) => ({
            id: `pkg-imp-${idx + 1}`,
            name: p.name,
            amount: p.amount,
            costPrice: p.costPrice,
            sellPrice: Math.ceil(p.costPrice * 1.15),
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
        setImportedBanner(
          `تم استيراد بيانات "${data.name}" من المزود (${data.providerName ?? "API"}) بتكلفة تبدأ من ${data.costPrice} ج.م. عدّل سعر البيع المناسب وحدد ما إذا كان متعدد السيرفرات قبل الحفظ.`
        );
        sessionStorage.removeItem("rokn_provider_product_prefill");
      } catch {
        // Ignore malformed prefill payload
      }
    });
  }, [mode, prefillFromProvider]);

  useEffect(() => {
    let active = true;
    Promise.all([fetchAdminStoreSections(), fetchAdminProviders()]).then(
      ([list, provs]) => {
        if (!active) return;
        setSections(list);
        setProviders(provs.filter((p) => p.integrationType === "api"));
        if (!selectedSectionId && list.length > 0) {
          setSelectedSectionId(list[0].id);
        }
      }
    );
    return () => {
      active = false;
    };
  }, [selectedSectionId]);

  useEffect(() => {
    if (mode !== "create" || !prefillFromProvider) return;
    const raw =
      typeof window !== "undefined"
        ? sessionStorage.getItem("rokn_provider_product_prefill")
        : null;
    if (!raw) return;

    Promise.resolve().then(() => {
      try {
        const data = JSON.parse(raw) as ProviderExternalProduct & {
          providerName?: string;
        };
        setName(data.name);
        setSelectedSectionId(data.suggestedSectionId);
        setExecutionMode("auto");
        if (data.providerName) setSelectedProvider(data.providerName);
        setExternalProviderId(data.externalId);
        setOpeningType(data.isMultiServer ? "server_first" : "packages_page");
        setPricingType("packages");
        setSinglePrice({
          costPrice: data.costPrice,
          sellPrice: Math.ceil(data.costPrice * 1.15),
        });
        if (data.packages && data.packages.length > 0) {
          const mappedPkgs: ProductPackage[] = data.packages.map((p, idx) => ({
            id: `pkg-imp-${idx + 1}`,
            name: p.name,
            amount: p.amount,
            costPrice: p.costPrice,
            sellPrice: Math.ceil(p.costPrice * 1.15),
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
        setImportedBanner(
          `تم استيراد بيانات "${data.name}" من المزود (${data.providerName ?? "API"}) بتكلفة تبدأ من ${data.costPrice} ج.م. عدّل سعر البيع المناسب وحدد ما إذا كان متعدد السيرفرات قبل الحفظ.`
        );
        sessionStorage.removeItem("rokn_provider_product_prefill");
      } catch {
        // Ignore malformed prefill payload
      }
    });
  }, [mode, prefillFromProvider]);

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

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogo(URL.createObjectURL(file));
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
    } else if (nextType === "custom" && mode === "create") {
      setFields([]);
    }
    markDirty();
  };

  const validateForm = (): string | null => {
    if (!name.trim()) return "يرجى إدخال اسم المنتج بالعربية.";
    if (!selectedSectionId) return "يرجى تحديد القسم الذي ينتمي إليه المنتج.";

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

  const handleSave = async (publishActive: boolean) => {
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
        isActive: publishActive,
        openingType,
        pricingType: openingType === "server_first" ? "packages" : pricingType,
        fulfillment: executionMode,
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

      // TODO(BACKEND): Backend must snapshot `fields` (labels + values) onto each order on checkout.
      if (mode === "create") {
        await createAdminProduct(selectedSectionId, payload);
      } else if (initialProduct) {
        await updateAdminProduct(initialProduct.sectionId, initialProduct.id, payload);
      }

      setIsDirty(false);
      router.push(`/admin/store/${selectedSectionId}`);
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
                  <select
                    value={selectedProvider}
                    onChange={(e) => {
                      setSelectedProvider(e.target.value);
                      markDirty();
                    }}
                    className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container"
                  >
                    {(providers.length > 0
                      ? providers.map((prov) => ({
                          id: prov.id,
                          name: prov.name,
                          status:
                            prov.status === "active" ? "متصل" : "يتطلب إعداد",
                        }))
                      : AVAILABLE_SERVICE_PROVIDERS
                    ).map((prov) => (
                      <option key={prov.id} value={prov.name}>
                        {prov.name} ({prov.status})
                      </option>
                    ))}
                  </select>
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
              <div>
                <label className="block text-label-md font-bold text-on-surface mb-1.5">
                  رابط الصورة أو اسم الأيقونة
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={logo}
                    onChange={(e) => {
                      setLogo(e.target.value);
                      markDirty();
                    }}
                    placeholder="/images/product.png أو sports_esports"
                    className="flex-1 h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest text-body-sm"
                  />
                  <label className="h-11 px-3 rounded-xl bg-surface-container-high text-on-surface text-label-md font-bold flex items-center cursor-pointer shrink-0">
                    رفع
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-label-md font-bold text-on-surface mb-1.5">
                  حالة المنتج في المتجر
                </label>
                <select
                  value={isActive ? "active" : "draft"}
                  onChange={(e) => {
                    setIsActive(e.target.value === "active");
                    markDirty();
                  }}
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest"
                >
                  <option value="active">متوفر ونشط للعملاء</option>
                  <option value="draft">مسودة / مخفي مؤقتاً</option>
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
                onClick={() => handleSave(false)}
                className="px-5 py-2.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest font-bold text-label-lg hover:bg-surface-container-high cursor-pointer disabled:opacity-50"
              >
                حفظ كمسودة
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(isActive)}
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
