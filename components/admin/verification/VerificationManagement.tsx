"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminPageSkeleton } from "@/components/admin/AdminStateFeedback";
import { SafeImage } from "@/components/store/SafeImage";
import {
  AdminCustomersApiError,
  fetchAdminKycRequestsApi,
  reviewAdminKycRequestApi,
} from "@/lib/api/admin-customers";
import { resolveStoreAssetUrl } from "@/lib/api/storefront";
import type { CustomerKycRequest } from "@/lib/types/customers";

type KycStatus = CustomerKycRequest["status"];
type DocumentType = CustomerKycRequest["docType"];

const DOC_TYPE_LABELS: Record<DocumentType, string> = {
  national_id: "بطاقة هوية وطنية / رقم قومي",
  passport: "جواز سفر ساري",
  driver_license: "رخصة قيادة رسمية",
};

const KYC_STATUS_LABELS: Record<KycStatus, string> = {
  pending: "بانتظار المراجعة",
  approved: "موثق ومعتمد",
  rejected: "مرفوض",
  needs_resubmit: "مطلوب إعادة التصوير",
};

function getBadgeStyle(status: KycStatus) {
  switch (status) {
    case "approved":
      return "bg-tertiary/15 text-tertiary border-tertiary/30";
    case "pending":
      return "bg-primary-container/15 text-primary-container border-primary-container/35";
    case "needs_resubmit":
      return "bg-secondary/15 text-secondary border-secondary/35";
    default:
      return "bg-error/15 text-error border-error/35";
  }
}

