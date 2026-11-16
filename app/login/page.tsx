"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AuthAmbientBackdrop,
  AuthFloatingSupportButton,
} from "@/components/auth/AuthShared";
import { STORE_CONFIG } from "@/lib/config";

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [identifierError, setIdentifierError] = useState(false);
  const [passwordError, setPasswordError] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "info" | "warning";
    icon: string;
    text: string;
  } | null>(null);

  const handleLoginSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatusMessage(null);

    const trimmedIdentifier = identifier.trim();
    const isIdInvalid = !trimmedIdentifier;
    const isPwdInvalid = !password || password.length < 6;

    setIdentifierError(isIdInvalid);
    setPasswordError(isPwdInvalid);

    if (isIdInvalid || isPwdInvalid) {
      return;
    }

    // TODO(BACKEND): Connect login form submission to authentication endpoint.
    // Per specification: Do not implement real authentication or pretend a server completed login.
    setStatusMessage({
      type: "info",
      icon: "info",
      text: "تم التحقق من الحقول بنجاح — سيتم تفعيل تسجيل الدخول الفعلي عند ربط الخادم (Backend).",
    });
  };

  const handleForgotPassword = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const trimmedIdentifier = identifier.trim();
    // TODO(BACKEND): Connect password recovery email endpoint in backend phase.
    if (trimmedIdentifier) {
      setStatusMessage({
        type: "info",
        icon: "mail",
        text: `واجهة استعادة كلمة المرور جاهزة للبريد/المعرف: ${trimmedIdentifier} (سيتم الإرسال الفعلي عند ربط الخادم).`,
      });
    } else {
      setStatusMessage({
        type: "warning",
        icon: "mail",
        text: "يرجى إدخال بريدك الإلكتروني أو اسم المستخدم في الحقل أولاً لاستعادة كلمة المرور.",
      });
    }
  };

  /**
   * Google Authentication Flow (Path B):
   * Bypasses `/register`, `/complete-information`, and `/email-confirmation` and navigates directly to `/`.
   * TODO(BACKEND): Replace placeholder navigation with real Google OAuth 2.0 flow in the backend phase.
   */
  const handleGoogleSignIn = () => {
    router.push("/");
  };

  return (
    <div className="bg-surface font-body-lg text-body-lg text-on-surface antialiased min-h-screen relative overflow-x-hidden selection:bg-primary selection:text-on-primary">
      <AuthAmbientBackdrop />
      <AuthFloatingSupportButton />

      <main className="relative z-10 w-full min-h-screen flex flex-col justify-center items-center px-margin md:px-margin-desktop py-space-xl">
        <div className="flex flex-col w-full items-center justify-center py-space-md">
          {/* Glowing Background Nebula Effect */}
          <div className="relative w-full max-w-[480px]">
            {/* Ambient Cyan & Gold Glow Orbs */}
            <div className="absolute -top-16 -right-12 w-64 h-64 rounded-full bg-primary-container/20 blur-[90px] pointer-events-none -z-10" />
            <div className="absolute -bottom-16 -left-12 w-64 h-64 rounded-full bg-tertiary-container/15 blur-[90px] pointer-events-none -z-10" />

            {/* Main Glass Card Container */}
            <div className="w-full bg-surface-container/95 backdrop-blur-xl rounded-xl p-space-md sm:p-space-lg shadow-2xl relative overflow-hidden transition-all duration-300">
              {/* Top Neon Highlight Accent */}
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-primary-container to-transparent opacity-80" />

              {/* Header / Brand Section */}
              <div className="flex flex-col items-center text-center mb-space-lg">
                {/* Store Logo without background */}
                <Link
                  href="/"
                  className="relative group cursor-pointer mb-space-sm flex items-center justify-center"
                >
                  <div className="relative w-20 h-20 flex items-center justify-center group-hover:scale-105 transition-all duration-300">
                    <Image
                      src="/images/logo.png"
                      alt={STORE_CONFIG.brandNameAr}
                      width={80}
                      height={80}
                      priority
                      className="w-full h-full object-contain drop-shadow-[0_0_20px_rgba(255,196,0,0.35)]"
                    />
                  </div>
                  {/* Sparkle Micro-badge */}
                  <div className="absolute -bottom-1 -right-1 bg-tertiary-container text-on-tertiary-container rounded-full p-0.5 flex items-center justify-center shadow-sm">
                    <span className="material-symbols-outlined text-[14px]">
                      verified
                    </span>
                  </div>
                </Link>
                <h1 className="font-headline-md text-headline-md text-on-surface tracking-tight">
                  {STORE_CONFIG.brandNameAr}
                </h1>
                <span className="font-label-sm text-label-sm text-primary-container tracking-widest uppercase mt-0.5">
                  {STORE_CONFIG.brandNameEn}
                </span>
                <p className="font-body-md text-body-md text-on-surface-variant mt-1">
                  خدمات رقمية، تجربة أسهل وأسرع
                </p>
              </div>

              {/* Segmented Tab Navigation */}
              <div className="grid grid-cols-2 p-1 bg-surface-container-lowest rounded-xl mb-space-lg gap-1">
                <button
                  type="button"
                  aria-current="page"
                  className="py-2.5 px-4 rounded-lg font-label-lg text-label-lg transition-all duration-200 flex items-center justify-center gap-1.5 bg-primary-container text-on-primary-container shadow-md cursor-default"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    login
                  </span>
                  <span>تسجيل الدخول</span>
                </button>
                <Link
                  href="/register"
                  className="py-2.5 px-4 rounded-lg font-label-lg text-label-lg transition-all duration-200 flex items-center justify-center gap-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/60"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    person_add
                  </span>
                  <span>إنشاء حساب</span>
                </Link>
              </div>

              {/* Form Subheading */}
              <div className="mb-space-md text-right">
                <h2 className="font-title-md text-title-md text-on-surface mb-1">
                  مرحباً بك من جديد!
                </h2>
                <p className="font-body-md text-body-md text-on-surface-variant">
                  سجل الدخول لمتابعة تجربة شراء آمنة وشحن فوري لبطاقاتك.
                </p>
              </div>

              {/* Live Feedback Banner */}
              {statusMessage && (
                <div
                  role="status"
                  className="mb-space-md p-3 rounded-lg font-body-md text-body-md flex items-center gap-2 transition-all bg-secondary-container/30 text-secondary"
                >
                  <span className="material-symbols-outlined text-[20px] shrink-0">
                    {statusMessage.icon}
                  </span>
                  <span>{statusMessage.text}</span>
                </div>
              )}

              {/* Authentication Form */}
              <form
                className="space-y-space-md"
                noValidate
                onSubmit={handleLoginSubmit}
              >
                {/* Field 1: Email or Username */}
                <div className="text-right">
                  <label
                    className="block font-label-md text-label-md text-on-surface mb-1.5"
                    htmlFor="user-identifier"
                  >
                    البريد الإلكتروني أو اسم المستخدم
                  </label>
                  <div className="relative">
                    <input
                      id="user-identifier"
                      name="identifier"
                      type="text"
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        if (identifierError) setIdentifierError(false);
                      }}
                      placeholder="name@example.com أو user_vip"
                      required
                      className="w-full bg-surface-container-highest text-on-surface rounded-xl px-4 py-3.5 pr-11 font-body-md text-body-md placeholder:text-outline focus:outline-none focus:bg-surface-bright transition-colors"
                    />
                    <span className="material-symbols-outlined absolute right-3.5 top-1/2 -translate-y-1/2 text-outline text-[20px] pointer-events-none">
                      alternate_email
                    </span>
                  </div>
                  {identifierError && (
                    <span className="block text-error font-label-sm text-label-sm mt-1">
                      يرجى كتابة البريد الإلكتروني أو اسم المستخدم
                    </span>
                  )}
                </div>

                {/* Field 2: Password */}
                <div className="text-right">
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      className="font-label-md text-label-md text-on-surface"
                      htmlFor="user-password"
                    >
                      كلمة المرور
                    </label>
                    <a
                      href="#forgot-password"
                      onClick={handleForgotPassword}
                      className="font-label-sm text-label-sm text-primary hover:underline transition-colors"
                    >
                      هل نسيت كلمة المرور؟
                    </a>
                  </div>
                  <div className="relative">
                    <input
                      id="user-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (passwordError) setPasswordError(false);
                      }}
                      placeholder="••••••••"
                      required
                      className="w-full bg-surface-container-highest text-on-surface rounded-xl px-11 py-3.5 font-body-md text-body-md placeholder:text-outline focus:outline-none focus:bg-surface-bright transition-colors"
                    />
                    <span className="material-symbols-outlined absolute right-3.5 top-1/2 -translate-y-1/2 text-outline text-[20px] pointer-events-none">
                      lock
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label="عرض أو إخفاء كلمة المرور"
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface transition-colors p-1 flex items-center justify-center cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[20px]">
                        {showPassword ? "visibility_off" : "visibility"}
                      </span>
                    </button>
                  </div>
                  {passwordError && (
                    <span className="block text-error font-label-sm text-label-sm mt-1">
                      يجب أن تحتوي كلمة المرور على 6 خانات على الأقل
                    </span>
                  )}
                </div>

                {/* Remember Me Checkbox */}
                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2.5 cursor-pointer select-none group">
                    <input
                      id="remember-me"
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded accent-primary-container cursor-pointer"
                    />
                    <span className="font-label-md text-label-md text-on-surface-variant group-hover:text-on-surface transition-colors">
                      تذكرني في هذه الجلسة
                    </span>
                  </label>
                  <div className="flex items-center gap-1 text-tertiary-container font-label-sm text-label-sm">
                    <span className="material-symbols-outlined text-[16px]">
                      bolt
                    </span>
                    <span>دخول سريع</span>
                  </div>
                </div>

                {/* Primary Action CTA Button */}
                <button
                  type="submit"
                  className="w-full bg-primary-container hover:bg-primary-fixed-dim text-on-primary-container font-label-lg text-label-lg py-3.5 rounded-xl transition-all duration-200 flex items-center justify-center gap-2 shadow-lg shadow-primary-container/20 active:scale-[0.98] mt-space-md cursor-pointer"
                >
                  <span>تسجيل الدخول</span>
                  <span className="material-symbols-outlined text-[20px]">
                    arrow_forward
                  </span>
                </button>
              </form>

              {/* Social / Alternative Section Divider */}
              <div className="relative my-space-lg text-center">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full h-px bg-surface-container-highest" />
                </div>
                <div className="relative flex justify-center">
                  <span className="px-3 bg-surface-container text-on-surface-variant font-label-sm text-label-sm rounded-full">
                    أو المتابعة عبر
                  </span>
                </div>
              </div>

              {/* Google Social Login Button */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="w-full bg-surface-bright hover:bg-surface-container-highest text-on-surface font-label-lg text-label-lg py-3 rounded-xl transition-all duration-200 flex items-center justify-center gap-3 active:scale-[0.98] shadow-sm cursor-pointer"
              >
                <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24">
                  <path
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.65v3h3.86c2.26-2.09 3.685-5.17 3.685-9.09z"
                    fill="#4285F4"
                  />
                  <path
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.37 24 12 24z"
                    fill="#34A853"
                  />
                  <path
                    d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.61H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.39l3.98-3.1z"
                    fill="#FBBC05"
                  />
                  <path
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.26 2.7 1.29 6.61l3.98 3.1c.95-2.85 3.6-4.96 6.73-4.96z"
                    fill="#EA4335"
                  />
                </svg>
                <span>المتابعة باستخدام Google</span>
              </button>

              {/* Instant Delivery & Trust Guarantee Badges */}
              <div className="mt-space-lg pt-space-md flex items-center justify-around text-center">
                <div className="flex items-center gap-1.5 text-on-surface-variant font-label-sm text-label-sm">
                  <span className="material-symbols-outlined text-tertiary-container text-[18px]">
                    verified_user
                  </span>
                  <span>دفع موثوق ومشفّر</span>
                </div>
                <div className="w-1 h-1 rounded-full bg-outline-variant" />
                <div className="flex items-center gap-1.5 text-on-surface-variant font-label-sm text-label-sm">
                  <span className="material-symbols-outlined text-primary-container text-[18px]">
                    bolt
                  </span>
                  <span>تسليم فوري للأكواد</span>
                </div>
              </div>
            </div>

            {/* Footer Copyright & Legal Links */}
            <div className="mt-space-md text-center space-y-1">
              <p className="font-label-sm text-label-sm text-on-surface-variant/80">
                جميع الحقوق محفوظة لدى {STORE_CONFIG.brandNameAr} ({STORE_CONFIG.brandNameEn}) © {STORE_CONFIG.copyrightYear}
              </p>
              <div className="flex justify-center items-center gap-3 font-label-sm text-label-sm text-outline">
                <a
                  className="hover:text-primary transition-colors"
                  href="#terms"
                  onClick={(e) => e.preventDefault()}
                >
                  شروط الاستخدام
                </a>
                <span>•</span>
                <a
                  className="hover:text-primary transition-colors"
                  href="#privacy"
                  onClick={(e) => e.preventDefault()}
                >
                  سياسة الخصوصية
                </a>
                <span>•</span>
                <a
                  className="hover:text-primary transition-colors"
                  href="#refund"
                  onClick={(e) => e.preventDefault()}
                >
                  سياسة الاسترجاع
                </a>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
