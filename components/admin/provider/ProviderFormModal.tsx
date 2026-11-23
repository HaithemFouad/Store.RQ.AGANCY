"use client";

import { useState } from "react";
import {
  AdminProvidersApiError,
  createAdminProviderApi,
  updateAdminProviderApi,
  updateAdminProviderCredentialsApi,
} from "@/lib/api/admin-providers";
import type {
  ProviderAdapterDescriptor,
  ProviderAdapterType,
  ProviderAuthType,
  ProviderIntegrationType,
  ProviderStatus,
  ServiceProvider,
} from "@/lib/types/admin-provider";

interface ProviderFormModalProps {
  provider: ServiceProvider;
  adapters: ProviderAdapterDescriptor[];
  onCancel: () => void;
  onSaved: (message: string) => Promise<void>;
}

export function ProviderFormModal({
  provider,
  adapters,
  onCancel,
  onSaved,
}: ProviderFormModalProps) {
  const [name, setName] = useState(provider.name);
  const [code, setCode] = useState(provider.code);
  const [integrationType, setIntegrationType] =
    useState<ProviderIntegrationType>(provider.integrationType);
  const [adapterType, setAdapterType] = useState<ProviderAdapterType>(
    provider.adapterType ?? "technorex_compatible"
  );
  const [baseUrl, setBaseUrl] = useState(provider.baseUrl);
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
  const [defaultSourceCurrency, setDefaultSourceCurrency] = useState(
    provider.defaultSourceCurrency ?? ""
  );
  const [defaultPricingMode, setDefaultPricingMode] = useState(
    provider.defaultPricingMode ?? "AUTO_FROM_PRODUCT"
  );

  const [apiToken, setApiToken] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [showAdvancedPaths, setShowAdvancedPaths] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const applyAdapter = (nextAdapterType: ProviderAdapterType) => {
    setAdapterType(nextAdapterType);
    const descriptor = adapters.find((a) => a.adapterType === nextAdapterType);

    if (nextAdapterType === "manual") {
      setIntegrationType("manual");
      return;
    }

    setIntegrationType("api");
    if (!descriptor) {
      return;
    }

    if (!provider.id || !baseUrl.trim()) {
      setBaseUrl(descriptor.defaultBaseUrl);
    }
    setAuthType(descriptor.defaultAuthType);
    setAuthParamName(descriptor.defaultAuthParamName);
    setOrderMethod(descriptor.defaultOrderMethod);
    setProfileEndpoint(descriptor.defaultEndpoints.profile);
    setProductsEndpoint(descriptor.defaultEndpoints.products);
    setOrderEndpoint(descriptor.defaultEndpoints.order);
    setStatusEndpoint(descriptor.defaultEndpoints.status);
    const isTop1Store =
      nextAdapterType === "top1store" ||
      code.trim().toUpperCase() === "TOP1STORE" ||
      name.trim().toUpperCase().includes("TOP1STORE");
    if (isTop1Store && !defaultSourceCurrency) {
      setDefaultSourceCurrency("USD");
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
      const resolvedAdapterType: ProviderAdapterType =
        integrationType === "manual" ? "manual" : adapterType;

      const credentialsPayload = {
        ...(apiToken.trim() ? { apiToken: apiToken.trim() } : {}),
        ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
        ...(apiSecret.trim() ? { apiSecret: apiSecret.trim() } : {}),
        ...(webhookSecret.trim() ? { webhookSecret: webhookSecret.trim() } : {}),
      };

      const providerPayload = {
        name,
        code,
        baseUrl: integrationType === "manual" ? "" : baseUrl,
        integrationType,
        adapterType: resolvedAdapterType,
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
        defaultSourceCurrency: defaultSourceCurrency.trim()
          ? defaultSourceCurrency.trim().toUpperCase()
          : null,
        defaultPricingMode,
      };

      if (provider.id) {
        await updateAdminProviderApi(provider.id, providerPayload);
        if (Object.keys(credentialsPayload).length > 0) {
          await updateAdminProviderCredentialsApi(
            provider.id,
            credentialsPayload
          );
        }
      } else {
        await createAdminProviderApi({
          ...providerPayload,
          ...credentialsPayload,
        });
      }
      await onSaved("تم حفظ بيانات وإعدادات المزود بنجاح.");
    } catch (err) {
      setError(
        err instanceof AdminProvidersApiError || err instanceof Error
          ? err.message
          : "تعذر حفظ إعدادات المزود."
      );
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
                onChange={(e) => {
                  const nextType = e.target.value as ProviderIntegrationType;
                  if (nextType === "manual") {
                    setIntegrationType("manual");
                    setAdapterType("manual");
                  } else {
                    const nextAdapter =
                      adapterType === "manual"
                        ? (adapters.find((a) => a.adapterType !== "manual")
                            ?.adapterType ?? "technorex_compatible")
                        : adapterType;
                    applyAdapter(nextAdapter);
                  }
                }}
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
                    نوع المحول (Adapter Type)
                  </label>
                  <select
                    value={adapterType}
                    onChange={(e) =>
                      applyAdapter(e.target.value as ProviderAdapterType)
                    }
                    className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest"
                  >
                    {adapters.length > 0 ? (
                      adapters
                        .filter((a) => a.adapterType !== "manual")
                        .map((a) => (
                          <option key={a.adapterType} value={a.adapterType}>
                            {a.label}
                          </option>
                        ))
                    ) : (
                      <option value={adapterType} disabled>
                        لا توجد محولات مسجلة من الخادم
                      </option>
                    )}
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
                    <option value="key_secret">API Key + Secret</option>
                    <option value="hmac">HMAC Signature</option>
                  </select>
                </div>

                <div>
                  <label className="block text-label-md font-bold text-on-surface mb-1.5">
                    العملة الافتراضية للمزود
                  </label>
                  <select
                    value={defaultSourceCurrency}
                    onChange={(e) => setDefaultSourceCurrency(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest"
                  >
                    <option value="">تلقائي من استجابة الـ API</option>
                    <option value="USD">دولار أمريكي (USD)</option>
                    <option value="EGP">جنيه مصري (EGP)</option>
                    <option value="SAR">ريال سعودي (SAR)</option>
                    <option value="EUR">يورو (EUR)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-label-md font-bold text-on-surface mb-1.5">
                    استراتيجية التسعير الافتراضية
                  </label>
                  <select
                    value={defaultPricingMode}
                    onChange={(e) =>
                      setDefaultPricingMode(
                        e.target.value as typeof defaultPricingMode
                      )
                    }
                    className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest"
                  >
                    <option value="AUTO_FROM_PRODUCT">
                      تلقائي حسب نوع كل منتج
                    </option>
                    <option value="UNIT_PRICE">سعر وحدة (UNIT_PRICE)</option>
                    <option value="FIXED_PACKAGE_PRICE">
                      سعر باقة ثابتة (FIXED_PACKAGE_PRICE)
                    </option>
                    <option value="PER_1000_PRICE">
                      سعر لكل 1000 وحدة (PER_1000_PRICE)
                    </option>
                    <option value="QUANTITY_BASED_PRICE">
                      حسب الكميات المحددة (QUANTITY_BASED_PRICE)
                    </option>
                  </select>
                </div>
              </div>

              {(authType === "api-token" ||
                authType === "bearer" ||
                authType === "query" ||
                provider.tokenConfigured) && (
                <div>
                  <label className="block text-label-md font-bold text-on-surface mb-1.5">
                    مفتاح الربط (API Token)
                    {provider.tokenConfigured && (
                      <span className="text-tertiary text-[11px] mr-2">
                        (مضبوط حالياً {provider.maskedToken ?? ""})
                      </span>
                    )}
                  </label>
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
                </div>
              )}

              {(authType === "key_secret" ||
                authType === "hmac" ||
                provider.hasApiKey ||
                provider.hasApiSecret) && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-label-md font-bold text-on-surface mb-1.5">
                        API Key
                        {provider.hasApiKey && (
                          <span className="text-tertiary text-[11px] mr-2">
                            (مضبوط)
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        dir="ltr"
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder={
                          provider.hasApiKey
                            ? "اتركه فارغاً للإبقاء على الحالي"
                            : "أدخل API Key..."
                        }
                        className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest font-mono text-body-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-label-md font-bold text-on-surface mb-1.5">
                        API Secret
                        {provider.hasApiSecret && (
                          <span className="text-tertiary text-[11px] mr-2">
                            (مضبوط)
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        dir="ltr"
                        value={apiSecret}
                        onChange={(e) => setApiSecret(e.target.value)}
                        placeholder={
                          provider.hasApiSecret
                            ? "اتركه فارغاً للإبقاء على الحالي"
                            : "أدخل API Secret..."
                        }
                        className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest font-mono text-body-sm"
                      />
                    </div>
                  </div>
                  {(authType === "hmac" || provider.hasWebhookSecret) && (
                    <div>
                      <label className="block text-label-md font-bold text-on-surface mb-1.5">
                        Webhook / HMAC Secret
                        {provider.hasWebhookSecret && (
                          <span className="text-tertiary text-[11px] mr-2">
                            (مضبوط)
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        dir="ltr"
                        value={webhookSecret}
                        onChange={(e) => setWebhookSecret(e.target.value)}
                        placeholder={
                          provider.hasWebhookSecret
                            ? "اتركه فارغاً للإبقاء على الحالي"
                            : "أدخل Webhook / HMAC Secret..."
                        }
                        className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest font-mono text-body-sm"
                      />
                    </div>
                  )}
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