export function VerificationManagement() {
  const [initialLoading, setInitialLoading] = useState(true);
  const [requests, setRequests] = useState<CustomerKycRequest[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | KycStatus>("all");
  const [selected, setSelected] = useState<CustomerKycRequest | null>(null);
  const [rejectReason, setRejectReason] = useState(
    "صورة الوثيقة غير واضحة أو منتهية الصلاحية"
  );
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const notify = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const loadRequests = useCallback(async () => {
    setErrorMessage(null);
    try {
      const items = await fetchAdminKycRequestsApi();
      setRequests(items);
    } catch (err) {
      setErrorMessage(
        err instanceof AdminCustomersApiError || err instanceof Error
          ? err.message
          : "تعذر تحميل طلبات التوثيق من الخادم."
      );
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (q) {
        const hay = `${r.id} ${r.customerName} ${r.customerCode} ${r.customerId} ${r.idNumber} ${r.country}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [requests, query, statusFilter]);

  const handleDecision = async (
    id: string,
    nextStatus: "approved" | "rejected" | "needs_resubmit"
  ) => {
    setSubmitting(true);
    try {
      await reviewAdminKycRequestApi(
        id,
        nextStatus,
        nextStatus === "rejected" || nextStatus === "needs_resubmit"
          ? rejectReason.trim()
          : undefined
      );
      await loadRequests();
      setSelected(null);
      notify(
        "success",
        nextStatus === "approved"
          ? "تم اعتماد توثيق الهوية وتفعيل شارة KYC للعميل"
          : nextStatus === "needs_resubmit"
            ? "تم إرسال طلب إعادة تصوير الوثيقة للعميل"
            : "تم رفض طلب التوثيق وحفظ السبب"
      );
    } catch (err) {
      notify(
        "error",
        err instanceof AdminCustomersApiError || err instanceof Error
          ? err.message
          : "تعذر حفظ قرار المراجعة."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const pendingCount = requests.filter((r) => r.status === "pending").length;
  const approvedCount = requests.filter((r) => r.status === "approved").length;
  const rejectedCount = requests.filter(
    (r) => r.status === "rejected" || r.status === "needs_resubmit"
  ).length;

  if (initialLoading) {
    return <AdminPageSkeleton variant="table" />;
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed bottom-5 left-5 z-[120] flex items-center gap-2.5 px-4 py-3 rounded-2xl border shadow-2xl text-xs font-bold ${
            toast.type === "success"
              ? "bg-surface-container-high border-tertiary/40 text-tertiary"
              : "bg-surface-container-high border-error/40 text-error"
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">
            {toast.type === "success" ? "check_circle" : "error"}
          </span>
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-l from-surface-container-high via-surface-container-low to-surface-container-lowest border border-primary-container/25 p-5 md:p-6 shadow-2xl">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-container/15 border border-primary-container/30 text-primary-container text-[11px] font-bold">
          <span className="material-symbols-outlined text-[15px]">
            verified_user
          </span>
          <span>مركز الأمان وتوثيق الهوية (KYC Verification)</span>
        </div>
        <h1 className="mt-1.5 font-headline-lg text-xl md:text-2xl font-black text-on-surface">
          مراجعة طلبات التحقق من الهوية — ركن روقان ستور
        </h1>
        <p className="text-xs text-on-surface-variant mt-0.5">
          مراجعة وثائق العملاء الرسمية (البطاقة الوطنية، جواز السفر، رخصة
          القيادة) وصور التحقق الحي لرفع حدود الإيداع وتفعيل التحويلات الدولية.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "إجمالي طلبات التوثيق",
            value: requests.length,
            icon: "badge",
            tone: "text-on-surface",
          },
          {
            label: "بانتظار المراجعة",
            value: pendingCount,
            icon: "hourglass_top",
            tone: "text-primary-container",
          },
          {
            label: "حسابات موثقة (Approved)",
            value: approvedCount,
            icon: "verified",
            tone: "text-tertiary",
          },
          {
            label: "مرفوضة / إعادة تصوير",
            value: rejectedCount,
            icon: "gpp_bad",
            tone: "text-error",
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-4 flex items-center justify-between gap-3 shadow-lg"
          >
            <div>
              <span className="text-xs text-on-surface-variant font-bold block">
                {kpi.label}
              </span>
              <strong
                className={`mt-1 block font-headline-md text-2xl font-black ${kpi.tone}`}
              >
                {kpi.value}
              </strong>
            </div>
            <div className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center text-primary-container">
              <span className="material-symbols-outlined text-[22px]">
                {kpi.icon}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Search & Filter */}
      <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-primary-container text-[19px]">
            search
          </span>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث برقم الطلب، اسم العميل، رقم الهوية، أو الدولة..."
            className="w-full h-10 pr-10 pl-3 rounded-xl bg-surface-container text-xs text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary-container"
          />
        </div>

        <select
          aria-label="تصفية الحالة"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | KycStatus)
          }
          className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-xs font-bold text-on-surface"
        >
          <option value="all">كل الحالات</option>
          <option value="pending">بانتظار المراجعة</option>
          <option value="approved">موثق ومعتمد</option>
          <option value="needs_resubmit">مطلوب إعادة التصوير</option>
          <option value="rejected">مرفوض</option>
        </select>
      </div>

      {/* KYC Requests Table */}
      <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-right text-xs">
            <thead>
              <tr className="border-b border-surface-container-highest/40 bg-surface-container/60 text-on-surface-variant">
                <th className="px-4 py-3.5 font-bold">رقم الطلب</th>
                <th className="px-4 py-3.5 font-bold">العميل</th>
                <th className="px-4 py-3.5 font-bold">نوع الوثيقة</th>
                <th className="px-4 py-3.5 font-bold">رقم الوثيقة</th>
                <th className="px-4 py-3.5 font-bold">الدولة</th>
                <th className="px-4 py-3.5 font-bold">الحالة</th>
                <th className="px-4 py-3.5 font-bold">الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-surface-container-highest/25 hover:bg-surface-container/40"
                >
                  <td className="px-4 py-4 font-mono font-bold text-primary-container">
                    {row.id}
                  </td>
                  <td className="px-4 py-4">
                    <strong className="block text-on-surface">
                      {row.customerName}
                    </strong>
                    <span className="font-mono text-[11px] text-on-surface-variant">
                      {row.customerId} · {row.phone}
                    </span>
                  </td>
                  <td className="px-4 py-4 font-bold">
                    {DOC_TYPE_LABELS[row.docType]}
                  </td>
                  <td className="px-4 py-4 font-mono text-on-surface">
                    {row.idNumber}
                  </td>
                  <td className="px-4 py-4 text-on-surface-variant">
                    {row.country}
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${getBadgeStyle(row.status)}`}
                    >
                      {KYC_STATUS_LABELS[row.status]}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <button
                      type="button"
                      onClick={() => setSelected(row)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-high border border-surface-container-highest text-[11px] font-bold text-on-surface hover:border-primary-container/50 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[15px] text-primary-container">
                        visibility
                      </span>
                      <span>فحص الوثائق واتخاذ قرار</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* KYC Inspection Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto"
          onMouseDown={(e) => e.target === e.currentTarget && setSelected(null)}
        >
          <div className="my-auto max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-primary-container/30 bg-surface-container-lowest p-5 sm:p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-surface-container-highest/50 pb-3">
              <div>
                <span className="font-mono text-xs text-primary-container font-bold">
                  {selected.id} · {selected.customerId}
                </span>
                <h2 className="font-headline-md text-lg font-black text-on-surface">
                  مراجعة وثائق الهوية: {selected.customerName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="w-8 h-8 rounded-xl bg-surface-container-high text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl bg-surface-container-low p-3 border border-surface-container-highest/40">
                <span className="text-[10px] text-on-surface-variant block">
                  نوع الوثيقة
                </span>
                <strong className="text-on-surface">
                  {DOC_TYPE_LABELS[selected.docType]}
                </strong>
              </div>
              <div className="rounded-xl bg-surface-container-low p-3 border border-surface-container-highest/40">
                <span className="text-[10px] text-on-surface-variant block">
                  رقم الوثيقة
                </span>
                <strong className="font-mono text-primary-container">
                  {selected.idNumber}
                </strong>
              </div>
              <div className="rounded-xl bg-surface-container-low p-3 border border-surface-container-highest/40">
                <span className="text-[10px] text-on-surface-variant block">
                  الدولة
                </span>
                <strong className="text-on-surface">{selected.country}</strong>
              </div>
              <div className="rounded-xl bg-surface-container-low p-3 border border-surface-container-highest/40">
                <span className="text-[10px] text-on-surface-variant block">
                  الحالة الحالية
                </span>
                <strong className="text-tertiary">
                  {KYC_STATUS_LABELS[selected.status]}
                </strong>
              </div>
            </div>

            {/* Document Previews */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-3 space-y-2">
                <span className="text-xs font-bold text-on-surface block">
                  الوجه الأمامي للوثيقة الرسمية
                </span>
                {selected.frontImageUrl ? (
                  <div className="flex items-center justify-center rounded-xl overflow-hidden bg-surface-container min-h-[160px]">
                    <SafeImage
                      src={resolveStoreAssetUrl(selected.frontImageUrl) || selected.frontImageUrl}
                      alt="الوثيقة الرسمية"
                      width={480}
                      height={320}
                      fallbackIcon="badge"
                      className="w-full h-auto rounded-xl border border-white/10 object-contain"
                    />
                  </div>
                ) : (
                  <div className="p-6 rounded-xl bg-surface-container text-center text-xs text-secondary">
                    لا توجد صورة مرفقة للوثيقة
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-3 space-y-2">
                <span className="text-xs font-bold text-on-surface block">
                  صورة التحقق الحي (Selfie مع الوثيقة)
                </span>
                {selected.selfieImageUrl ? (
                  <div className="flex items-center justify-center rounded-xl overflow-hidden bg-surface-container min-h-[160px]">
                    <SafeImage
                      src={resolveStoreAssetUrl(selected.selfieImageUrl) || selected.selfieImageUrl}
                      alt="التحقق الحي"
                      width={480}
                      height={320}
                      fallbackIcon="account_box"
                      className="w-full h-auto rounded-xl border border-white/10 object-contain"
                    />
                  </div>
                ) : (
                  <div className="p-6 rounded-xl bg-surface-container text-center text-xs text-secondary">
                    لا توجد صورة تحقق حي مرفقة
                  </div>
                )}
              </div>
            </div>

            {/* Manual Decision Controls */}
            <div className="rounded-2xl bg-surface-container border border-primary-container/30 p-4 space-y-3 text-xs">
              <label className="block space-y-1.5">
                <span className="font-bold text-on-surface-variant">
                  ملاحظة / سبب الرفض أو طلب إعادة التصوير (يظهر للعميل عند
                  الرفض):
                </span>
                <input
                  type="text"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest border border-surface-container-highest text-on-surface"
                />
              </label>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleDecision(selected.id, "approved")}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-tertiary text-on-tertiary font-black cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[17px]">
                    verified
                  </span>
                  <span>اعتماد وتوثيق الهوية</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDecision(selected.id, "needs_resubmit")}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-container/15 border border-primary-container/40 text-primary-container font-bold cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[17px]">
                    photo_camera
                  </span>
                  <span>طلب إعادة التصوير</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDecision(selected.id, "rejected")}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-error/15 border border-error/40 text-error font-bold cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[17px]">
                    cancel
                  </span>
                  <span>رفض التوثيق</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
