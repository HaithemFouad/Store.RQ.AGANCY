"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { USER_ROUTES } from "@/data/user-data";
import {
  AUTH_INVALIDATED_EVENT,
  customerFetch,
} from "@/lib/api/customer-client";
import {
  getCustomerMeApi,
  resolveCustomerAssetUrl,
  type CustomerProfile,
} from "@/lib/api/customer-auth";
import {
  cancelDepositRequestApi,
  DepositConflictError,
  getDepositByIdApi,
  resolveBackendApiOrigin,
  uploadDepositReceiptToRequestApi,
  type CustomerDepositRequest,
} from "@/lib/api/customer-payment-methods";
import type { DemoUser } from "@/types/store";

function mapCustomerToUser(customer: CustomerProfile): DemoUser {
  const formatted = Number(customer.walletBalance || 0).toLocaleString(
    "en-US",
    { minimumFractionDigits: 2, maximumFractionDigits: 2 }
  );
  const unit = customer.currency === "EGP" ? "ج.م" : customer.currency || "USD";
  return {
    id: customer.id,
    customerCode: customer.customerCode,
    name: customer.displayName,
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email,
    username: customer.username || customer.customerCode,
    walletBalance: `${formatted} ${unit}`,
    accountStatusLabel: "نشط",
    accountStatus: "Active",
    identityVerification: customer.kycVerified ? "Verified" : "Not verified",
    identityVerificationLabel: customer.kycVerified ? "موثّق" : "غير موثّق",
    apiEnabled: customer.apiEnabled,
    avatarUrl: resolveCustomerAssetUrl(customer.avatarUrl),
  };
}

function formatMmSs(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function CountdownProgressRing({
  remainingSec,
  totalSec = 20 * 60,
  isAmber,
}: {
  remainingSec: number;
  totalSec?: number;
  isAmber: boolean;
}) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const ratio = Math.max(0, Math.min(1, remainingSec / totalSec));
  const dashOffset = circumference * (1 - ratio);
  const strokeColor = isAmber || remainingSec === 0 ? "#f59e0b" : "#10b981";

  return (
    <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
      <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="rgba(16, 185, 129, 0.08)"
          stroke="rgba(255, 255, 255, 0.1)"
          strokeWidth="4"
        />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-700 ease-linear"
        />
      </svg>
      <span
        className={`material-symbols-outlined text-[24px] absolute ${
          isAmber || remainingSec === 0 ? "text-amber-400" : "text-emerald-400"
        }`}
      >
        schedule
      </span>
    </div>
  );
}

