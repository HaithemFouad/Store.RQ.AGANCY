"use client";

import {
  PROVIDER_STATUS_LABELS,
  PROVIDER_TYPE_LABELS,
} from "@/lib/mock/admin-provider";
import type { ServiceProvider } from "@/lib/types/admin-provider";

export function ProviderDetailsModal({
  provider,
  onClose,
}: {
  provider: ServiceProvider;
  onClose: () => void;
}) {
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
