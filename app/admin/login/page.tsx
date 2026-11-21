"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { STORE_CONFIG } from "@/lib/config";
import {
  AdminApiError,
  adminLoginApi,
  adminMeApi,
} from "@/lib/api/admin-auth";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("reason") === "session_expired") {
        setError("انتهت جلسة تسجيل الدخول، يرجى تسجيل الدخول مرة أخرى.");
      }
    }

    adminMeApi({ skipAutoLogout: true })
      .then(() => {
        if (active) {
          router.replace("/admin");
        }
      })
      .catch(() => {
        // Not authenticated; remain on login page
      });
    return () => {
      active = false;
    };
  }, [router]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSuccessMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password.trim()) {
      setError("يرجى إدخال البريد الإلكتروني وكلمة المرور.");
      return;
    }

    if (password.trim().length < 8) {
      setError("كلمة المرور يجب أن لا تقل عن 8 أحرف.");
      return;
    }

    setSubmitting(true);

    try {
      await adminLoginApi({
        email: normalizedEmail,
        password,
        rememberMe,
      });
      setSuccessMessage("تم تسجيل الدخول بنجاح، جاري التوجيه إلى لوحة التحكم...");
      router.replace("/admin");
    } catch (err) {
      if (err instanceof AdminApiError) {
        setError(err.message);
      } else {
        setError("تعذر الاتصال بخادم المصادقة. تأكد من تشغيل الخادم.");
      }
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-surface text-on-surface flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      {/* Ambient Background Glows */}
      <div className="pointer-events-none absolute -top-32 -right-24 w-96 h-96 rounded-full bg-primary-container/15 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-32 -left-24 w-96 h-96 rounded-full bg-tertiary-container/12 blur-[120px]" />

      <div className="relative w-full max-w-[460px]">
        <div className="w-full bg-surface-container/95 backdrop-blur-xl rounded-2xl p-6 sm:p-8 shadow-2xl border border-surface-container-highest/50 relative overflow-hidden">
          {/* Top Highlight Accent */}
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-primary-container to-transparent opacity-85" />

          {/* Brand Logo & Title */}
          <div className="flex flex-col items-center text-center mb-7">
            <Link
              href="/"
              className="relative group mb-3 flex items-center justify-center"
            >
              <div className="relative w-20 h-20 flex items-center justify-center group-hover:scale-105 transition-transform duration-300">
                <Image
                  src="/images/logo.png"
                  alt={STORE_CONFIG.brandNameAr}
                  width={80}
                  height={80}
                  priority
                  className="w-full h-full object-contain drop-shadow-[0_0_22px_rgba(255,196,0,0.38)]"
                />
              </div>
              <div className="absolute -bottom-1 -right-1 bg-primary-container text-on-primary-container rounded-full p-1 flex items-center justify-center shadow-md">
                <span className="material-symbols-outlined text-[14px]">
                  admin_panel_settings
                </span>
              </div>
            </Link>

            <h1 className="font-headline-md text-xl sm:text-2xl font-black text-on-surface tracking-tight">
              {STORE_CONFIG.brandNameAr}
            </h1>
            <span className="font-label-sm text-[11px] font-bold text-primary-container tracking-widest uppercase mt-0.5">
              {STORE_CONFIG.brandNameEn} • ADMIN PORTAL
            </span>
            <p className="text-xs text-secondary mt-2">
              تسجيل الدخول إلى لوحة تحكم الإدارة والعمليات
            </p>
          </div>

          {/* Success Alert */}
          {successMessage && (
            <div
              role="status"
              className="mb-5 flex items-center gap-2.5 p-3.5 rounded-xl bg-tertiary-container/20 border border-tertiary/40 text-tertiary text-xs font-bold"
            >
              <span className="material-symbols-outlined text-[18px] shrink-0">
                check_circle
              </span>
              <span>{successMessage}</span>
            </div>
          )}

          {/* Error Alert */}
          {error && (
            <div
              role="alert"
              className="mb-5 flex items-center gap-2.5 p-3.5 rounded-xl bg-error-container/25 border border-error/40 text-error text-xs font-bold"
            >
              <span className="material-symbols-outlined text-[18px] shrink-0">
                error
              </span>
              <span>{error}</span>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-email"
                className="block text-xs font-bold text-on-surface"
              >
                البريد الإلكتروني للإدارة
              </label>
              <div className="relative">
                <span className="material-symbols-outlined text-[19px] text-secondary absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  mail
                </span>
                <input
                  id="admin-email"
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@roknrawqan.com"
                  className="w-full h-11 pr-11 pl-3.5 rounded-xl bg-surface-container-lowest border border-surface-container-highest/60 text-sm text-on-surface placeholder:text-secondary/50 focus:outline-none focus:border-primary-container transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-password"
                className="block text-xs font-bold text-on-surface"
              >
                كلمة المرور
              </label>
              <div className="relative">
                <span className="material-symbols-outlined text-[19px] text-secondary absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  lock
                </span>
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  dir="ltr"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full h-11 pr-11 pl-11 rounded-xl bg-surface-container-lowest border border-surface-container-highest/60 text-sm text-on-surface placeholder:text-secondary/50 focus:outline-none focus:border-primary-container transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary hover:text-on-surface cursor-pointer flex items-center justify-center"
                >
                  <span className="material-symbols-outlined text-[19px]">
                    {showPassword ? "visibility_off" : "visibility"}
                  </span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-secondary cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded accent-primary-container cursor-pointer"
                />
                <span>تذكر جلسة الدخول</span>
              </label>

              <span className="text-[11px] text-secondary/80 flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px] text-tertiary">
                  verified_user
                </span>
                <span>دخول آمن للوحة الإدارة</span>
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 mt-2 rounded-xl bg-primary-container text-on-primary-container font-bold text-sm shadow-[0_0_22px_rgba(255,196,0,0.28)] hover:brightness-105 disabled:opacity-60 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <span className="material-symbols-outlined text-[18px] animate-spin">
                    progress_activity
                  </span>
                  <span>جاري التحقق والدخول...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[19px]">
                    login
                  </span>
                  <span>تسجيل الدخول للوحة الإدارة</span>
                </>
              )}
            </button>
          </form>
        </div>

        <div className="mt-5 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-secondary hover:text-primary-container transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">
              storefront
            </span>
            <span>العودة إلى واجهة المتجر الرئيسية</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
