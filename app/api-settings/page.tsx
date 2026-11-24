"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { USER_ROUTES } from "@/data/user-data";
import {
  fetchMyApiSettingsApi,
  regenerateMyApiTokenApi,
  STORE_API_BASE_URL,
  updateMyApiSettingsApi,
  type CustomerApiSettings,
} from "@/lib/api/customer-api";
import {
  getCustomerMeApi,
  resolveCustomerAssetUrl,
  type CustomerProfile,
} from "@/lib/api/customer-auth";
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

export default function ApiSettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [sidebarUser, setSidebarUser] = useState<DemoUser | undefined>(
    undefined
  );
  const [settings, setSettings] = useState<CustomerApiSettings | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [allowedIps, setAllowedIps] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [allowAllIps, setAllowAllIps] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const me = await getCustomerMeApi();
      if (!me) {
        router.replace("/login");
        return;
      }
      setSidebarUser(mapCustomerToUser(me.customer));
      if (!me.customer.apiEnabled) {
        setSettings(null);
        return;
      }
      const apiData = await fetchMyApiSettingsApi();
      setSettings(apiData);
      setAllowedIps(apiData.allowedIps);
      setWebhookUrl(apiData.webhookUrl);
      setAllowAllIps(apiData.allowAllIps);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "تعذر تحميل إعدادات الـ API."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCopy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast(`تم نسخ ${label} بنجاح`);
    } catch {
      // ignore
    }
  };

  const handleRegenerateToken = async () => {
    if (regenerating) return;
    setRegenerating(true);
    try {
      const updated = await regenerateMyApiTokenApi();
      setSettings(updated);
      showToast("تم إصدار التوكن الجديد بنجاح");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "تعذر تجديد التوكن."
      );
    } finally {
      setRegenerating(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const updated = await updateMyApiSettingsApi({
        allowedIps,
        webhookUrl,
        allowAllIps,
      });
      setSettings(updated);
      showToast("تم حفظ إعدادات الـ API وعناوين الـ IP و Webhook بنجاح");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "تعذر حفظ إعدادات الـ API."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <UserPageLayout user={sidebarUser} maxWidthClass="max-w-[1000px]">
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-surface-container-high border border-tertiary/40 text-tertiary text-xs font-bold shadow-2xl flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-[18px]">
            check_circle
          </span>
          <span>{toast}</span>
        </div>
      )}

      {/* Breadcrumb & Header */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs text-on-surface-variant">
          <Link
            href={USER_ROUTES.homeUser}
            className="hover:text-on-surface transition-colors"
          >
            الرئيسية
          </Link>
          <span className="material-symbols-outlined text-[14px]">
            chevron_left
          </span>
          <span className="text-primary-container font-semibold">
            إعدادات الـ API والتكامل البرمجي
          </span>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container shrink-0">
              <span className="material-symbols-outlined text-[26px]">api</span>
            </div>
            <div>
              <h1 className="font-headline-lg text-2xl font-extrabold text-on-surface">
                إعدادات الـ API والربط البرمجي
              </h1>
              <p className="text-xs md:text-sm text-on-surface-variant mt-1">
                أدر مفتاح الـ API وقائمة الـ IPs المسموحة ورابط الـ Webhook الخاص
                بمتجرك.
              </p>
            </div>
          </div>

          <Link
            href="/api-docs"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black shadow-[0_0_18px_rgba(255,196,0,0.25)] self-start md:self-auto"
          >
            <span className="material-symbols-outlined text-[18px]">
              menu_book
            </span>
            <span>API Documentation</span>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4 animate-pulse">
          <div className="h-32 rounded-3xl bg-surface-container-low border border-surface-container-highest/40" />
          <div className="h-80 rounded-3xl bg-surface-container-low border border-surface-container-highest/40" />
        </div>
      ) : !sidebarUser?.apiEnabled || errorMessage ? (
        <div className="rounded-3xl border border-dashed border-primary-container/30 bg-surface-container-low p-10 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-error/10 border border-error/25 flex items-center justify-center text-error">
            <span className="material-symbols-outlined text-[34px]">lock</span>
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="font-headline-md text-base font-black text-on-surface">
              خدمة الـ API غير مفعلة لحسابك
            </h2>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {errorMessage ||
                "هذه الصفحة تظهر وتعمل فقط للحسابات المفعّل لها الربط البرمجي (API) من إدارة المتجر."}
            </p>
          </div>
          <Link
            href={USER_ROUTES.homeUser}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black"
          >
            <span>العودة للرئيسية</span>
          </Link>
        </div>
      ) : (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="rounded-3xl bg-[#070617] border border-white/[0.08] p-6 sm:p-9 shadow-[0_25px_70px_rgba(0,0,0,0.65)] space-y-6"
        >
          {/* Base URL + API Token */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2 text-right">
              <p className="font-mono text-xs font-black tracking-wider text-[#b4b2c5] uppercase">
                Base URL
              </p>
              <button
                type="button"
                onClick={() => void handleCopy(STORE_API_BASE_URL, "Base URL")}
                className="w-full inline-flex items-center justify-between gap-2.5 rounded-2xl border border-primary-container/40 bg-primary-container/10 hover:bg-primary-container/20 px-4 py-2.5 text-primary-container font-mono text-xs sm:text-sm font-semibold transition-all cursor-pointer"
                dir="ltr"
              >
                <span className="truncate">{STORE_API_BASE_URL}</span>
                <span className="material-symbols-outlined text-[18px] shrink-0">
                  content_copy
                </span>
              </button>
            </div>

            <div className="space-y-2 text-right">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-xs font-black tracking-wider text-[#b4b2c5] uppercase">
                  API TOKEN
                </p>
                <button
                  type="button"
                  disabled={regenerating}
                  onClick={() => void handleRegenerateToken()}
                  className="text-[11px] font-bold text-primary-container hover:underline cursor-pointer disabled:opacity-50"
                >
                  {regenerating
                    ? "جاري التجديد..."
                    : settings?.apiToken
                      ? "تجديد التوكن"
                      : "إظهار / إصدار التوكن الكامل"}
                </button>
              </div>
              <button
                type="button"
                disabled={!settings?.apiToken && !settings?.maskedApiToken}
                onClick={() => {
                  const val = settings?.apiToken || settings?.maskedApiToken;
                  if (val) void handleCopy(val, "API TOKEN");
                }}
                className="w-full inline-flex items-center justify-between gap-2.5 rounded-2xl border border-[#00d66c] bg-[#00d66c]/[0.08] hover:bg-[#00d66c]/[0.16] px-4 py-2.5 text-[#00d66c] font-mono text-xs sm:text-sm font-semibold transition-all cursor-pointer disabled:opacity-50"
                dir="ltr"
              >
                <span className="truncate">
                  {settings?.apiToken ||
                    settings?.maskedApiToken ||
                    "لم يتم إصدار توكن بعد"}
                </span>
                <span className="material-symbols-outlined text-[18px] shrink-0">
                  content_copy
                </span>
              </button>
            </div>
          </div>

          <hr className="border-white/10" />

          {/* Allowed IPs */}
          <div className="space-y-3 text-right">
            <div>
              <label
                htmlFor="profileAllowedIps"
                className="block font-headline-sm text-sm sm:text-base font-bold text-[#d5d4e2]"
              >
                الايبي المسموح لها بالوصول لحسابك :
              </label>
              <span className="block text-xs text-[#9e9cb0] mt-0.5">
                *كل IP بسطر
              </span>
            </div>

            <textarea
              id="profileAllowedIps"
              rows={5}
              dir="ltr"
              value={allowedIps}
              onChange={(e) => setAllowedIps(e.target.value)}
              placeholder="197.55.128.14"
              className="w-full min-h-[150px] rounded-3xl bg-[#16152b] border border-white/[0.05] p-5 text-sm text-white font-mono placeholder:text-[#d5d4e2]/40 focus:outline-none focus:border-[#00d66c]/50 transition-colors"
            />
          </div>

          {/* Webhook URL */}
          <div className="space-y-2 text-right">
            <label
              htmlFor="profileWebhookUrl"
              className="block font-headline-sm text-sm sm:text-base font-bold text-[#d5d4e2]"
            >
              رابط الـ Webhook (اختياري) :
            </label>
            <input
              id="profileWebhookUrl"
              type="url"
              dir="ltr"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://your-store.com/webhooks/rqagency"
              className="w-full h-12 rounded-2xl bg-[#16152b] border border-white/[0.05] px-5 text-sm text-white font-mono placeholder:text-[#d5d4e2]/40 focus:outline-none focus:border-[#00d66c]/50 transition-colors"
            />
          </div>

          {/* Allow All IPs */}
          <div className="flex items-center justify-start gap-2.5 pt-1">
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allowAllIps}
                onChange={(e) => setAllowAllIps(e.target.checked)}
                className="w-5 h-5 rounded-md accent-[#38bdf8] cursor-pointer"
              />
              <span className="font-headline-sm text-sm sm:text-base font-semibold text-[#c4c2d6]">
                السماح لكل الايبيات
              </span>
            </label>
          </div>

          <div className="rounded-2xl bg-[#f05252] text-white p-4 sm:p-5 flex items-center justify-between gap-4 shadow-lg">
            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-white text-[#f05252] flex items-center justify-center shrink-0 mt-0.5 font-black text-sm">
                ✕
              </span>
              <p className="text-xs sm:text-sm leading-relaxed font-semibold">
                <strong className="font-black">السماح بكل الايبيات : </strong>
                خاصية يمكن استخدامها للاختبار وعند الانتهاء من البرمجة يفضل
                إيقافها وتقييد الـ IPs لأمان حسابك.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Link
              href="/api-docs"
              className="text-xs font-bold text-primary-container hover:underline flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]">
                menu_book
              </span>
              <span>عرض توثيق الـ API الكامل (API Documentation)</span>
            </Link>

            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-[#00d66c] hover:brightness-110 text-white font-headline-sm text-sm font-black px-8 py-2.5 shadow-[0_6px_22px_rgba(0,214,108,0.35)] transition-all cursor-pointer disabled:opacity-60"
            >
              {saving ? "جاري الحفظ..." : "حفظ"}
            </button>
          </div>
        </form>
      )}
    </UserPageLayout>
  );
}
