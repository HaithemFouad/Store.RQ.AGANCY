"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getProviderWebhookConfigApi,
  listProviderWebhookEventsApi,
  regenerateProviderWebhookSecretApi,
  runProviderCompatibilityTestApi,
  sendTestWebhookApi,
  updateAdminProviderApi,
  type ProviderCompatibilityResult,
  type ProviderWebhookConfig,
  type ProviderWebhookEventItem,
} from "@/lib/api/admin-providers";

export function ProviderWebhookAndCompatPanel({
  providerId,
  providerName,
}: {
  providerId: string;
  providerName: string;
}) {
  const [config, setConfig] = useState<ProviderWebhookConfig | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [events, setEvents] = useState<ProviderWebhookEventItem[]>([]);
  const [selectedEvent, setSelectedEvent] =
    useState<ProviderWebhookEventItem | null>(null);
  const [compat, setCompat] = useState<ProviderCompatibilityResult | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadConfig = useCallback(
    async (revealSecret = false) => {
      const cfg = await getProviderWebhookConfigApi(providerId, revealSecret);
      setConfig(cfg);
    },
    [providerId]
  );

  const loadEvents = useCallback(async () => {
    const list = await listProviderWebhookEventsApi(providerId);
    setEvents(list);
  }, [providerId]);

  useEffect(() => {
    void loadConfig(false);
    void loadEvents();
    const timer = window.setInterval(() => {
      if (!document.hidden) void loadEvents();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [loadConfig, loadEvents]);

  const handleToggleReveal = async () => {
    const next = !revealed;
    setRevealed(next);
    await loadConfig(next);
  };

  const handleCopyUrl = async () => {
    const cfg = revealed
      ? config
      : await getProviderWebhookConfigApi(providerId, true);
    if (!cfg) return;
    await navigator.clipboard.writeText(cfg.webhookUrl);
    setNotice("تم نسخ رابط الويب هوك.");
  };

  const handleRegenerate = async () => {
    if (!window.confirm("سيتم إبطال الرابط القديم فوراً. هل تريد المتابعة؟")) {
      return;
    }
    setBusyAction("regen");
    try {
      await regenerateProviderWebhookSecretApi(providerId);
      setRevealed(false);
      await loadConfig(false);
      setNotice("تمت إعادة توليد سر الويب هوك بنجاح.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleWebhook = async () => {
    if (!config) return;
    setBusyAction("toggle");
    try {
      await updateAdminProviderApi(providerId, {
        webhookEnabled: !config.webhookEnabled,
      });
      await loadConfig(revealed);
      setNotice(
        !config.webhookEnabled ? "تم تفعيل الويب هوك." : "تم إيقاف الويب هوك."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendTest = async () => {
    setBusyAction("test");
    try {
      const res = await sendTestWebhookApi(providerId);
      await loadEvents();
      setNotice(
        res.ok
          ? "تم إرسال ويب هوك تجريبي وتسجيله بنجاح."
          : `فشل الاختبار (HTTP ${res.status})${res.detail ? `: ${res.detail.slice(0, 180)}` : "."}`
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "تعذر إرسال الاختبار.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleCompatibility = async () => {
    setBusyAction("compat");
    try {
      const res = await runProviderCompatibilityTestApi(providerId);
      setCompat(res);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {notice && (
        <div className="rounded-xl bg-primary-container/15 border border-primary-container/30 px-4 py-2.5 text-sm text-primary-container">
          {notice}
        </div>
      )}

      {/* Webhook Config Section */}
      <div className="rounded-2xl bg-surface-container p-5 border border-surface-container-highest space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-on-surface">
              رابط الويب هوك — {providerName}
            </h2>
            <p className="text-xs text-on-surface-variant mt-1">
              ملاحظة: ليس كل مزود يدعم الويب هوك؛ حتى في حال عدم دعمه، المزامنة الدورية التكيفية تعمل تلقائياً.
            </p>
          </div>
          <button
            type="button"
            disabled={busyAction !== null || !config}
            onClick={() => void handleToggleWebhook()}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              config?.webhookEnabled
                ? "bg-tertiary/15 text-tertiary"
                : "bg-surface-container-high text-secondary"
            }`}
          >
            {config?.webhookEnabled ? "مفعّل (إيقاف)" : "معطّل (تفعيل)"}
          </button>
        </div>

        <div className="rounded-xl bg-surface-container-high p-3 flex flex-wrap items-center justify-between gap-2">
          <code
            className="text-xs font-mono text-on-surface break-all flex-1"
            dir="ltr"
          >
            {config?.webhookUrl || "جاري التحميل..."}
          </code>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleToggleReveal()}
              className="px-3 py-1.5 rounded-lg bg-surface-container text-xs font-semibold cursor-pointer"
            >
              {revealed ? "إخفاء" : "إظهار"}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyUrl()}
              className="px-3 py-1.5 rounded-lg bg-primary-container/20 text-primary-container text-xs font-semibold cursor-pointer"
            >
              نسخ
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleSendTest()}
            className="px-4 py-2 rounded-xl bg-tertiary/15 text-tertiary text-xs font-bold cursor-pointer"
          >
            {busyAction === "test" ? "جاري الإرسال..." : "إرسال ويب هوك تجريبي"}
          </button>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleRegenerate()}
            className="px-4 py-2 rounded-xl bg-error-container/30 text-error text-xs font-bold cursor-pointer"
          >
            إعادة توليد السر
          </button>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleCompatibility()}
            className="px-4 py-2 rounded-xl bg-primary-container/20 text-primary-container text-xs font-bold cursor-pointer"
          >
            {busyAction === "compat" ? "جاري الفحص..." : "اختبار التوافق"}
          </button>
        </div>
      </div>

      {/* Compatibility Test Results */}
      {compat && (
        <div className="rounded-2xl bg-surface-container p-5 border border-surface-container-highest space-y-3">
          <h3 className="text-sm font-bold text-on-surface">
            نتيجة اختبار التوافق: {compat.suggestion}
          </h3>
          <div className="space-y-2">
            {compat.checks.map((c) => (
              <div
                key={c.key}
                className={`p-3 rounded-xl text-xs border ${
                  c.ok
                    ? "bg-tertiary/10 border-tertiary/30 text-tertiary"
                    : "bg-error/10 border-error/30 text-error"
                }`}
              >
                <div className="font-bold">{c.label}</div>
                <div className="mt-1 text-on-surface">{c.message}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Onboarding Checklist */}
      <div className="rounded-2xl bg-surface-container p-5 border border-surface-container-highest space-y-2">
        <h3 className="text-sm font-bold text-on-surface">
          خطوات إضافة مزود جديد
        </h3>
        <ol className="list-decimal list-inside text-xs text-on-surface-variant space-y-1">
          <li>احصل على رابط الـ API (https) و الـ API Token من لوحة المزود.</li>
          <li>أضف عنوان IP الخادم الخارجي في القائمة البيضاء لدى المزود (لتفادي رمز 123).</li>
          <li>أضف المزود ثم شغّل زر <strong>اختبار التوافق</strong> أعلاه.</li>
          <li>استورد المنتجات واربط كل منتج في المتجر بمعرّف المزود.</li>
          <li>انسخ رابط الويب هوك وألصقه في لوحة المزود إن وُجد الحقل.</li>
          <li>اختبر بطلب رخيص وتابع تحديث الحالة المباشر.</li>
        </ol>
      </div>

      {/* Latest Webhook Events */}
      <div className="rounded-2xl bg-surface-container p-5 border border-surface-container-highest space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-on-surface">
            آخر أحداث الويب هوك المستلمة (تحديث تلقائي كل 5 ثوانٍ)
          </h3>
          <span className="text-xs text-on-surface-variant">
            {events.length} حدث
          </span>
        </div>

        {events.length === 0 ? (
          <p className="text-xs text-on-surface-variant">
            لم يتم استلام أي أحداث بعد. جرّب الضغط على &quot;إرسال ويب هوك تجريبي&quot;.
          </p>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {events.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => setSelectedEvent(ev)}
                className="w-full text-right p-3 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-xs flex flex-wrap items-center justify-between gap-2 cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-primary-container">
                    {ev.method}
                  </span>
                  <span className="text-on-surface">{ev.processingResult}</span>
                  <span className="text-on-surface-variant" dir="ltr">
                    {ev.sourceIp}
                  </span>
                </div>
                <span className="text-on-surface-variant">
                  {new Date(ev.createdAt).toLocaleString("ar-EG")}
                </span>
              </button>
            ))}
          </div>
        )}

        {selectedEvent && (
          <div className="rounded-xl bg-surface-container-highest p-4 text-xs space-y-2">
            <div className="flex justify-between items-center">
              <strong>تفاصيل الحدث ({selectedEvent.method})</strong>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="text-error cursor-pointer"
              >
                إغلاق
              </button>
            </div>
            <div>
              المفاتيح المكتشفة: {selectedEvent.detectedKeys.join(", ") || "—"}
            </div>
            <pre className="p-2 rounded bg-surface-container overflow-x-auto" dir="ltr">
              {selectedEvent.rawBody || "(empty body)"}
            </pre>
            <pre className="p-2 rounded bg-surface-container overflow-x-auto" dir="ltr">
              {JSON.stringify(selectedEvent.headers, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
