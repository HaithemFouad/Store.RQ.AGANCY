"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminPageSkeleton } from "@/components/admin/AdminStateFeedback";
import {
  fetchIpBlocksApi,
  fetchSecurityBansApi,
  fetchSecurityEventsApi,
  permanentSecurityBanApi,
  suspendSecurityCustomerApi,
  terminateCustomerSessionsApi,
  unbanSecurityCustomerApi,
  unblockIpApi,
  unlockSecurityCustomerApi,
  type SecurityBannedCustomer,
  type SecurityEventItem,
  type SecurityIpBlockItem,
} from "@/lib/api/admin-security-bans";

function formatMmSs(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function AdminSecurityBansPage() {
  const [tab, setTab] = useState<"bans" | "events" | "ips">("bans");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bans, setBans] = useState<SecurityBannedCustomer[]>([]);
  const [events, setEvents] = useState<SecurityEventItem[]>([]);
  const [ipBlocks, setIpBlocks] = useState<SecurityIpBlockItem[]>([]);
  const [severityFilter, setSeverityFilter] = useState("all");
  const [ipFilter, setIpFilter] = useState("");
  const [selectedEvent, setSelectedEvent] =
    useState<SecurityEventItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bansList, eventsList, blocksList] = await Promise.all([
        fetchSecurityBansApi(),
        fetchSecurityEventsApi({
          severity: severityFilter,
          ip: ipFilter,
        }),
        fetchIpBlocksApi(),
      ]);
      setBans(bansList);
      setEvents(eventsList);
      setIpBlocks(blocksList);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "تعذر تحميل البيانات الأمنية."
      );
    } finally {
      setLoading(false);
    }
  }, [severityFilter, ipFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setBans((prev) =>
        prev.map((b) =>
          b.remainingSeconds > 0
            ? { ...b, remainingSeconds: b.remainingSeconds - 1 }
            : b
        )
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  if (loading) {
    return <AdminPageSkeleton />;
  }

  return (
    <div dir="rtl" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline-lg text-xl md:text-2xl font-black text-on-surface flex items-center gap-2">
            <span className="material-symbols-outlined text-error text-[26px]">
              gpp_bad
            </span>
            <span>الأحداث الأمنية والحظر التلقائي</span>
          </h1>
          <p className="text-xs text-on-surface-variant mt-1">
            متابعة المخالفات المتدرجة، إنهاء الجلسات، فك القفل، والبند النهائي،
            وقائمة عناوين IP المحظورة مؤقتًا.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-container border border-surface-container-highest text-xs font-bold text-on-surface hover:border-primary-container cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px]">refresh</span>
          <span>تحديث</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "bans", label: `الحسابات المقيدة (${bans.length})` },
          { id: "events", label: `الأحداث الأمنية (${events.length})` },
          { id: "ips", label: `حظر الـ IP (${ipBlocks.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as "bans" | "events" | "ips")}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
              tab === t.id
                ? "bg-primary-container text-surface-container-lowest shadow"
                : "bg-surface-container text-on-surface-variant hover:text-on-surface"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {toast && (
        <div className="rounded-2xl bg-tertiary-container/15 border border-tertiary-container/40 px-4 py-3 text-xs font-bold text-tertiary">
          {toast}
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-error-container/20 border border-error/40 px-4 py-3 text-xs font-bold text-error">
          {error}
        </div>
      )}

      {/* TAB 1: BANNED / LOCKED CUSTOMERS */}
      {tab === "bans" &&
        (bans.length === 0 ? (
          <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 p-12 text-center space-y-2">
            <span className="material-symbols-outlined text-[42px] text-tertiary">
              verified_user
            </span>
            <h2 className="font-bold text-sm text-on-surface">
              لا توجد حسابات محظورة أو معلقة أمنيًا حاليًا
            </h2>
          </div>
        ) : (
          <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-right text-xs">
                <thead>
                  <tr className="border-b border-surface-container-highest/40 bg-surface-container/60 text-on-surface-variant">
                    <th className="px-4 py-3.5 font-bold">العميل</th>
                    <th className="px-4 py-3.5 font-bold">السبب والمسار</th>
                    <th className="px-4 py-3.5 font-bold">المخالفات</th>
                    <th className="px-4 py-3.5 font-bold">الحالة والمتبقي</th>
                    <th className="px-4 py-3.5 font-bold">التاريخ</th>
                    <th className="px-4 py-3.5 font-bold">الإجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {bans.map((b) => {
                    const isBusy = busyId === b.id;
                    return (
                      <tr
                        key={b.id}
                        className="border-b border-surface-container-highest/25 hover:bg-surface-container/40"
                      >
                        <td className="px-4 py-4">
                          <strong className="block text-on-surface font-bold">
                            {b.displayName}
                          </strong>
                          <span className="text-[11px] font-mono text-primary-container">
                            {b.customerCode}
                          </span>
                          <span className="block text-[11px] text-on-surface-variant">
                            {b.email}
                          </span>
                        </td>
                        <td className="px-4 py-4 max-w-xs">
                          <p className="font-bold text-on-surface">
                            {b.securityBanReason}
                          </p>
                          {b.securityBanEndpoint && (
                            <span
                              dir="ltr"
                              className="inline-block mt-1 font-mono text-[10px] text-on-surface-variant bg-surface-container-high px-2 py-0.5 rounded"
                            >
                              {b.securityBanEndpoint}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-4 font-mono font-black text-error">
                          {b.securityBanCount}
                        </td>
                        <td className="px-4 py-4">
                          {b.securityBanPermanent || b.status === "banned" ? (
                            <span className="px-2.5 py-1 rounded-full bg-error/20 text-error font-bold text-[11px]">
                              بند نهائي
                            </span>
                          ) : b.status === "suspended" ? (
                            <span className="px-2.5 py-1 rounded-full bg-error/15 text-error font-bold text-[11px]">
                              معلق للمراجعة
                            </span>
                          ) : b.remainingSeconds > 0 ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 font-bold text-[11px]">
                              <span>قفل مؤقت</span>
                              <span dir="ltr" className="font-mono font-black">
                                ({formatMmSs(b.remainingSeconds)})
                              </span>
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full bg-surface-container-high text-on-surface-variant font-bold text-[11px]">
                              منتهي
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-4 text-on-surface-variant font-mono text-[11px]">
                          {b.securityBanAt
                            ? new Date(b.securityBanAt).toLocaleString("ar-EG")
                            : "—"}
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyId(b.id);
                                try {
                                  await unlockSecurityCustomerApi(
                                    b.id,
                                    "فك القفل من لوحة الأدمن"
                                  );
                                  await unbanSecurityCustomerApi(b.id);
                                  notify("تم فك البند والقفل عن العميل.");
                                  await loadAll();
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-tertiary-container/20 border border-tertiary-container/40 text-tertiary font-bold text-[11px] cursor-pointer"
                            >
                              فك البند
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyId(b.id);
                                try {
                                  await terminateCustomerSessionsApi(b.id);
                                  notify("تم إنهاء جميع جلسات العميل.");
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-surface-container-high text-on-surface font-bold text-[11px] cursor-pointer"
                            >
                              إنهاء الجلسات
                            </button>
                            {!b.securityBanPermanent && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={async () => {
                                  setBusyId(b.id);
                                  try {
                                    await suspendSecurityCustomerApi(
                                      b.id,
                                      "تعليق إداري"
                                    );
                                    await permanentSecurityBanApi(b.id);
                                    notify("تم تطبيق البند النهائي.");
                                    await loadAll();
                                  } finally {
                                    setBusyId(null);
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-error text-white font-bold text-[11px] cursor-pointer"
                              >
                                بند نهائي
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ))}

      {/* TAB 2: SECURITY EVENTS LOG */}
      {tab === "events" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="h-9 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-xs font-bold text-on-surface"
            >
              <option value="all">كل المستويات</option>
              <option value="high">عالي (High)</option>
              <option value="medium">متوسط (Medium)</option>
              <option value="low">منخفض (Low)</option>
            </select>
            <input
              type="text"
              value={ipFilter}
              onChange={(e) => setIpFilter(e.target.value)}
              placeholder="تصفية بـ IP..."
              className="h-9 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-xs text-on-surface"
            />
          </div>

          <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-right text-xs">
                <thead>
                  <tr className="border-b border-surface-container-highest/40 bg-surface-container/60 text-on-surface-variant">
                    <th className="px-4 py-3 font-bold">الخطورة</th>
                    <th className="px-4 py-3 font-bold">الرمز والسبب</th>
                    <th className="px-4 py-3 font-bold">المسار</th>
                    <th className="px-4 py-3 font-bold">IP</th>
                    <th className="px-4 py-3 font-bold">الوقت</th>
                    <th className="px-4 py-3 font-bold">التفاصيل</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((ev) => (
                    <tr
                      key={ev.id}
                      className="border-b border-surface-container-highest/25 hover:bg-surface-container/40"
                    >
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                            ev.severity === "high"
                              ? "bg-error/20 text-error"
                              : ev.severity === "medium"
                                ? "bg-amber-500/20 text-amber-400"
                                : "bg-surface-container-high text-on-surface-variant"
                          }`}
                        >
                          {ev.severity}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">
                        {ev.reasonCode}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]" dir="ltr">
                        {ev.method} {ev.route}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]" dir="ltr">
                        {ev.ip}
                      </td>
                      <td className="px-4 py-3 text-[11px] text-on-surface-variant">
                        {new Date(ev.createdAt).toLocaleString("ar-EG")}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedEvent(ev)}
                          className="text-primary-container font-bold hover:underline cursor-pointer"
                        >
                          عرض
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: IP BLOCKS */}
      {tab === "ips" && (
        <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-right text-xs">
              <thead>
                <tr className="border-b border-surface-container-highest/40 bg-surface-container/60 text-on-surface-variant">
                  <th className="px-4 py-3 font-bold">IP</th>
                  <th className="px-4 py-3 font-bold">المستوى</th>
                  <th className="px-4 py-3 font-bold">آخر سبب</th>
                  <th className="px-4 py-3 font-bold">محظور حتى</th>
                  <th className="px-4 py-3 font-bold">إجراء</th>
                </tr>
              </thead>
              <tbody>
                {ipBlocks.map((b) => (
                  <tr
                    key={b.id}
                    className="border-b border-surface-container-highest/25"
                  >
                    <td className="px-4 py-3 font-mono font-bold" dir="ltr">
                      {b.ip}
                    </td>
                    <td className="px-4 py-3 font-mono">{b.blockLevel}</td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      {b.lastReasonCode}
                    </td>
                    <td className="px-4 py-3 text-[11px]">
                      {b.blockedUntil
                        ? new Date(b.blockedUntil).toLocaleString("ar-EG")
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={async () => {
                          await unblockIpApi(b.ip);
                          notify(`تم فك الحظر عن ${b.ip}`);
                          await loadAll();
                        }}
                        className="px-3 py-1 rounded-lg bg-tertiary-container/20 text-tertiary font-bold text-[11px] cursor-pointer"
                      >
                        فك الحظر
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Event Detail Modal */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-surface-container-low border border-primary-container/30 p-6 space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-headline-md text-base font-black text-on-surface">
              تفاصيل الحدث الأمني
            </h3>
            <p>
              <strong>المسار:</strong>{" "}
              <span dir="ltr" className="font-mono">
                {selectedEvent.method} {selectedEvent.route}
              </span>
            </p>
            <p>
              <strong>الحقل:</strong>{" "}
              <span className="font-mono">{selectedEvent.field || "—"}</span>
            </p>
            <p>
              <strong>الرمز:</strong>{" "}
              <span className="font-mono">{selectedEvent.reasonCode}</span>
            </p>
            <p>
              <strong>القيمة المختصرة (100 حرف كحد أقصى):</strong>
            </p>
            <pre
              dir="ltr"
              className="p-3 rounded-xl bg-black/50 font-mono text-[11px] overflow-x-auto text-amber-300"
            >
              {selectedEvent.truncatedValue || "—"}
            </pre>
            <button
              type="button"
              onClick={() => setSelectedEvent(null)}
              className="w-full py-2.5 rounded-xl bg-primary-container text-surface-container-lowest font-black cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
