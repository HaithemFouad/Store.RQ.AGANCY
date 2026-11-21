"use client";

import { useState } from "react";
import {
  AdminProvidersApiError,
  PROVIDER_STATUS_LABELS,
  PROVIDER_TYPE_LABELS,
  syncProviderCatalogApi,
  updateProviderSyncSettingsApi,
} from "@/lib/api/admin-providers";
import type { ServiceProvider } from "@/lib/types/admin-provider";

export function ProviderDetailsModal({
  provider,
  onClose,
  onUpdated,
}: {
  provider: ServiceProvider;
  onClose: () => void;
  onUpdated?: () => Promise<void> | void;
}) {
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(
    provider.autoSyncEnabled ?? true
  );
  const [syncing, setSyncing] = useState(false);
  const [togglingAutoSync, setTogglingAutoSync] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const handleManualSync = async () => {
    setSyncing(true);
    setSyncFeedback(null);
    try {
      const res = await syncProviderCatalogApi(provider.id);
      const stats = res.stats;
      setSyncFeedback({
        tone: "success",
        text: stats
          ? `تمت المزامنة بنجاح: مراجعة ${stats.reviewedCount} منتج، تغير سعر ${stats.priceChangedCount}، غير متاح ${stats.becameUnavailableCount}، عاد للتوفر ${stats.becameAvailableCount}.`
          : "تمت مزامنة الأسعار والتوفر بنجاح.",
      });
      await onUpdated?.();
    } catch (err) {
      setSyncFeedback({
        tone: "error",
        text:
          err instanceof AdminProvidersApiError || err instanceof Error
            ? err.message
            : "تعذر تنفيذ المزامنة اليدوية.",
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleToggleAutoSync = async () => {
    const nextVal = !autoSyncEnabled;
    setTogglingAutoSync(true);
    setSyncFeedback(null);
    try {
      const res = await updateProviderSyncSettingsApi(provider.id, nextVal);
      setAutoSyncEnabled(res.autoSyncEnabled);
      setSyncFeedback({
        tone: "success",
        text: res.autoSyncEnabled
          ? "تم تفعيل المزامنة التلقائية كل 24 ساعة."
          : "تم إيقاف المزامنة التلقائية لهذا المزود.",
      });
      await onUpdated?.();
    } catch (err) {
      setSyncFeedback({
        tone: "error",
        text:
          err instanceof AdminProvidersApiError || err instanceof Error
            ? err.message
            : "تعذر تحديث إعدادات المزامنة.",
      });
    } finally {
      setTogglingAutoSync(false);
    }
  };
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-container-lowest/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`تفاصيل ${provider.name}`}
    >
      <div className="w-full max-w-lg rounded-2xl bg-surface-container border border-surface-container-highest shadow-2xl overflow-hidden">
        <div className="p-5 border-b border-surface-container-highest/50 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-title-md text-on-surface">
              تفاصيل المزود: {provider.name}
            </h3>
            <p className="text-[11px] text-secondary font-mono">
              {provider.code}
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

        <div className="p-5 space-y-3 text-body-sm">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-surface-container-low">
              <p className="text-[11px] text-secondary">الحالة</p>
              <p className="font-bold text-on-surface mt-0.5">
                {PROVIDER_STATUS_LABELS[provider.status]}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-surface-container-low">
              <p className="text-[11px] text-secondary">نوع التكامل</p>
              <p className="font-bold text-on-surface mt-0.5">
                {PROVIDER_TYPE_LABELS[provider.integrationType]}
              </p>
            </div>
          </div>

          {provider.integrationType === "api" && (
            <div className="p-3.5 rounded-xl bg-surface-container-low space-y-2">
              <div>
                <p className="text-[11px] text-secondary">Base URL</p>
                <p dir="ltr" className="font-mono text-primary-container text-right">
                  {provider.baseUrl || "غير محدد"}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-surface-container-highest/40">
                <div>
                  <p className="text-[11px] text-secondary">المصادقة</p>
                  <p className="font-mono text-on-surface">
                    {provider.authType} ({provider.authParamName})
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-secondary">الرصيد المتاح</p>
                  <p className="font-bold text-tertiary">
                    {provider.lastBalance ?? "غير متوفر"}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-surface-container-highest/40">
                <div>
                  <p className="text-[11px] text-secondary">نوع المحول (Adapter)</p>
                  <p dir="ltr" className="font-mono text-on-surface text-right">
                    {provider.adapterType ?? "غير محدد"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-secondary">حالة التوثيق (Token)</p>
                  <p dir="ltr" className="font-mono text-on-surface text-right">
                    {provider.tokenConfigured
                      ? provider.maskedToken || "مُهيأ"
                      : "غير مُهيأ"}
                  </p>
                </div>
              </div>
              {(provider.lastConnectionCheck || provider.lastError) && (
                <div className="pt-1 border-t border-surface-container-highest/40 space-y-1">
                  {provider.lastConnectionCheck && (
                    <div>
                      <p className="text-[11px] text-secondary">آخر فحص اتصال</p>
                      <p dir="ltr" className="font-mono text-xs text-on-surface text-right">
                        {new Date(provider.lastConnectionCheck).toLocaleString("ar-EG")}
                      </p>
                    </div>
                  )}
                  {provider.lastError && (
                    <div>
                      <p className="text-[11px] text-error">آخر خطأ اتصال</p>
                      <p className="text-xs text-error break-words">
                        {provider.lastError}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {provider.integrationType === "api" && provider.adapterType !== "manual" && (
            <div className="p-3.5 rounded-xl bg-surface-container-low space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-label-md text-on-surface">
                  إعدادات ومعلومات المزامنة (كل 24 ساعة)
                </p>
                <span className="px-2 py-0.5 rounded-full bg-surface-container-high text-[11px] font-bold text-secondary">
                  الحالة:{" "}
                  {provider.syncStatus === "running"
                    ? "قيد التنفيذ"
                    : provider.syncStatus === "success"
                      ? "ناجحة"
                      : provider.syncStatus === "failed"
                        ? "فشلت"
                        : "خاملة"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <p className="text-[11px] text-secondary">آخر جلب للكتالوج</p>
                  <p className="font-mono text-on-surface">
                    {provider.lastCatalogFetchAt
                      ? new Date(provider.lastCatalogFetchAt).toLocaleString("ar-EG")
                      : "لم يتم بعد"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-secondary">آخر مزامنة ناجحة</p>
                  <p className="font-mono text-on-surface">
                    {provider.lastSyncedAt
                      ? new Date(provider.lastSyncedAt).toLocaleString("ar-EG")
                      : "لم تتم بعد"}
                  </p>
                </div>
              </div>

              {provider.lastSyncStats && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1.5 border-t border-surface-container-highest/40 text-center">
                  <div className="p-2 rounded-lg bg-surface-container">
                    <p className="text-[10px] text-secondary">تمت مراجعتها</p>
                    <p className="font-bold text-on-surface">
                      {provider.lastSyncStats.reviewedCount}
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-surface-container">
                    <p className="text-[10px] text-secondary">تغير سعرها</p>
                    <p className="font-bold text-primary-container">
                      {provider.lastSyncStats.priceChangedCount}
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-surface-container">
                    <p className="text-[10px] text-secondary">أصبحت غير متاحة</p>
                    <p className="font-bold text-error">
                      {provider.lastSyncStats.becameUnavailableCount}
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-surface-container">
                    <p className="text-[10px] text-secondary">عادت للتوفر</p>
                    <p className="font-bold text-tertiary">
                      {provider.lastSyncStats.becameAvailableCount}
                    </p>
                  </div>
                </div>
              )}

              {provider.syncError && (
                <p className="text-xs text-error break-words">
                  آخر خطأ مزامنة: {provider.syncError}
                </p>
              )}

              {syncFeedback && (
                <p
                  className={`text-xs font-bold ${
                    syncFeedback.tone === "success"
                      ? "text-tertiary"
                      : "text-error"
                  }`}
                >
                  {syncFeedback.text}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-surface-container-highest/40">
                <button
                  type="button"
                  disabled={togglingAutoSync}
                  onClick={() => void handleToggleAutoSync()}
                  className={`h-9 px-3 rounded-xl font-bold text-xs cursor-pointer flex items-center gap-1.5 ${
                    autoSyncEnabled
                      ? "bg-tertiary/15 text-tertiary"
                      : "bg-surface-container-high text-secondary"
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {autoSyncEnabled ? "toggle_on" : "toggle_off"}
                  </span>
                  المزامنة التلقائية: {autoSyncEnabled ? "مفعلة" : "متوقفة"}
                </button>

                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => void handleManualSync()}
                  className="h-9 px-3.5 rounded-xl bg-primary-container text-on-primary font-bold text-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  <span
                    className={`material-symbols-outlined text-[16px] ${
                      syncing ? "animate-spin" : ""
                    }`}
                  >
                    sync
                  </span>
                  {syncing ? "جاري المزامنة..." : "مزامنة يدوية الآن"}
                </button>
              </div>
            </div>
          )}

          {provider.description && (
            <div className="p-3.5 rounded-xl bg-surface-container-low">
              <p className="text-[11px] text-secondary mb-1">الوصف</p>
              <p className="text-on-surface">{provider.description}</p>
            </div>
          )}
        </div>

        <div className="p-4 bg-surface-container-low border-t border-surface-container-highest/40 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-primary-container text-on-primary font-bold text-label-lg cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
}
