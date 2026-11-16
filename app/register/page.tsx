"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AuthAmbientBackdrop,
  AuthFloatingSupportButton,
} from "@/components/auth/AuthShared";
import { useRegistration } from "@/components/auth/RegistrationContext";
import { STORE_CONFIG } from "@/lib/config";

export default function RegisterPage() {
  const router = useRouter();
  const { data, updateData } = useRegistration();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const passwordChecks = useMemo(() => {
    const val = data.password;
    const rules = [
      {
        id: "length",
        label: "8 أحرف على الأقل",
        met: /.{8,}/.test(val),
        colSpan2: false,
      },
      {
        id: "upper",
        label: "حرف كبير واحد (A-Z)",
        met: /[A-Z]/.test(val),
        colSpan2: false,
      },
      {
        id: "lower",
        label: "حرف صغير واحد (a-z)",
        met: /[a-z]/.test(val),
        colSpan2: false,
      },
      {
        id: "number",
        label: "رقم واحد على الأقل (0-9)",
        met: /[0-9]/.test(val),
        colSpan2: false,
      },
      {
        id: "special",
        label: "رمز خاص واحد على الأقل مثل (@ # $ % !)",
        met: /[^A-Za-z0-9]/.test(val),
        colSpan2: true,
      },
    ];
    const metCount = rules.filter((r) => r.met).length;

    let badgeLabel = "غير مكتمل";
    let badgeClass =
      "font-label-sm text-label-sm px-2 py-0.5 rounded-full bg-surface-container-high text-outline";

    if (metCount > 0 && metCount < 3) {
      badgeLabel = "ضعيفة";
      badgeClass =
        "font-label-sm text-label-sm px-2 py-0.5 rounded-full bg-error-container text-error";
    } else if (metCount >= 3 && metCount < 5) {
      badgeLabel = "متوسطة";
      badgeClass =
        "font-label-sm text-label-sm px-2 py-0.5 rounded-full bg-primary-container/20 text-primary";
    } else if (metCount === 5) {
      badgeLabel = "قوية جداً";
      badgeClass =
        "font-label-sm text-label-sm px-2 py-0.5 rounded-full bg-tertiary-container/20 text-tertiary-container";
    }

    return { rules, metCount, badgeLabel, badgeClass };
  }, [data.password]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    if (!data.firstName.trim() || !data.lastName.trim()) {
      setFormError("يرجى إدخال الاسم الأول واسم العائلة.");
      return;
    }

    const emailTrimmed = data.email.trim();
    if (!emailTrimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      setFormError("يرجى إدخال بريد إلكتروني صحيح.");
      return;
    }

    const usernameTrimmed = data.username.trim();
    if (!usernameTrimmed || !/^[a-zA-Z0-9_]+$/.test(usernameTrimmed)) {
      setFormError("يرجى إدخال اسم مستخدم يتكون من حروف وأرقام فقط.");
      return;
    }

    if (data.password.length < 8) {
      setFormError("يرجى إدخال كلمة مرور تتكون من 8 أحرف على الأقل.");
      return;
    }

    if (!data.agreedToTerms) {
      setFormError("يرجى الموافقة على شروط الخدمة وسياسة الخصوصية للمتابعة.");
      return;
    }

    // Preserve registration data in shared RegistrationContext and navigate to Step 2
    router.push("/complete-information");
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
          {/* Glowing Atmospheric Backdrop */}
          <div className="relative w-full max-w-[540px]">
            {/* Ambient Behind Glow */}
            <div className="absolute -inset-1.5 bg-gradient-to-r from-secondary-container via-primary-container/30 to-secondary-container rounded-2xl blur-xl opacity-40 pointer-events-none" />

            {/* Centered Card Container */}
            <div className="relative bg-surface-container-low/95 backdrop-blur-2xl rounded-2xl shadow-2xl p-6 sm:p-8 flex flex-col items-center">
              {/* Brand Logo & Subtitle */}
              <div className="flex flex-col items-center text-center mb-6">
                <Link
                  href="/"
                  className="relative mb-3 flex items-center justify-center w-20 h-20 group"
                >
                  <Image
                    src="/images/logo.png"
                    alt={STORE_CONFIG.brandNameAr}
                    width={80}
                    height={80}
                    priority
                    className="w-full h-full object-contain drop-shadow-[0_0_20px_rgba(255,196,0,0.35)] group-hover:scale-105 transition-transform"
                  />
                </Link>
                <h1 className="font-headline-md text-headline-md text-on-surface tracking-tight font-extrabold flex items-center gap-1.5">
                  <span>{STORE_CONFIG.brandNameAr}</span>
                  <span className="inline-block w-2 h-2 rounded-full bg-primary-container" />
                </h1>
                <span className="font-label-sm text-label-sm text-primary-container tracking-widest uppercase mt-0.5">
                  {STORE_CONFIG.brandNameEn}
                </span>
                <p className="font-body-md text-body-md text-on-surface-variant mt-1">
                  خدمات رقمية، تجربة أسهل
                </p>
              </div>

              {/* Segmented Auth Mode Switcher */}
              <div className="w-full bg-surface-container p-1 rounded-xl flex items-center mb-6 shadow-inner">
                <Link
                  href="/login"
                  className="flex-1 py-2 text-center rounded-lg font-label-lg text-label-lg text-on-surface-variant hover:text-on-surface transition-all duration-200"
                >
                  تسجيل الدخول
                </Link>
                <button
                  type="button"
                  aria-current="page"
                  className="flex-1 py-2 text-center rounded-lg font-label-lg text-label-lg bg-primary-container text-on-primary-container shadow-md font-bold transition-all duration-200 cursor-default"
                >
                  إنشاء حساب
                </button>
              </div>

              {/* Form Heading */}
              <div className="w-full text-right mb-6">
                <h2 className="font-title-md text-title-md text-on-surface font-bold">
                  إنشاء حساب جديد
                </h2>
                <p className="font-body-md text-body-md text-on-surface-variant mt-0.5">
                  أنشئ حسابك واستمتع بأقوى العروض وشحن فوري
                </p>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="w-full mb-4 p-3 rounded-xl bg-error-container/40 text-error font-label-md text-label-md flex items-center gap-2 text-right"
                >
                  <span className="material-symbols-outlined text-[18px] shrink-0">
                    error
                  </span>
                  <span>{formError}</span>
                </div>
              )}

              {/* Registration Form */}
              <form
                className="w-full flex flex-col gap-4"
                noValidate
                onSubmit={handleSubmit}
              >
                {/* Two-column First & Last Name */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="flex flex-col gap-1.5 text-right">
                    <label
                      className="font-label-md text-label-md text-on-surface-variant flex items-center gap-1"
                      htmlFor="first-name"
                    >
                      الاسم الأول
                    </label>
                    <div className="relative">
                      <input
                        id="first-name"
                        type="text"
                        value={data.firstName}
                        onChange={(e) =>
                          updateData({ firstName: e.target.value })
                        }
                        placeholder="أدخل الاسم الأول"
                        required
                        className="w-full bg-surface-container-high rounded-lg px-3.5 py-2.5 text-on-surface font-body-md text-body-md placeholder:text-outline focus:outline-none focus:bg-surface-bright transition-colors text-right"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5 text-right">
                    <label
                      className="font-label-md text-label-md text-on-surface-variant flex items-center gap-1"
                      htmlFor="last-name"
                    >
                      اسم العائلة
                    </label>
                    <div className="relative">
                      <input
                        id="last-name"
                        type="text"
                        value={data.lastName}
                        onChange={(e) =>
                          updateData({ lastName: e.target.value })
                        }
                        placeholder="أدخل اسم العائلة"
                        required
                        className="w-full bg-surface-container-high rounded-lg px-3.5 py-2.5 text-on-surface font-body-md text-body-md placeholder:text-outline focus:outline-none focus:bg-surface-bright transition-colors text-right"
                      />
                    </div>
                  </div>
                </div>

                {/* Email Field */}
                <div className="flex flex-col gap-1.5 text-right">
                  <label
                    className="font-label-md text-label-md text-on-surface-variant flex items-center gap-1"
                    htmlFor="email"
                  >
                    البريد الإلكتروني
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="email"
                      type="email"
                      dir="ltr"
                      value={data.email}
                      onChange={(e) => updateData({ email: e.target.value })}
                      placeholder="example@domain.com"
                      required
                      className="w-full bg-surface-container-high rounded-lg pl-3.5 pr-10 py-2.5 text-on-surface font-body-md text-body-md placeholder:text-outline focus:outline-none focus:bg-surface-bright transition-colors text-left"
                    />
                    <span className="material-symbols-outlined absolute right-3 text-outline text-[18px] pointer-events-none">
                      mail
                    </span>
                  </div>
                </div>

                {/* Username Field */}
                <div className="flex flex-col gap-1.5 text-right">
                  <div className="flex justify-between items-center">
                    <label
                      className="font-label-md text-label-md text-on-surface-variant"
                      htmlFor="username"
                    >
                      اسم المستخدم
                    </label>
                    <span className="font-label-sm text-label-sm text-outline">
                      حروف وأرقام فقط
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      id="username"
                      type="text"
                      dir="ltr"
                      value={data.username}
                      onChange={(e) => updateData({ username: e.target.value })}
                      placeholder="rawaqan_vip"
                      required
                      className="w-full bg-surface-container-high rounded-lg pl-3.5 pr-10 py-2.5 text-on-surface font-body-md text-body-md placeholder:text-outline focus:outline-none focus:bg-surface-bright transition-colors text-left"
                    />
                    <span className="material-symbols-outlined absolute right-3 text-outline text-[18px] pointer-events-none">
                      alternate_email
                    </span>
                  </div>
                </div>

                {/* Password Field with Visibility Toggle */}
                <div className="flex flex-col gap-1.5 text-right">
                  <label
                    className="font-label-md text-label-md text-on-surface-variant"
                    htmlFor="password"
                  >
                    كلمة المرور
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={data.password}
                      onChange={(e) => updateData({ password: e.target.value })}
                      placeholder="••••••••••••"
                      required
                      className="w-full bg-surface-container-high rounded-lg pr-10 pl-10 py-2.5 text-on-surface font-body-md text-body-md placeholder:text-outline focus:outline-none focus:bg-surface-bright transition-colors"
                    />
                    <span className="material-symbols-outlined absolute right-3 text-outline text-[18px] pointer-events-none">
                      lock
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label="عرض أو إخفاء كلمة المرور"
                      className="absolute left-3 text-outline hover:text-on-surface transition-colors flex items-center justify-center p-1 rounded cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[20px]">
                        {showPassword ? "visibility_off" : "visibility"}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Password Validation Checklist Box */}
                <div className="bg-surface-container p-3.5 rounded-xl flex flex-col gap-2 mt-1">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md text-on-surface-variant font-semibold">
                      شروط قوة كلمة المرور:
                    </span>
                    <span className={passwordChecks.badgeClass}>
                      {passwordChecks.badgeLabel}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-right pt-1">
                    {passwordChecks.rules.map((rule) => (
                      <div
                        key={rule.id}
                        className={`flex items-center gap-2 transition-colors ${
                          rule.colSpan2 ? "sm:col-span-2" : ""
                        } ${rule.met ? "text-tertiary-container" : "text-outline"}`}
                      >
                        <span
                          className="material-symbols-outlined text-[16px]"
                          style={{
                            fontVariationSettings: rule.met
                              ? "'FILL' 1"
                              : "'FILL' 0",
                          }}
                        >
                          {rule.met ? "check_circle" : "radio_button_unchecked"}
                        </span>
                        <span className="font-label-sm text-label-sm">
                          {rule.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Terms Agreement Checkbox */}
                <label className="flex items-start gap-2.5 mt-2 cursor-pointer select-none text-right">
                  <input
                    id="terms-agree"
                    type="checkbox"
                    checked={data.agreedToTerms}
                    onChange={(e) =>
                      updateData({ agreedToTerms: e.target.checked })
                    }
                    required
                    className="mt-1 w-4 h-4 rounded bg-surface-container-high accent-primary-container text-primary-container focus:ring-0 cursor-pointer"
                  />
                  <span className="font-body-md text-body-md text-on-surface-variant leading-tight">
                    أوافق على{" "}
                    <a
                      className="text-primary hover:underline"
                      href="#terms"
                      onClick={(e) => e.preventDefault()}
                    >
                      شروط الخدمة
                    </a>{" "}
                    و{" "}
                    <a
                      className="text-primary hover:underline"
                      href="#privacy"
                      onClick={(e) => e.preventDefault()}
                    >
                      سياسة الخصوصية
                    </a>{" "}
                    الخاصة بـ {STORE_CONFIG.brandNameAr}
                  </span>
                </label>

                {/* Submit Button */}
                <button
                  type="submit"
                  className="w-full mt-2 py-3.5 px-6 rounded-xl bg-primary-container text-on-primary-container font-label-lg text-label-lg font-bold shadow-lg shadow-primary-container/20 hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>إنشاء الحساب والمتابعة</span>
                  <span className="material-symbols-outlined text-[20px]">
                    arrow_back
                  </span>
                </button>

                {/* Divider */}
                <div className="relative flex items-center my-3">
                  <div className="flex-grow h-px bg-surface-container-highest" />
                  <span className="flex-shrink mx-4 font-label-sm text-label-sm text-outline">
                    أو المتابعة عبر
                  </span>
                  <div className="flex-grow h-px bg-surface-container-highest" />
                </div>

                {/* Google OAuth Button */}
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="w-full py-3 px-4 rounded-xl bg-surface-container-highest hover:bg-surface-bright text-on-surface font-label-lg text-label-lg transition-all flex items-center justify-center gap-3 shadow-sm cursor-pointer"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      fill="#4285F4"
                    />
                    <path
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      fill="#34A853"
                    />
                    <path
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      fill="#EA4335"
                    />
                  </svg>
                  <span>المتابعة باستخدام Google</span>
                </button>
              </form>

              {/* Footer Info */}
              <div className="mt-8 pt-4 w-full flex flex-col sm:flex-row items-center justify-between text-center gap-2">
                <span className="font-label-sm text-label-sm text-outline">
                  جميع الحقوق محفوظة لدى {STORE_CONFIG.brandNameAr} ({STORE_CONFIG.brandNameEn}) © {STORE_CONFIG.copyrightYear}
                </span>
                <div className="flex items-center gap-3">
                  <a
                    className="font-label-sm text-label-sm text-outline hover:text-on-surface-variant transition-colors"
                    href="#help"
                    onClick={(e) => e.preventDefault()}
                  >
                    مساعدة
                  </a>
                  <span className="text-outline text-[10px]">•</span>
                  <a
                    className="font-label-sm text-label-sm text-outline hover:text-on-surface-variant transition-colors"
                    href="#security"
                    onClick={(e) => e.preventDefault()}
                  >
                    الأمان
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