export default function DepositStatusPage() {
  const router = useRouter();
  const params = useParams<{ id?: string }>();
  const depositId = typeof params?.id === "string" ? params.id : "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sidebarUser, setSidebarUser] = useState<DemoUser | undefined>(
    undefined
  );
  const [deposit, setDeposit] = useState<CustomerDepositRequest | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [receiptBlobUrl, setReceiptBlobUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const prevStatusRef = useRef<string | null>(null);

  const loadDeposit = useCallback(
    async (silent = false) => {
      if (!depositId) return;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        if (!silent) {
          const me = await getCustomerMeApi();
          if (!me) {
            router.replace("/login");
            return;
          }
          setSidebarUser(mapCustomerToUser(me.customer));
        }
        const res = await getDepositByIdApi(depositId);
        if (res.serverTime && !silent) {
          const serverMs = new Date(res.serverTime).getTime();
          if (!Number.isNaN(serverMs)) {
            setServerOffsetMs(serverMs - Date.now());
          }
        }
        if (
          prevStatusRef.current &&
          prevStatusRef.current !== res.deposit.status
        ) {
          setToast("تم تحديث حالة طلب الإيداع.");
          window.setTimeout(() => setToast(null), 4500);
        }
        prevStatusRef.current = res.deposit.status;
        setDeposit(res.deposit);
      } catch (err) {
        if (!silent) {
          setError(
            err instanceof Error
              ? err.message
              : "تعذر تحميل تفاصيل طلب الإيداع."
          );
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [depositId, router]
  );

  useEffect(() => {
    void loadDeposit(false);
  }, [loadDeposit]);

  // Poll every 5 seconds while pending or under_review, pausing when tab is hidden
  useEffect(() => {
    if (
      !deposit ||
      (deposit.status !== "pending" && deposit.status !== "under_review")
    ) {
      return;
    }

    const pollId = window.setInterval(() => {
      if (!document.hidden) {
        void loadDeposit(true);
      }
    }, 5000);

    const onVisibility = () => {
      if (!document.hidden) {
        void loadDeposit(true);
      }
    };
    const onAuthInvalidated = () => {
      window.clearInterval(pollId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener(AUTH_INVALIDATED_EVENT, onAuthInvalidated);

    return () => {
      window.clearInterval(pollId);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener(AUTH_INVALIDATED_EVENT, onAuthInvalidated);
    };
  }, [deposit, loadDeposit]);

  // 1-second local ticker using serverTime offset
  useEffect(() => {
    setNowMs(Date.now());
    if (
      !deposit ||
      (deposit.status !== "pending" && deposit.status !== "under_review")
    ) {
      return;
    }
    const tickId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(tickId);
  }, [deposit]);

  // Fetch authenticated receipt image securely as blob URL
  useEffect(() => {
    let active = true;
    let createdObjectUrl: string | null = null;

    if (!deposit?.receiptUrl) {
      setReceiptBlobUrl(null);
      return;
    }

    const loadReceipt = async () => {
      try {
        const origin = resolveBackendApiOrigin();
        const url = deposit.receiptUrl!.startsWith("http")
          ? deposit.receiptUrl!
          : `${origin}${deposit.receiptUrl}`;
        const res = await customerFetch(url, { method: "GET" });
        if (!res.ok) return;
        const blob = await res.blob();
        createdObjectUrl = URL.createObjectURL(blob);
        if (active) setReceiptBlobUrl(createdObjectUrl);
      } catch {
        // ignore preview fetch errors
      }
    };

    void loadReceipt();
    return () => {
      active = false;
      if (createdObjectUrl) URL.revokeObjectURL(createdObjectUrl);
    };
  }, [deposit?.receiptUrl]);

  const handleCopy = (label: string, val: string) => {
    void navigator.clipboard?.writeText(val);
    setCopiedField(label);
    window.setTimeout(() => setCopiedField(null), 2000);
  };

  const handleReceiptSelected = async (file?: File) => {
    if (!file || !deposit) return;
    setUploadingReceipt(true);
    setUploadError(null);
    try {
      const res = await uploadDepositReceiptToRequestApi(deposit.id, file);
      prevStatusRef.current = res.deposit.status;
      setDeposit(res.deposit);
      setToast("تم رفع إيصال التحويل بنجاح، طلبك الآن قيد المراجعة.");
      window.setTimeout(() => setToast(null), 4500);
    } catch (err) {
      if (err instanceof DepositConflictError) {
        setUploadError(err.message);
      } else {
        setUploadError(
          err instanceof Error ? err.message : "تعذر رفع صورة الإيصال."
        );
      }
    } finally {
      setUploadingReceipt(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleConfirmCancel = async () => {
    if (!deposit) return;
    setCancelling(true);
    setUploadError(null);
    try {
      const res = await cancelDepositRequestApi(deposit.id);
      prevStatusRef.current = res.deposit.status;
      setDeposit(res.deposit);
      setShowCancelConfirm(false);
      setToast("تم إلغاء طلب الإيداع.");
      window.setTimeout(() => setToast(null), 4000);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "تعذر إلغاء طلب الإيداع."
      );
      setShowCancelConfirm(false);
    } finally {
      setCancelling(false);
    }
  };

  let remainingSec = 0;
  if (
    (deposit?.status === "pending" || deposit?.status === "under_review") &&
    deposit.expiresAt &&
    nowMs !== null
  ) {
    const expiresMs = new Date(deposit.expiresAt).getTime();
    const serverNow = nowMs + serverOffsetMs;
    remainingSec = Math.max(0, Math.floor((expiresMs - serverNow) / 1000));
  }
  const isAmberCountdown = remainingSec > 0 && remainingSec < 120;
  const displayReqNum = deposit?.depositNumber
    ? `#${deposit.depositNumber}`
    : deposit?.id || "";

  return (
    <UserPageLayout maxWidthClass="max-w-[820px]" user={sidebarUser}>
      {toast && (
        <div className="mb-4 rounded-2xl bg-tertiary-container/15 border border-tertiary-container/40 px-4 py-3 text-xs font-bold text-tertiary flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px]">
            check_circle
          </span>
          <span>{toast}</span>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleReceiptSelected(f);
        }}
      />

      {loading ? (
        <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/40 p-8 space-y-4 animate-pulse">
          <div className="h-8 w-48 mx-auto rounded-xl bg-surface-container-high" />
          <div className="h-5 w-72 mx-auto rounded-lg bg-surface-container-high/60" />
          <div className="h-44 rounded-2xl bg-surface-container-high/50" />
        </div>
      ) : error || !deposit ? (
        <div className="rounded-3xl border border-error/30 bg-surface-container-low p-10 text-center space-y-4">
          <span className="material-symbols-outlined text-[42px] text-error">
            error
          </span>
          <p className="font-bold text-sm text-on-surface">
            {error || "طلب الإيداع غير موجود."}
          </p>
          <Link
            href={USER_ROUTES.charge}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-surface-container-lowest text-xs font-black"
          >
            العودة لصفحة الشحن
          </Link>
        </div>
      ) : (
        <div className="rounded-3xl bg-[#09081b] border border-secondary-container/45 p-6 md:p-8 space-y-6 shadow-2xl">
          {/* Status Header */}
          {deposit.status === "pending" && (
            <div className="text-center space-y-3">
              <CountdownProgressRing
                remainingSec={remainingSec}
                isAmber={isAmberCountdown}
              />
              <h1 className="font-headline-lg text-xl md:text-2xl font-black text-on-surface">
                جاري مراجعة تحويلك
              </h1>
              <p className="text-xs md:text-sm text-on-surface-variant max-w-md mx-auto leading-relaxed">
                سيتم مراجعة تحويلك وإضافة الرصيد إلى محفظتك فور التأكيد. يمكنك
                إرفاق إيصال التحويل لتسريع المراجعة.
              </p>
              <div className="flex justify-center pt-1">
                <span
                  className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-black border ${
                    isAmberCountdown
                      ? "bg-amber-500/15 text-amber-400 border-amber-400/40"
                      : "bg-surface-container-high text-on-surface border-secondary-container/40"
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">
                    schedule
                  </span>
                  <span dir="ltr">المتبقي {formatMmSs(remainingSec)}</span>
                </span>
              </div>
            </div>
          )}

          {deposit.status === "under_review" && (
            <div className="text-center space-y-3">
              <CountdownProgressRing
                remainingSec={remainingSec}
                isAmber={isAmberCountdown}
              />
              <h1 className="font-headline-lg text-xl md:text-2xl font-black text-on-surface">
                طلبك قيد المراجعة
              </h1>
              <p className="text-xs md:text-sm text-on-surface-variant max-w-md mx-auto">
                تم استلام إيصال التحويل بنجاح وجاري مراجعته من الإدارة.
              </p>
              {deposit.expiresAt && (
                <div className="flex justify-center pt-1">
                  <span
                    className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-black border ${
                      isAmberCountdown || remainingSec === 0
                        ? "bg-amber-500/15 text-amber-400 border-amber-400/40"
                        : "bg-surface-container-high text-on-surface border-secondary-container/40"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      schedule
                    </span>
                    <span dir="ltr">المتبقي {formatMmSs(remainingSec)}</span>
                  </span>
                </div>
              )}
              {deposit.expiresAt && remainingSec === 0 && (
                <div className="rounded-2xl bg-amber-500/10 border border-amber-400/35 px-4 py-3 text-xs font-bold text-amber-300 max-w-md mx-auto leading-relaxed">
                  انتهت فترة التحقق من الطلب، الرجاء الانتظار حتى ينتهي مراجعة
                  طلبك
                </div>
              )}
            </div>
          )}

          {deposit.status === "confirmed" && (
            <div className="text-center space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-tertiary-container/20 border border-tertiary-container/40 text-tertiary flex items-center justify-center mx-auto">
                <span className="material-symbols-outlined text-[36px]">
                  verified
                </span>
              </div>
              <h1 className="font-headline-lg text-xl md:text-2xl font-black text-tertiary">
                تم تأكيد الإيداع بنجاح!
              </h1>
              <p className="text-xs md:text-sm text-on-surface-variant">
                تمت إضافة{" "}
                <strong className="text-tertiary font-black">
                  {deposit.amount.toLocaleString("en-US")} ج.م
                </strong>{" "}
                إلى رصيد محفظتك.
              </p>
            </div>
          )}

          {deposit.status === "expired" && (
            <div className="text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-400/35 text-amber-400 flex items-center justify-center mx-auto">
                <span className="material-symbols-outlined text-[30px]">
                  schedule
                </span>
              </div>
              <h1 className="font-headline-lg text-xl md:text-2xl font-black text-amber-400">
                انتهى الوقت
              </h1>
              <p className="text-xs md:text-sm text-on-surface-variant max-w-md mx-auto">
                إذا قمت بالتحويل بالفعل، ارفع إيصال التحويل وسنراجعه.
              </p>
            </div>
          )}

          {(deposit.status === "rejected" || deposit.status === "cancelled") && (
            <div className="text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-error-container/25 border border-error/35 text-error flex items-center justify-center mx-auto">
                <span className="material-symbols-outlined text-[30px]">
                  cancel
                </span>
              </div>
              <h1 className="font-headline-lg text-xl md:text-2xl font-black text-error">
                {deposit.status === "rejected"
                  ? "تم رفض طلب الإيداع"
                  : "تم إلغاء طلب الإيداع"}
              </h1>
              {deposit.rejectionReason && (
                <p className="text-xs md:text-sm text-on-surface bg-error-container/15 border border-error/30 rounded-xl px-4 py-2.5 max-w-md mx-auto">
                  السبب: {deposit.rejectionReason}
                </p>
              )}
            </div>
          )}

          {uploadError && (
            <div className="rounded-2xl bg-error-container/20 border border-error/40 px-4 py-3 text-xs text-error font-bold text-center">
              {uploadError}
            </div>
          )}

          {/* Details Card */}
          <div className="rounded-2xl bg-surface-container border border-secondary-container/30 divide-y divide-secondary-container/20 text-xs">
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-on-surface-variant">رقم الطلب</span>
              <div className="flex items-center gap-2">
                <span
                  dir="ltr"
                  className="font-mono font-black text-primary-container"
                >
                  {displayReqNum}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy("req", displayReqNum)}
                  className="text-on-surface-variant hover:text-primary-container cursor-pointer"
                  aria-label="نسخ رقم الطلب"
                >
                  <span className="material-symbols-outlined text-[15px]">
                    {copiedField === "req" ? "check" : "content_copy"}
                  </span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-on-surface-variant">المبلغ المحول</span>
              <div className="flex items-center gap-2">
                <strong className="font-mono text-on-surface font-black">
                  {deposit.amount.toLocaleString("en-US")} ج.م
                </strong>
                <button
                  type="button"
                  onClick={() => handleCopy("amount", String(deposit.amount))}
                  className="text-on-surface-variant hover:text-primary-container cursor-pointer"
                  aria-label="نسخ المبلغ"
                >
                  <span className="material-symbols-outlined text-[15px]">
                    {copiedField === "amount" ? "check" : "content_copy"}
                  </span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-on-surface-variant">الرقم المحول منه</span>
              <div className="flex items-center gap-2">
                <span dir="ltr" className="font-mono font-bold text-on-surface">
                  {deposit.senderNumber || "—"}
                </span>
                {deposit.senderNumber && (
                  <button
                    type="button"
                    onClick={() => handleCopy("sender", deposit.senderNumber!)}
                    className="text-on-surface-variant hover:text-primary-container cursor-pointer"
                    aria-label="نسخ الرقم المحول منه"
                  >
                    <span className="material-symbols-outlined text-[15px]">
                      {copiedField === "sender" ? "check" : "content_copy"}
                    </span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-on-surface-variant">
                سيضاف إلى محفظتك
              </span>
              <strong className="font-mono text-tertiary font-black">
                {deposit.amount.toLocaleString("en-US")} ج.م
              </strong>
            </div>

            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-on-surface-variant">وسيلة الدفع</span>
              <span className="font-bold text-on-surface">
                {deposit.paymentMethod}
              </span>
            </div>
          </div>

          {/* Uploaded receipt thumbnail for under_review */}
          {deposit.status === "under_review" && receiptBlobUrl && (
            <div className="rounded-2xl bg-surface-container p-4 border border-secondary-container/30 text-center space-y-2">
              <p className="text-xs font-bold text-on-surface-variant">
                الإيصال المرفق
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={receiptBlobUrl}
                alt="إيصال التحويل"
                className="max-h-56 mx-auto rounded-xl object-contain border border-secondary-container/40"
              />
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {(deposit.status === "pending" ||
              deposit.status === "expired" ||
              (deposit.status === "under_review" &&
                Boolean(deposit.expiresAt) &&
                remainingSec === 0)) && (
              <button
                type="button"
                disabled={uploadingReceipt}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary-container text-surface-container-lowest text-xs font-black hover:brightness-110 transition-all cursor-pointer disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]">
                  upload_file
                </span>
                <span>
                  {uploadingReceipt
                    ? "جاري رفع الإيصال..."
                    : deposit.status === "under_review"
                      ? "إعادة رفع إيصال التحويل"
                      : "رفع إيصال التحويل"}
                </span>
              </button>
            )}

            {deposit.status === "pending" && (
              <>
                <button
                  type="button"
                  onClick={() => setShowCancelConfirm(true)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-error-container/25 border border-error/40 text-error text-xs font-bold hover:bg-error-container/40 transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    close
                  </span>
                  <span>إلغاء الطلب</span>
                </button>

                <Link
                  href={USER_ROUTES.charge}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-surface-container border border-secondary-container/40 text-on-surface text-xs font-bold hover:bg-surface-container-high transition-all"
                >
                  <span>العودة</span>
                </Link>
              </>
            )}

            {deposit.status === "confirmed" && (
              <Link
                href={USER_ROUTES.chargeHistory}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary-container text-surface-container-lowest text-xs font-black hover:brightness-110 transition-all"
              >
                <span>الذهاب إلى المحفظة وسجل الإيداعات</span>
                <span className="material-symbols-outlined text-[18px]">
                  arrow_back
                </span>
              </Link>
            )}

            {(deposit.status === "expired" ||
              deposit.status === "rejected" ||
              deposit.status === "cancelled") && (
              <Link
                href={USER_ROUTES.charge}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-surface-container border border-secondary-container/40 text-on-surface text-xs font-bold hover:bg-surface-container-high transition-all"
              >
                <span>طلب جديد</span>
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Cancel Confirm Dialog */}
      {showCancelConfirm && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-surface-container-low border border-error/40 p-6 space-y-4 text-center shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-error-container/25 text-error flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-[26px]">
                warning
              </span>
            </div>
            <h3 className="font-headline-md text-base font-black text-on-surface">
              هل لم تقم بالتحويل فعلاً؟
            </h3>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              عند إلغاء الطلب لن تتمكن من استخدامه مرة أخرى، وسيتاح لك إنشاء طلب
              جديد.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => void handleConfirmCancel()}
                className="flex-1 py-2.5 rounded-xl bg-error text-white text-xs font-black cursor-pointer disabled:opacity-60"
              >
                {cancelling ? "جاري الإلغاء..." : "نعم، إلغاء الطلب"}
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setShowCancelConfirm(false)}
                className="flex-1 py-2.5 rounded-xl bg-surface-container border border-secondary-container/40 text-on-surface text-xs font-bold cursor-pointer"
              >
                تراجع
              </button>
            </div>
          </div>
        </div>
      )}
    </UserPageLayout>
  );
}
