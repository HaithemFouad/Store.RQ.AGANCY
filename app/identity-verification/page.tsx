"use client";

import type { ChangeEvent, FormEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import {
  getCustomerMeApi,
  resolveCustomerAssetUrl,
  type CustomerProfile,
} from "@/lib/api/customer-auth";
import {
  fetchMyKycStatusApi,
  submitCustomerKycApi,
  type CustomerKycDocType,
  type CustomerKycOverview,
} from "@/lib/api/customer-kyc";
import type { DemoUser } from "@/types/store";

type DocumentType = CustomerKycDocType;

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

export default function IdentityVerificationPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [sidebarUser, setSidebarUser] = useState<DemoUser | undefined>(
    undefined
  );
  const [kycOverview, setKycOverview] = useState<CustomerKycOverview | null>(
    null
  );
  const [docType, setDocType] = useState<DocumentType>("national_id");
  const [fullNameAr, setFullNameAr] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [country, setCountry] = useState("مصر (Egypt)");
  const [frontFileName, setFrontFileName] = useState<string | null>(null);
  const [backFileName, setBackFileName] = useState<string | null>(null);
  const [selfieFileName, setSelfieFileName] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const me = await getCustomerMeApi();
      if (!me) {
        router.replace("/login");
        return;
      }
      setSidebarUser(mapCustomerToUser(me.customer));
      setFullNameAr(me.customer.displayName);
      if (me.customer.countryName) {
        setCountry(me.customer.countryName);
      }
      const overview = await fetchMyKycStatusApi();
      setKycOverview(overview);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "تعذر تحميل حالة التوثيق."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const verificationStatus: "unverified" | "pending" | "approved" | "rejected" =
    kycOverview?.kycVerified || kycOverview?.latestRequest?.status === "approved"
      ? "approved"
      : kycOverview?.latestRequest?.status === "pending"
        ? "pending"
        : kycOverview?.latestRequest?.status === "rejected" ||
            kycOverview?.latestRequest?.status === "needs_resubmit"
          ? "rejected"
          : "unverified";

  const handleFileSelect =
    (setter: (val: string | null) => void) =>
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        setter(file.name);
        setErrorMessage(null);
      }
    };

  const handleSubmitKyc = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!idNumber.trim() || idNumber.trim().length < 6) {
      setErrorMessage("يرجى إدخال رقم الهوية أو جواز السفر بشكل صحيح.");
      return;
    }
    if (!frontFileName) {
      setErrorMessage("يرجى إرفاق صورة الوجه الأمامي للوثيقة الرسمية.");
      return;
    }
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const created = await submitCustomerKycApi({
        docType,
        idNumber: idNumber.trim(),
        country: country.trim(),
        frontImageUrl: frontFileName,
        selfieImageUrl: selfieFileName || undefined,
      });
      setKycOverview((prev) => ({
        kycVerified: prev?.kycVerified ?? false,
        latestRequest: created,
      }));
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "تعذر إرسال طلب التوثيق."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <UserPageLayout maxWidthClass="max-w-[1160px]" user={sidebarUser}>
      {/* Page Header & Current KYC Status */}
      <section className="relative rounded-3xl overflow-hidden bg-gradient-to-l from-on-secondary-fixed via-surface-container to-surface p-6 md:p-8 border border-secondary-container/40 shadow-2xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-container/15 border border-primary-container/30 text-primary-container text-xs font-bold">
              <span className="material-symbols-outlined text-[16px]">
                verified_user
              </span>
              <span>مركز الأمان وتوثيق الحساب (KYC)</span>
            </div>
            <h1 className="font-headline-lg text-2xl md:text-3xl font-extrabold text-on-surface">
              التحقق من الهوية وتوثيق الحساب
            </h1>
            <p className="text-xs md:text-sm text-on-surface-variant leading-relaxed">
              وثّق هويتك الرسمية لرفع حدود الإيداع اليومي، تفعيل التحويلات
              البنكية الدولية، والحصول على شارة التاجر المعتمد في ركن روقان.
            </p>
          </div>

          {/* Live Status Badge */}
          <div className="p-4 rounded-2xl bg-surface/90 border border-secondary-container/40 flex items-center gap-3.5 shrink-0">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                verificationStatus === "pending"
                  ? "bg-tertiary-container/20 text-tertiary border border-tertiary/40"
                  : "bg-amber-500/15 text-amber-400 border border-amber-500/35"
              }`}
            >
              <span className="material-symbols-outlined text-[26px]">
                {verificationStatus === "pending"
                  ? "hourglass_top"
                  : "gpp_maybe"}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-on-surface-variant block">
                حالة التوثيق الحالية:
              </span>
              <strong
                className={`text-sm font-headline-md font-extrabold ${
                  verificationStatus === "approved" ||
                  verificationStatus === "pending"
                    ? "text-tertiary"
                    : verificationStatus === "rejected"
                      ? "text-error"
                      : "text-amber-400"
                }`}
              >
                {loading
                  ? "جاري التحقق..."
                  : verificationStatus === "approved"
                    ? "موثّق بالكامل"
                    : verificationStatus === "pending"
                      ? "قيد المراجعة الفنية"
                      : verificationStatus === "rejected"
                        ? "مرفوض — يرجى إعادة التقديم"
                        : "غير موثّق"}
              </strong>
              <span className="text-[10px] text-on-surface-variant block mt-0.5">
                {sidebarUser?.email || "—"}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Benefits of Identity Verification */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-surface-container border border-secondary-container/30 rounded-2xl p-4 flex items-start gap-3">
          <span className="material-symbols-outlined text-primary-container text-[24px] mt-0.5">
            trending_up
          </span>
          <div>
            <h2 className="font-headline-md text-xs font-bold text-on-surface">
              رفع سقف الشحن والإيداع
            </h2>
            <p className="text-[11px] text-on-surface-variant mt-1">
              إمكانية شحن المحفظة بمبالغ تتجاوز 50,000 ج.م يومياً بدون قيود.
            </p>
          </div>
        </div>
        <div className="bg-surface-container border border-secondary-container/30 rounded-2xl p-4 flex items-start gap-3">
          <span className="material-symbols-outlined text-tertiary text-[24px] mt-0.5">
            shield_lock
          </span>
          <div>
            <h2 className="font-headline-md text-xs font-bold text-on-surface">
              حماية مضاعفة للرصيد
            </h2>
            <p className="text-[11px] text-on-surface-variant mt-1">
              ربط ملكية المحفظة بهويتك الرسمية لضمان استرجاع الحساب في أي وقت.
            </p>
          </div>
        </div>
        <div className="bg-surface-container border border-secondary-container/30 rounded-2xl p-4 flex items-start gap-3">
          <span className="material-symbols-outlined text-secondary text-[24px] mt-0.5">
            workspace_premium
          </span>
          <div>
            <h2 className="font-headline-md text-xs font-bold text-on-surface">
              أولوية تنفيذ VIP
            </h2>
            <p className="text-[11px] text-on-surface-variant mt-1">
              اعتماد فوري للحوالات البنكية المحلية والدولية بدون انتظار.
            </p>
          </div>
        </div>
      </section>

      {/* KYC Form */}
      <form
        onSubmit={handleSubmitKyc}
        className="bg-surface-container border border-secondary-container/35 rounded-3xl p-6 md:p-8 space-y-6 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-secondary-container/30 pb-4">
          <div>
            <h2 className="font-headline-md text-base md:text-lg font-bold text-on-surface">
              نموذج إرسال وثائق الهوية الرسمية
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              جميع المستندات المرفوعة مشفرة بالكامل وتُستخدم لأغراض المطابقة
              الأمنية فقط.
            </p>
          </div>
          <span className="text-xs text-tertiary font-bold flex items-center gap-1">
            <span className="material-symbols-outlined text-[16px]">lock</span>
            <span>تشفير SSL 256-Bit</span>
          </span>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-error-container/30 border border-error/40 text-error text-xs font-bold flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-[18px]">
              error
            </span>
            <span>{errorMessage}</span>
          </div>
        )}

        {verificationStatus === "pending" && (
          <div
            role="status"
            className="p-4 rounded-2xl bg-tertiary-container/15 border border-tertiary/40 text-tertiary text-xs md:text-sm font-bold flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-[22px]">
                check_circle
              </span>
              <span>
                تم استلام طلب توثيق الهوية بنجاح! سيقوم فريق المراجعة بتفعيل
                الشارة الموثقة فور انتهاء الفحص.
              </span>
            </div>
          </div>
        )}

        {verificationStatus === "rejected" &&
          kycOverview?.latestRequest?.rejectionReason && (
            <div
              role="alert"
              className="p-4 rounded-2xl bg-error-container/30 border border-error/40 text-error text-xs md:text-sm font-bold flex items-center gap-2.5"
            >
              <span className="material-symbols-outlined text-[20px]">
                error
              </span>
              <span>
                سبب الرفض: {kycOverview.latestRequest.rejectionReason}
              </span>
            </div>
          )}

        {/* Document Type Selector */}
        <div className="space-y-2">
          <span className="text-xs font-bold text-on-surface block">
            1. اختر نوع الوثيقة الرسمية:
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(
              [
                {
                  id: "national_id",
                  label: "بطاقة الهوية الوطنية",
                  icon: "badge",
                },
                {
                  id: "passport",
                  label: "جواز السفر (Passport)",
                  icon: "travel_explore",
                },
                {
                  id: "driver_license",
                  label: "رخصة القيادة السارية",
                  icon: "directions_car",
                },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setDocType(option.id)}
                className={`p-3.5 rounded-2xl border text-right flex items-center gap-3 transition-all cursor-pointer ${
                  docType === option.id
                    ? "bg-primary-container/15 border-primary-container text-primary-container font-bold shadow-md"
                    : "bg-surface border-secondary-container/35 text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <span className="material-symbols-outlined text-[22px]">
                  {option.icon}
                </span>
                <span className="text-xs md:text-sm">{option.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Personal Details */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="kycFullName"
              className="block text-xs font-semibold text-on-surface-variant mb-1.5"
            >
              الاسم الثلاثي (كما في الوثيقة)
            </label>
            <input
              id="kycFullName"
              type="text"
              value={fullNameAr}
              onChange={(e) => setFullNameAr(e.target.value)}
              className="w-full bg-surface border border-secondary-container/40 focus:border-primary-container rounded-xl px-3.5 py-2.5 text-xs md:text-sm text-on-surface focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="kycIdNumber"
              className="block text-xs font-semibold text-on-surface-variant mb-1.5"
            >
              رقم الهوية / جواز السفر
            </label>
            <input
              id="kycIdNumber"
              type="text"
              dir="ltr"
              value={idNumber}
              onChange={(e) => setIdNumber(e.target.value)}
              placeholder="29901011234567"
              className="w-full bg-surface border border-secondary-container/40 focus:border-primary-container rounded-xl px-3.5 py-2.5 text-xs md:text-sm text-on-surface focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="kycCountry"
              className="block text-xs font-semibold text-on-surface-variant mb-1.5"
            >
              دولة الإصدار
            </label>
            <input
              id="kycCountry"
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full bg-surface border border-secondary-container/40 focus:border-primary-container rounded-xl px-3.5 py-2.5 text-xs md:text-sm text-on-surface focus:outline-none"
            />
          </div>
        </div>

        {/* Document Upload Dropzones */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="rounded-2xl border-2 border-dashed border-secondary-container/50 hover:border-primary-container/60 bg-surface/60 p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-all">
            <span className="material-symbols-outlined text-[28px] text-primary-container mb-1.5">
              {frontFileName ? "task_alt" : "id_card"}
            </span>
            <span className="text-xs font-bold text-on-surface">
              الوجه الأمامي للوثيقة (مطلوب)
            </span>
            <span className="text-[11px] text-on-surface-variant mt-1">
              {frontFileName ?? "اضغط لرفع صورة واضحة (PNG / JPG)"}
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileSelect(setFrontFileName)}
              className="hidden"
            />
          </label>

          <label className="rounded-2xl border-2 border-dashed border-secondary-container/50 hover:border-primary-container/60 bg-surface/60 p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-all">
            <span className="material-symbols-outlined text-[28px] text-secondary mb-1.5">
              {backFileName ? "task_alt" : "credit_card"}
            </span>
            <span className="text-xs font-bold text-on-surface">
              الوجه الخلفي للوثيقة
            </span>
            <span className="text-[11px] text-on-surface-variant mt-1">
              {backFileName ?? "اضغط لرفع صورة الخلفية"}
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileSelect(setBackFileName)}
              className="hidden"
            />
          </label>

          <label className="rounded-2xl border-2 border-dashed border-secondary-container/50 hover:border-primary-container/60 bg-surface/60 p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-all">
            <span className="material-symbols-outlined text-[28px] text-tertiary mb-1.5">
              {selfieFileName ? "task_alt" : "face"}
            </span>
            <span className="text-xs font-bold text-on-surface">
              صورة سيلفي مع الوثيقة 
            </span>
            <span className="text-[11px] text-on-surface-variant mt-1">
              {selfieFileName ?? "لتسريع التوثيق الفوري خلال دقائق"}
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileSelect(setSelfieFileName)}
              className="hidden"
            />
          </label>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={submitting || verificationStatus === "pending" || verificationStatus === "approved"}
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-primary-container to-primary text-surface-container-lowest font-headline-md text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(255,196,0,0.3)] hover:brightness-110 transition-all cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[20px]">
              verified_user
            </span>
            <span>
              {submitting
                ? "جاري الإرسال..."
                : verificationStatus === "approved"
                  ? "تم توثيق الحساب"
                  : verificationStatus === "pending"
                    ? "الطلب قيد المراجعة"
                    : "إرسال طلب توثيق الهوية"}
            </span>
          </button>
        </div>
      </form>
    </UserPageLayout>
  );
}
