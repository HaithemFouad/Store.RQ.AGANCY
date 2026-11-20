"use client";

import { useEffect, useMemo, useState } from "react";
import { ProviderDetailsModal } from "@/components/admin/provider/ProviderDetailsModal";
import { ProviderFormModal } from "@/components/admin/provider/ProviderFormModal";
import { ProviderMappingModal } from "@/components/admin/provider/ProviderMappingModal";
import {
  checkAdminProviderConnection,
  deleteAdminProvider,
  fetchAdminProviderMappings,
  fetchAdminProviders,
  PROVIDER_STATUS_LABELS,
  PROVIDER_TYPE_LABELS,
  toggleAdminProviderStatus,
} from "@/lib/mock/admin-provider";
import type {
  ProviderProductMapping,
  ProviderStatus,
  ServiceProvider,
} from "@/lib/types/admin-provider";

const EMPTY_PROVIDER: ServiceProvider = {
  id: "",
  name: "",
  code: "",
  baseUrl: "",
  integrationType: "api",
  apiPreset: "custom",
  authType: "bearer",
  authParamName: "Authorization",
  profileEndpoint: "/api/profile",
  productsEndpoint: "/api/products",
  orderEndpoint: "/api/orders",
  orderMethod: "POST",
  statusEndpoint: "/api/orders/{orderId}",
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
  const [mappings, setMappings] = useState<ProviderProductMapping[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkingId, setCheckingId] = useState<string | null>(null);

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
    try {
      const [provs, maps] = await Promise.all([
        fetchAdminProviders(),
        fetchAdminProviderMappings(),
      ]);
      setProviders(provs);
      setMappings(maps);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([fetchAdminProviders(), fetchAdminProviderMappings()])
      .then(([provs, maps]) => {
        if (active) {
          setProviders(provs);
          setMappings(maps);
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
  const mappedProductsCount = useMemo(
    () => mappings.filter((m) => m.mappingStatus === "mapped").length,
    [mappings]
  );

  const handleCheckConnection = async (provider: ServiceProvider) => {
    setCheckingId(provider.id);
    try {
      const res = await checkAdminProviderConnection(provider.id);
      await reload();
      showToast(res.ok ? "success" : "error", res.message);
    } finally {
      setCheckingId(null);
    }
  };

  const handleToggleStatus = async (provider: ServiceProvider) => {
    await toggleAdminProviderStatus(provider.id);
    await reload();
    showToast("success", `تم تحديث حالة المزود "${provider.name}".`);
  };

  const handleDelete = async (provider: ServiceProvider) => {
    await deleteAdminProvider(provider.id);
    await reload();
    showToast("success", `تم حذف المزود "${provider.name}".`);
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
        ) : filteredProviders.length === 0 ? (
          <div className="p-10 rounded-2xl bg-surface-container border border-dashed border-surface-container-highest text-center space-y-2">
            <span className="material-symbols-outlined text-secondary text-[32px]">
              hub
            </span>
            <p className="font-bold text-body-md text-on-surface">
              لا توجد مزودات مطابقة للبحث
            </p>
            <p className="text-body-sm text-secondary">
              جرّب تعديل كلمات البحث أو أضف مزود خدمة جديد.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredProviders.map((p) => {
              const presetLabel =
                p.apiPreset === "top1store"
                  ? "Top1Store API"
                  : p.apiPreset === "smm_v2"
                    ? "SMM Panel v2"
                    : "Custom REST API";

              return (
                <div
                  key={p.id}
                  className="p-4 sm:p-5 rounded-2xl bg-surface-container border border-surface-container-highest/60 hover:border-primary-container/40 transition-colors"
                >
                  <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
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

                        {p.integrationType === "api" && (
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

                        {p.lastBalance && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary-container font-mono text-[11px] font-bold">
                            <span className="material-symbols-outlined text-[14px]">
                              payments
                            </span>
                            الرصيد: {p.lastBalance}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body-sm text-secondary">
                        {p.integrationType === "api" ? (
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
                              <span>• آخر فحص: {p.lastConnectionCheck}</span>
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
                    <div className="flex flex-wrap items-center gap-2 shrink-0 border-t border-surface-container-highest/40 pt-3 xl:border-t-0 xl:pt-0">
                      {p.integrationType === "api" && (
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

                      {p.id !== "provider-manual" && (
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
    </div>
  );
}
