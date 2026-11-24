"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ProviderCatalogModal } from "@/components/admin/provider/ProviderCatalogModal";
import { ProviderDetailsModal } from "@/components/admin/provider/ProviderDetailsModal";
import { ProviderFormModal } from "@/components/admin/provider/ProviderFormModal";
import { ProviderMappingModal } from "@/components/admin/provider/ProviderMappingModal";
import {
  AdminProvidersApiError,
  checkAdminProviderConnectionApi,
  deleteAdminProviderApi,
  fetchAllProviderCatalogApi,
  fetchAdminProviderBalanceApi,
  fetchAdminProvidersApi,
  fetchProviderChangeHistoryApi,
  fetchRegisteredAdaptersApi,
  PROVIDER_STATUS_LABELS,
  PROVIDER_TYPE_LABELS,
  updateAdminProviderApi,
} from "@/lib/api/admin-providers";
import type {
  CachedProviderCatalogResponse,
  ProductChangeHistoryItem,
  ProviderAdapterDescriptor,
  ProviderStatus,
  ServiceProvider,
} from "@/lib/types/admin-provider";

const EMPTY_PROVIDER: ServiceProvider = {
  id: "",
  name: "",
  code: "",
  baseUrl: "",
  integrationType: "api",
  adapterType: "technorex_compatible",
  authType: "api-token",
  authParamName: "api-token",
  profileEndpoint: "/client/api/profile",
  productsEndpoint: "/client/api/products",
  orderEndpoint: "/client/api/newOrder/{productId}/params",
  orderMethod: "POST",
  statusEndpoint: "/client/api/check",
  status: "configuration_required",
  description: "",
  notes: "",
  tokenConfigured: false,
};

