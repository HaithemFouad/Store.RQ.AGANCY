"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  fetchProviderExternalCatalog,
  saveAdminProvider,
} from "@/lib/mock/admin-provider";
import type {
  ProviderApiPreset,
  ProviderAuthType,
  ProviderExternalProduct,
  ProviderIntegrationType,
  ProviderStatus,
  ServiceProvider,
} from "@/lib/types/admin-provider";

interface ProviderFormModalProps {
  provider: ServiceProvider;
  onCancel: () => void;
  onSaved: (message: string) => Promise<void>;
}

export function ProviderFormModal({
  provider,
  onCancel,
  onSaved,
}: ProviderFormModalProps) {
  const router = useRouter();
  const [name, setName] = useState(provider.name);
  const [code, setCode] = useState(provider.code);
  const [integrationType, setIntegrationType] =
    useState<ProviderIntegrationType>(provider.integrationType);
  const [baseUrl, setBaseUrl] = useState(provider.baseUrl);
  const [apiPreset, setApiPreset] = useState<ProviderApiPreset>(
    provider.apiPreset
  );
  const [authType, setAuthType] = useState<ProviderAuthType>(provider.authType);
  const [authParamName, setAuthParamName] = useState(provider.authParamName);
  const [profileEndpoint, setProfileEndpoint] = useState(
    provider.profileEndpoint
  );
  const [productsEndpoint, setProductsEndpoint] = useState(
    provider.productsEndpoint
  );
  const [orderEndpoint, setOrderEndpoint] = useState(provider.orderEndpoint);
  const [orderMethod, setOrderMethod] = useState<"GET" | "POST">(
    provider.orderMethod
  );
  const [statusEndpoint, setStatusEndpoint] = useState(provider.statusEndpoint);
  const [status, setStatus] = useState<ProviderStatus>(provider.status);
  const [description, setDescription] = useState(provider.description);
  const [notes, setNotes] = useState(provider.notes ?? "");

  const [apiToken, setApiToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [showAdvancedPaths, setShowAdvancedPaths] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // External Catalog Fetch State
  const [fetchingCatalog, setFetchingCatalog] = useState(false);
  const [externalProducts, setExternalProducts] = useState<
    ProviderExternalProduct[]
  >([]);
  const [activeCategory, setActiveCategory] = useState<string>("الكل");

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(externalProducts.map((p) => p.categoryLabel))
    );
    return ["الكل", ...unique];
  }, [externalProducts]);

  const filteredExternal = useMemo(() => {
    if (activeCategory === "الكل") return externalProducts;
    return externalProducts.filter((p) => p.categoryLabel === activeCategory);
  }, [externalProducts, activeCategory]);

  const handleFetchCatalog = async () => {
    setError(null);
    setFetchingCatalog(true);
    try {
      const items = await fetchProviderExternalCatalog({
        baseUrl,
        apiToken,
        apiPreset,
        tokenAlreadyConfigured: provider.tokenConfigured,
      });
      setExternalProducts(items);
      setActiveCategory("الكل");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "تعذر جلب المنتجات من المزود."
      );
    } finally {
      setFetchingCatalog(false);
    }
  };

  const handleImportProduct = async (item: ProviderExternalProduct) => {
    const providerName = name.trim() || "مزود خدمة جديد";
    const providerCode = code.trim() || "PROVIDER";
    if (name.trim() && code.trim() && baseUrl.trim()) {
      await saveAdminProvider({
        id: provider.id || undefined,
        name: providerName,
        code: providerCode,
        baseUrl,
        integrationType,
        apiPreset,
        authType,
        authParamName,
        profileEndpoint,
        productsEndpoint,
        orderEndpoint,
        orderMethod,
        statusEndpoint,
        status: "active",
        description,
        notes,
        apiToken: apiToken.trim() || undefined,
      });
    }

    if (typeof window !== "undefined") {
      sessionStorage.setItem(
        "rokn_provider_product_prefill",
        JSON.stringify({
          ...item,
          providerName,
        })
      );
    }

    onCancel();
    router.push(
      `/admin/store/products/new?sectionId=${item.suggestedSectionId}&prefill=provider`
    );
  };

  const applyPreset = (preset: ProviderApiPreset) => {
    setApiPreset(preset);
    if (preset === "top1store") {
      setAuthType("api-token");
      setAuthParamName("api-token");
      setProfileEndpoint("/client/api/profile");
      setProductsEndpoint("/client/api/products");
      setOrderEndpoint("/client/api/newOrder/{productId}/params");
      setOrderMethod("GET");
      setStatusEndpoint("/client/api/check");
    } else if (preset === "smm_v2") {
      setAuthType("query");
      setAuthParamName("key");
      setProfileEndpoint("");
      setProductsEndpoint("");
      setOrderEndpoint("");
      setOrderMethod("POST");
      setStatusEndpoint("");
    } else {
      setAuthType("bearer");
      setAuthParamName("X-API-Key");
      setProfileEndpoint("/api/profile");
      setProductsEndpoint("/api/products");
      setOrderEndpoint("/api/orders");
      setOrderMethod("POST");
      setStatusEndpoint("/api/orders/{orderId}");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) {
      setError("يرجى إدخال اسم المزود والكود التعريفي.");
      return;
    }
    if (integrationType === "api" && !baseUrl.trim()) {
      setError("يرجى إدخال رابط الموقع الأساسي (Base URL).");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await saveAdminProvider({
        id: provider.id || undefined,
        name,
        code,
        baseUrl,
        integrationType,
        apiPreset,
        authType,
        authParamName,
        profileEndpoint,
        productsEndpoint,
        orderEndpoint,
        orderMethod,
        statusEndpoint,
        status,
        description,
        notes,
        apiToken: apiToken.trim() || undefined,
      });
      await onSaved("تم حفظ بيانات وإعدادات المزود بنجاح.");
    } catch {
      setError("تعذر حفظ إعدادات المزود.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-container-lowest/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="إعداد مزود الخدمة"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-surface-container border border-surface-container-highest shadow-2xl overflow-hidden">
        <div className="p-5 border-b border-surface-container-highest/50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-primary-container/15 text-primary-container flex items-center justify-center">
              <span className="material-symbols-outlined">hub</span>
            </div>
            <div>
              <h2 className="font-bold text-title-md text-on-surface">
                {provider.id ? `إعداد المزود: ${provider.name}` : "إضافة موقع / مزود خدمة جديد"}
              </h2>
              <p className="text-[11px] text-secondary">
                ضبط رابط التكامل ومفتاح الربط ومسارات الطلبات.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-secondary hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-error-container/30 border border-error/40 text-error text-body-sm font-bold">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-label-md font-bold text-on-surface mb-1.5">
                اسم الموقع / المزود <span className="text-error">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: Top1Store"
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low text-on-surface border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container"
              />
            </div>

            <div>
              <label className="block text-label-md font-bold text-on-surface mb-1.5">
                الكود التعريفي (Code) <span className="text-error">*</span>
              </label>
              <input
                type="text"
                dir="ltr"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="TOP1STORE"
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low text-on-surface border border-surface-container-highest font-mono focus:outline-none focus:ring-1 focus:ring-primary-container"
              />
            </div>

            <div>
              <label className="block text-label-md font-bold text-on-surface mb-1.5">
                نوع التكامل
              </label>
              <select
                value={integrationType}
                onChange={(e) =>
                  setIntegrationType(e.target.value as ProviderIntegrationType)
                }
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low text-on-surface border border-surface-container-highest"
              >
                <option value="api">تكامل API تلقائي</option>
                <option value="manual">تنفيذ يدوي</option>
              </select>
            </div>

            <div>
              <label className="block text-label-md font-bold text-on-surface mb-1.5">
                الحالة
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProviderStatus)}
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low text-on-surface border border-surface-container-highest"
              >
                <option value="active">نشط ومتصل</option>
                <option value="configuration_required">يتطلب إعداد</option>
                <option value="inactive">معطل</option>
              </select>
            </div>
          </div>

          {integrationType === "api" && (
            <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-highest space-y-4">
              <div>
                <label className="block text-label-md font-bold text-on-surface mb-1.5">
                  رابط الموقع الأساسي (Base URL) <span className="text-error">*</span>
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://api.provider.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest font-mono text-body-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-label-md font-bold text-on-surface mb-1.5">
                    نموذج API الجاهز (Preset)
                  </label>
                  <select
                    value={apiPreset}
                    onChange={(e) =>
                      applyPreset(e.target.value as ProviderApiPreset)
                    }
                    className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest"
                  >
                    <option value="top1store">Top1Store API</option>
                    <option value="smm_v2">SMM Panel v2</option>
                    <option value="custom">Custom REST API</option>
                  </select>
                </div>

                <div>
                  <label className="block text-label-md font-bold text-on-surface mb-1.5">
                    طريقة المصادقة (Auth Type)
                  </label>
                  <select
                    value={authType}
                    onChange={(e) =>
                      setAuthType(e.target.value as ProviderAuthType)
                    }
                    className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest"
                  >
                    <option value="api-token">Header: api-token</option>
                    <option value="bearer">Bearer Token</option>
                    <option value="query">Query Parameter</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-label-md font-bold text-on-surface mb-1.5">
                  مفتاح الربط (API Token)
                  {provider.tokenConfigured && (
                    <span className="text-tertiary text-[11px] mr-2">
                      (مضبوط حالياً {provider.maskedToken ?? ""})
                    </span>
                  )}
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1 flex items-center">
                    <input
                      type={showToken ? "text" : "password"}
                      dir="ltr"
                      value={apiToken}
                      onChange={(e) => setApiToken(e.target.value)}
                      placeholder={
                        provider.tokenConfigured
                          ? "اتركه فارغاً للإبقاء على المفتاح الحالي"
                          : "أدخل API Token السري..."
                      }
                      className="w-full h-11 pl-11 pr-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest font-mono text-body-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowToken((v) => !v)}
                      aria-label={showToken ? "إخفاء المفتاح" : "إظهار المفتاح"}
                      className="absolute left-3 text-secondary hover:text-on-surface cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {showToken ? "visibility_off" : "visibility"}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={fetchingCatalog}
                    onClick={handleFetchCatalog}
                    className="h-11 px-4 rounded-xl bg-tertiary/15 text-tertiary border border-tertiary/30 hover:bg-tertiary/25 font-bold text-label-md cursor-pointer flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
                  >
                    <span
                      className={`material-symbols-outlined text-[18px] ${
                        fetchingCatalog ? "animate-spin" : ""
                      }`}
                    >
                      {fetchingCatalog ? "sync" : "cloud_download"}
                    </span>
                    {fetchingCatalog ? "جاري الجلب..." : "جلب البيانات"}
                  </button>
                </div>
              </div>

              {/* Fetched External Products Grouped by Section */}
              {externalProducts.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-surface-container border border-primary-container/30 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-label-md text-primary-container flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[18px]">
                        inventory_2
                      </span>
                      المنتجات المتاحة لدى المزود ({externalProducts.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {categories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setActiveCategory(cat)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            activeCategory === cat
                              ? "bg-primary-container text-on-primary"
                              : "bg-surface-container-high text-secondary hover:text-on-surface"
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="max-h-60 overflow-y-auto space-y-2 pr-0.5">
                    {filteredExternal.map((ext) => (
                      <div
                        key={ext.externalId}
                        className="p-3 rounded-xl bg-surface-container-low border border-surface-container-highest/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-bold text-body-sm text-on-surface">
                              {ext.name}
                            </p>
                            <span className="px-2 py-0.5 rounded bg-surface-container-high text-secondary text-[10px] font-bold">
                              {ext.categoryLabel}
                            </span>
                            {ext.isMultiServer && (
                              <span className="px-2 py-0.5 rounded bg-secondary/15 text-secondary text-[10px] font-bold">
                                متعدد السيرفرات
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-secondary">
                            تكلفة المزود تبدأ من:{" "}
                            <strong className="text-tertiary">
                              {ext.costPrice} ج.م
                            </strong>{" "}
                            • {ext.packages.length} باقات • ID: {ext.externalId}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleImportProduct(ext)}
                          className="h-9 px-3.5 rounded-xl bg-primary-container text-on-primary font-bold text-[12px] hover:brightness-105 cursor-pointer flex items-center gap-1 shrink-0"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            add
                          </span>
                          إضافة للمتجر
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowAdvancedPaths((v) => !v)}
                className="text-label-md font-bold text-primary-container flex items-center gap-1 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {showAdvancedPaths ? "expand_less" : "expand_more"}
                </span>
                مسارات Endpoints المتقدمة
              </button>

              {showAdvancedPaths && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] text-secondary mb-1">
                      Profile / Balance Endpoint
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={profileEndpoint}
                      onChange={(e) => setProfileEndpoint(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-surface-container text-on-surface border border-surface-container-highest font-mono text-[12px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-secondary mb-1">
                      Products Endpoint
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={productsEndpoint}
                      onChange={(e) => setProductsEndpoint(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-surface-container text-on-surface border border-surface-container-highest font-mono text-[12px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-secondary mb-1">
                      Order Endpoint
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={orderEndpoint}
                      onChange={(e) => setOrderEndpoint(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-surface-container text-on-surface border border-surface-container-highest font-mono text-[12px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-secondary mb-1">
                      Status Check Endpoint
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={statusEndpoint}
                      onChange={(e) => setStatusEndpoint(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-surface-container text-on-surface border border-surface-container-highest font-mono text-[12px]"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-label-md font-bold text-on-surface mb-1.5">
              وصف مختصر
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="وصف المزود ونوع المنتجات المدعومة..."
              className="w-full p-3 rounded-xl bg-surface-container-low text-on-surface border border-surface-container-highest resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface font-bold text-label-lg cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary font-bold text-label-lg hover:brightness-105 cursor-pointer disabled:opacity-50"
            >
              {saving ? "جاري الحفظ..." : "حفظ الإعدادات"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