function ProviderStatusBadge({ status }: { status: ProviderStatus }) {
  const tone =
    status === "active"
      ? "bg-tertiary/15 text-tertiary border-tertiary/30"
      : status === "configuration_required"
        ? "bg-primary-container/15 text-primary-container border-primary-container/30"
        : status === "error"
          ? "bg-error-container/40 text-error border-error/40"
          : "bg-surface-container-highest text-secondary border-surface-container-highest";

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-bold whitespace-nowrap ${tone}`}
    >
      {PROVIDER_STATUS_LABELS[status]}
    </span>
  );
}

export function ServiceProvidersManagement() {
  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [adapters, setAdapters] = useState<ProviderAdapterDescriptor[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [fetchingCatalogId, setFetchingCatalogId] = useState<string | null>(null);
  const [balanceLoadingId, setBalanceLoadingId] = useState<string | null>(null);
  const [balanceMeta, setBalanceMeta] = useState<
    Record<string, { currency?: string; updatedAt: string }>
  >({});
  const [catalogTarget, setCatalogTarget] = useState<{
    provider: ServiceProvider;
    initialCatalog: CachedProviderCatalogResponse | null;
  } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyItems, setHistoryItems] = useState<ProductChangeHistoryItem[]>([]);
  const [historyFilterType, setHistoryFilterType] = useState<
    "all" | "price_change" | "availability_change"
  >("all");

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ProviderStatus>(
    "all"
  );
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const [editing, setEditing] = useState<ServiceProvider | null>(null);
  const [details, setDetails] = useState<ServiceProvider | null>(null);
  const [mappingProvider, setMappingProvider] =
    useState<ServiceProvider | null>(null);

  const reload = async () => {
    setLoading(true);
    setErrorMessage(null);
    setErrorStatus(null);
    try {
      const [provs, registeredAdapters] = await Promise.all([
        fetchAdminProvidersApi(),
        fetchRegisteredAdaptersApi(),
      ]);
      setProviders(provs);
      setAdapters(registeredAdapters);
    } catch (err) {
      const message =
        err instanceof AdminProvidersApiError || err instanceof Error
          ? err.message
          : "تعذر تحميل قائمة مزودي الخدمة من الخادم.";
      setErrorMessage(message);
      setErrorStatus(err instanceof AdminProvidersApiError ? err.statusCode : null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([fetchAdminProvidersApi(), fetchRegisteredAdaptersApi()])
      .then(([provs, registeredAdapters]) => {
        if (active) {
          setProviders(provs);
          setAdapters(registeredAdapters);
          setErrorMessage(null);
          setErrorStatus(null);
        }
      })
      .catch((err) => {
        if (active) {
          const message =
            err instanceof AdminProvidersApiError || err instanceof Error
              ? err.message
              : "تعذر تحميل قائمة مزودي الخدمة من الخادم.";
          setErrorMessage(message);
          setErrorStatus(
            err instanceof AdminProvidersApiError ? err.statusCode : null
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const showToast = (tone: "success" | "error", text: string) => {
    setFeedback({ tone, text });
  };

  const filteredProviders = useMemo(() => {
    return providers.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.baseUrl.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [providers, statusFilter, query]);

  const activeCount = useMemo(
    () => providers.filter((p) => p.status === "active").length,
    [providers]
  );
  const apiCount = useMemo(
    () => providers.filter((p) => p.integrationType === "api").length,
    [providers]
  );
  const mappedProductsCount = 0;

  const handleCheckConnection = async (provider: ServiceProvider) => {
    setCheckingId(provider.id);
    try {
      const res = await checkAdminProviderConnectionApi(provider.id);
      if (res.ok && res.balance) {
        setBalanceMeta((prev) => ({
          ...prev,
          [provider.id]: {
            currency: res.currency,
            updatedAt: new Date().toISOString(),
          },
        }));
      }
      await reload();
      showToast(res.ok ? "success" : "error", res.message);
    } catch (err) {
      const message =
        err instanceof AdminProvidersApiError || err instanceof Error
          ? err.message
          : "تعذر فحص الاتصال بالمزود.";
      showToast("error", message);
    } finally {
      setCheckingId(null);
    }
  };

  const handleFetchBalance = async (provider: ServiceProvider) => {
    setBalanceLoadingId(provider.id);
    try {
      const res = await fetchAdminProviderBalanceApi(provider.id);
      const formattedBalance = res.currency
        ? `${res.balance} ${res.currency}`
        : res.balance;
      const updatedAt = new Date().toISOString();
      setProviders((prev) =>
        prev.map((item) =>
          item.id === provider.id
            ? { ...item, lastBalance: formattedBalance }
            : item
        )
      );
      setBalanceMeta((prev) => ({
        ...prev,
        [provider.id]: { currency: res.currency, updatedAt },
      }));
      showToast(
        "success",
        `تم تحديث رصيد "${provider.name}": ${formattedBalance}`
      );
    } catch (err) {
      const message =
        err instanceof AdminProvidersApiError || err instanceof Error
          ? err.message
          : "تعذر جلب رصيد المزود.";
      showToast("error", message);
    } finally {
      setBalanceLoadingId(null);
    }
  };

  const handleFetchAllProducts = async (provider: ServiceProvider) => {
    if (fetchingCatalogId === provider.id) return;
    setFetchingCatalogId(provider.id);
    try {
      const freshCatalog = await fetchAllProviderCatalogApi(provider.id);
      setCatalogTarget({ provider, initialCatalog: freshCatalog });
      await reload();
      showToast(
        "success",
        `تم جلب وتخزين ${freshCatalog.products.length} منتجاً من "${provider.name}".`
      );
    } catch (err) {
      const message =
        err instanceof AdminProvidersApiError || err instanceof Error
          ? err.message
          : "تعذر جلب جميع المنتجات من المزود.";
      showToast("error", message);
    } finally {
      setFetchingCatalogId(null);
    }
  };

  const handleOpenHistory = async () => {
    setHistoryOpen(true);
    setHistoryLoading(true);
    try {
      const items = await fetchProviderChangeHistoryApi();
      setHistoryItems(items);
    } catch (err) {
      showToast(
        "error",
        err instanceof AdminProvidersApiError || err instanceof Error
          ? err.message
          : "تعذر تحميل سجل التغييرات."
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleToggleStatus = async (provider: ServiceProvider) => {
    try {
      const nextStatus: ProviderStatus =
        provider.status === "active" ? "inactive" : "active";
      await updateAdminProviderApi(provider.id, { status: nextStatus });
      await reload();
      showToast("success", `تم تحديث حالة المزود "${provider.name}".`);
    } catch (err) {
      const message =
        err instanceof AdminProvidersApiError || err instanceof Error
          ? err.message
          : "تعذر تحديث حالة المزود.";
      showToast("error", message);
    }
  };

  const handleDelete = async (provider: ServiceProvider) => {
    try {
      await deleteAdminProviderApi(provider.id);
      await reload();
      showToast("success", `تم حذف المزود "${provider.name}".`);
    } catch (err) {
      const message =
        err instanceof AdminProvidersApiError || err instanceof Error
          ? err.message
          : "تعذر حذف المزود.";
      showToast("error", message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-bold text-headline-sm text-on-surface">
              مزودو الخدمات والتكاملات
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary-container text-[11px] font-bold">
              API & التنفيذ
            </span>
          </div>
          <p className="text-body-md text-secondary mt-1">
            أضف وأدر مواقع الشحن وواجهات الـ API الخارجية والتنفيذ اليدوي، واربط المنتجات بالمعرفات الخارجية.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleOpenHistory()}
            className="h-10 px-4 rounded-xl bg-surface-container-high text-on-surface hover:text-primary-container font-bold text-label-md cursor-pointer flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[18px]">
              history
            </span>
            سجل تغييرات المنتجات
          </button>
          <button
            type="button"
            onClick={() => setEditing(EMPTY_PROVIDER)}
            className="h-10 px-5 rounded-xl bg-primary-container text-on-primary font-bold text-label-lg hover:brightness-105 cursor-pointer flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            إضافة موقع / مزود
          </button>
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-body-sm font-bold ${
            feedback.tone === "success"
              ? "bg-tertiary/10 border-tertiary/30 text-tertiary"
              : "bg-error-container/30 border-error/40 text-error"
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px]">
              {feedback.tone === "success" ? "check_circle" : "error"}
            </span>
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 rounded-lg hover:bg-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-highest/50">
          <div className="flex items-center justify-between text-secondary">
            <span className="text-label-md">إجمالي المزودين</span>
            <span className="material-symbols-outlined text-primary-container text-[20px]">
              hub
            </span>
          </div>
          <p className="text-headline-sm font-bold text-on-surface mt-1.5">
            {providers.length}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-highest/50">
          <div className="flex items-center justify-between text-secondary">
            <span className="text-label-md">المزودون النشطون</span>
            <span className="material-symbols-outlined text-tertiary text-[20px]">
              check_circle
            </span>
          </div>
          <p className="text-headline-sm font-bold text-tertiary mt-1.5">
            {activeCount}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-highest/50">
          <div className="flex items-center justify-between text-secondary">
            <span className="text-label-md">تكاملات API</span>
            <span className="material-symbols-outlined text-secondary text-[20px]">
              wifi
            </span>
          </div>
          <p className="text-headline-sm font-bold text-secondary mt-1.5">
            {apiCount}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-highest/50">
          <div className="flex items-center justify-between text-secondary">
            <span className="text-label-md">منتجات مربوطة</span>
            <span className="material-symbols-outlined text-primary-container text-[20px]">
              link
            </span>
          </div>
          <p className="text-headline-sm font-bold text-primary-container mt-1.5">
            {mappedProductsCount}
          </p>
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-highest/50 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-3">
          <div className="relative">
            <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-secondary text-[20px]">
              search
            </span>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="البحث بالاسم أو الكود أو رابط الموقع..."
              className="w-full h-10 pr-10 pl-3 rounded-xl bg-surface-container text-on-surface text-body-sm placeholder:text-secondary focus:outline-none focus:ring-1 focus:ring-primary-container"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | ProviderStatus)
            }
            className="h-10 px-3 rounded-xl bg-surface-container text-on-surface text-body-sm border border-surface-container-highest"
          >
            <option value="all">كل الحالات</option>
            {Object.entries(PROVIDER_STATUS_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </select>
        </div>

        {/* Providers List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-24 rounded-2xl bg-surface-container animate-pulse"
              />
            ))}
          </div>
        ) : errorMessage ? (
          <div className="p-8 rounded-2xl bg-error-container/20 border border-error/30 text-center space-y-3">
            <span className="material-symbols-outlined text-error text-[32px]">
              cloud_off
            </span>
            <p className="font-bold text-body-md text-error">{errorMessage}</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {errorStatus === 401 ? (
                <Link
                  href="/admin/login"
                  className="h-9 px-4 rounded-xl bg-primary-container text-on-primary font-bold text-label-md hover:brightness-105 inline-flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    login
                  </span>
                  إعادة تسجيل الدخول
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => void reload()}
                  className="h-9 px-4 rounded-xl bg-error text-on-error font-bold text-label-md hover:brightness-105 cursor-pointer inline-flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    refresh
                  </span>
                  إعادة المحاولة
                </button>
              )}
            </div>
          </div>
        ) : filteredProviders.length === 0 ? (
          <div className="p-10 rounded-2xl bg-surface-container border border-dashed border-surface-container-highest text-center space-y-2">
            <span className="material-symbols-outlined text-secondary text-[32px]">
              hub
            </span>
            <p className="font-bold text-body-md text-on-surface">
              {providers.length === 0
                ? "لا يوجد مزودو خدمة مسجلون بعد"
                : "لا توجد مزودات مطابقة للبحث"}
            </p>
            <p className="text-body-sm text-secondary">
              {providers.length === 0
                ? "أضف أول مزود خدمة للبدء في ربط الواجهات الخارجية."
                : "جرّب تعديل كلمات البحث أو أضف مزود خدمة جديد."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredProviders.map((p) => {
              const isApiProvider =
                p.integrationType === "api" && p.adapterType !== "manual";
              const matchedAdapter = adapters.find(
                (a) => a.adapterType === p.adapterType
              );
              const presetLabel =
                matchedAdapter?.label ??
                p.adapterType ??
                (p.integrationType === "manual" ? "تنفيذ يدوي" : "REST API");
              const latestBalanceInfo = balanceMeta[p.id];

              return (
                <div
                  key={p.id}
                  className="p-4 sm:p-5 rounded-2xl bg-surface-container border border-surface-container-highest/60 hover:border-primary-container/40 transition-colors"
                >
                  <div className="flex flex-col gap-4">
                    {/* Info */}
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-title-md text-on-surface">
                          {p.name}
                        </h3>
                        <span className="px-2 py-0.5 rounded-md bg-surface-container-high text-secondary font-mono text-[11px] font-bold">
                          {p.code}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                            p.integrationType === "api"
                              ? "bg-secondary/15 text-secondary"
                              : "bg-surface-container-high text-on-surface-variant"
                          }`}
                        >
                          {PROVIDER_TYPE_LABELS[p.integrationType]}
                        </span>
                        <ProviderStatusBadge status={p.status} />

                        {isApiProvider && (
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              p.tokenConfigured
                                ? "bg-tertiary/15 text-tertiary"
                                : "bg-primary-container/15 text-primary-container"
                            }`}
                          >
                            <span className="material-symbols-outlined text-[14px]">
                              key
                            </span>
                            {p.tokenConfigured
                              ? `Token مضبوط${p.maskedToken ? ` (${p.maskedToken})` : ""}`
                              : "يتطلب Token"}
                          </span>
                        )}

                        {isApiProvider && p.lastBalance && (
                          <span
                            title={
                              latestBalanceInfo?.updatedAt
                                ? `آخر تحديث: ${new Date(
                                    latestBalanceInfo.updatedAt
                                  ).toLocaleString("ar-EG")}`
                                : undefined
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary-container font-mono text-[11px] font-bold"
                          >
                            <span className="material-symbols-outlined text-[14px]">
                              payments
                            </span>
                            الرصيد: {p.lastBalance}
                            {latestBalanceInfo?.updatedAt && (
                              <span className="text-[10px] opacity-80">
                                ({new Date(
                                  latestBalanceInfo.updatedAt
                                ).toLocaleTimeString("ar-EG")})
                              </span>
                            )}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body-sm text-secondary">
                        {isApiProvider ? (
                          <>
                            <span className="inline-flex items-center gap-1.5">
                              <span className="material-symbols-outlined text-[16px]">
                                language
                              </span>
                              <span dir="ltr" className="font-mono text-on-surface">
                                {p.baseUrl || "لم يتم تحديد رابط الموقع"}
                              </span>
                            </span>
                            <span>• {presetLabel}</span>
                            {p.lastConnectionCheck && (
                              <span>
                                • آخر فحص:{" "}
                                {new Date(p.lastConnectionCheck).toLocaleString(
                                  "ar-EG"
                                )}
                              </span>
                            )}
                          </>
                        ) : (
                          <span>{p.description}</span>
                        )}
                      </div>

                      {p.lastError && (
                        <div className="p-2.5 rounded-xl bg-error-container/25 border border-error/30 text-error text-[12px] flex items-center gap-2">
                          <span className="material-symbols-outlined text-[16px] shrink-0">
                            warning
                          </span>
                          <span>{p.lastError}</span>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2 border-t border-surface-container-highest/40 pt-3">
                      {isApiProvider && (
                        <>
                          <button
                            type="button"
                            disabled={checkingId === p.id}
                            onClick={() => handleCheckConnection(p)}
                            className="h-9 px-3 rounded-xl bg-secondary/15 text-secondary hover:bg-secondary/25 font-bold text-[12px] cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <span
                              className={`material-symbols-outlined text-[16px] ${
                                checkingId === p.id ? "animate-spin" : ""
                              }`}
                            >
                              {checkingId === p.id ? "sync" : "wifi"}
                            </span>
                            فحص الربط
                          </button>

                          <button
                            type="button"
                            disabled={fetchingCatalogId === p.id}
                            onClick={() => void handleFetchAllProducts(p)}
                            className="h-9 px-3 rounded-xl bg-primary-container/15 text-primary-container hover:bg-primary-container/25 font-bold text-[12px] cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <span
                              className={`material-symbols-outlined text-[16px] ${
                                fetchingCatalogId === p.id ? "animate-spin" : ""
                              }`}
                            >
                              {fetchingCatalogId === p.id
                                ? "sync"
                                : "cloud_download"}
                            </span>
                            {fetchingCatalogId === p.id
                              ? "جاري الجلب..."
                              : "جلب جميع المنتجات"}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setCatalogTarget({
                                provider: p,
                                initialCatalog: null,
                              })
                            }
                            className="h-9 px-3 rounded-xl bg-surface-container-high text-on-surface hover:text-primary-container font-bold text-[12px] cursor-pointer flex items-center gap-1.5"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              inventory_2
                            </span>
                            عرض الكتالوج
                          </button>

                          <button
                            type="button"
                            disabled={balanceLoadingId === p.id}
                            onClick={() => handleFetchBalance(p)}
                            className="h-9 px-3 rounded-xl bg-tertiary/15 text-tertiary hover:bg-tertiary/25 font-bold text-[12px] cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <span
                              className={`material-symbols-outlined text-[16px] ${
                                balanceLoadingId === p.id ? "animate-spin" : ""
                              }`}
                            >
                              {balanceLoadingId === p.id
                                ? "sync"
                                : "account_balance_wallet"}
                            </span>
                            {balanceLoadingId === p.id
                              ? "جاري الجلب..."
                              : "جلب الرصيد"}
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => setEditing(p)}
                        className="h-9 px-3 rounded-xl bg-primary-container/15 text-primary-container hover:bg-primary-container/25 font-bold text-[12px] cursor-pointer flex items-center gap-1.5"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          edit
                        </span>
                        {p.integrationType === "api" ? "إعداد الربط" : "تعديل"}
                      </button>

                      <button
                        type="button"
                        onClick={() => setMappingProvider(p)}
                        className="h-9 px-3 rounded-xl bg-surface-container-high text-on-surface hover:text-primary-container font-bold text-[12px] cursor-pointer flex items-center gap-1.5"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          link
                        </span>
                        ربط المنتجات
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleStatus(p)}
                        className={`h-9 px-3 rounded-xl font-bold text-[12px] cursor-pointer ${
                          p.status === "active"
                            ? "bg-surface-container-high text-secondary hover:text-on-surface"
                            : "bg-tertiary/15 text-tertiary"
                        }`}
                      >
                        {p.status === "active" ? "تعطيل" : "تفعيل"}
                      </button>

                      <Link
                        href={`/admin/provider/${p.id}`}
                        className="h-9 px-3 rounded-xl bg-primary-container/15 text-primary-container hover:bg-primary-container/25 font-bold text-[12px] flex items-center gap-1.5"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          webhook
                        </span>
                        الويب هوك والتوافق
                      </Link>

                      <button
                        type="button"
                        onClick={() => setDetails(p)}
                        aria-label="عرض التفاصيل"
                        className="w-9 h-9 rounded-xl bg-surface-container-high text-secondary hover:text-on-surface cursor-pointer flex items-center justify-center"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          visibility
                        </span>
                      </button>

                      {p.integrationType !== "manual" &&
                        p.adapterType !== "manual" && (
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          aria-label="حذف المزود"
                          className="w-9 h-9 rounded-xl bg-error-container/30 text-error hover:bg-error-container/50 cursor-pointer flex items-center justify-center"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            delete
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modals */}
      {editing && (
        <ProviderFormModal
          provider={editing}
          adapters={adapters}
          onCancel={() => setEditing(null)}
          onSaved={async (msg) => {
            setEditing(null);
            await reload();
            showToast("success", msg);
          }}
        />
      )}

      {details && (
        <ProviderDetailsModal
          provider={details}
          onClose={() => setDetails(null)}
          onUpdated={reload}
        />
      )}

      {mappingProvider && (
        <ProviderMappingModal
          provider={mappingProvider}
          onClose={() => {
            setMappingProvider(null);
            void reload();
          }}
        />
      )}

      {catalogTarget && (
        <ProviderCatalogModal
          provider={catalogTarget.provider}
          initialCatalog={catalogTarget.initialCatalog}
          onClose={() => setCatalogTarget(null)}
          onToast={showToast}
        />
      )}

      {historyOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-container-lowest/80 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="سجل تغييرات المنتجات"
        >
          <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl bg-surface-container border border-surface-container-highest shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-surface-container-highest/50 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-title-md text-on-surface">
                  سجل تغييرات أسعار وتوفر المنتجات
                </h3>
                <p className="text-[11px] text-secondary">
                  تاريخ تغييرات التكلفة، نسبة الربح، سعر البيع، وحالة التوفر.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="إغلاق"
                className="p-1.5 rounded-lg text-secondary hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            <div className="p-4 border-b border-surface-container-highest/40 flex flex-wrap gap-2">
              {[
                { key: "all", label: "الكل" },
                { key: "price_change", label: "تغيير السعر" },
                { key: "availability_change", label: "تغيير التوفر" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() =>
                    setHistoryFilterType(
                      tab.key as "all" | "price_change" | "availability_change"
                    )
                  }
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    historyFilterType === tab.key
                      ? "bg-primary-container text-on-primary"
                      : "bg-surface-container-low text-secondary"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
              {historyLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-16 rounded-xl bg-surface-container-low animate-pulse"
                    />
                  ))}
                </div>
              ) : historyItems.filter(
                  (h) =>
                    historyFilterType === "all" ||
                    h.changeType === historyFilterType
                ).length === 0 ? (
                <p className="text-center text-body-sm text-secondary py-8">
                  لا توجد تغييرات مسجلة حتى الآن.
                </p>
              ) : (
                historyItems
                  .filter(
                    (h) =>
                      historyFilterType === "all" ||
                      h.changeType === historyFilterType
                  )
                  .map((h) => (
                    <div
                      key={h.id}
                      className="p-3.5 rounded-xl bg-surface-container-low border border-surface-container-highest/50 space-y-1 text-body-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-on-surface">
                            {h.productName}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-surface-container-high text-[10px] font-bold text-secondary">
                            {h.providerName}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              h.changeType === "price_change"
                                ? "bg-primary-container/15 text-primary-container"
                                : "bg-secondary/15 text-secondary"
                            }`}
                          >
                            {h.changeType === "price_change"
                              ? "Price Change"
                              : "Availability Change"}
                          </span>
                        </div>
                        <span className="text-[11px] text-secondary font-mono">
                          {new Date(h.changedAt).toLocaleString("ar-EG")}
                        </span>
                      </div>
                      {h.changeType === "price_change" ? (
                        <p className="text-xs text-secondary">
                          التكلفة: {h.oldPrice} ←{" "}
                          <strong className="text-on-surface">{h.newPrice}</strong>
                          {h.profitMarginPct !== null && (
                            <>
                              {" "}
                              • هامش الربح: {h.profitMarginPct}% • سعر البيع:{" "}
                              {h.oldSellPrice} ←{" "}
                              <strong className="text-primary-container">
                                {h.newSellPrice}
                              </strong>
                            </>
                          )}
                        </p>
                      ) : (
                        <p className="text-xs text-secondary">
                          التوفر: {h.oldAvailability} ←{" "}
                          <strong className="text-on-surface">
                            {h.newAvailability}
                          </strong>
                        </p>
                      )}
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
