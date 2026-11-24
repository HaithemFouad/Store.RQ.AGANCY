"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AuthAmbientBackdrop,
  AuthFloatingSupportButton,
} from "@/components/auth/AuthShared";
import { useRegistration } from "@/components/auth/RegistrationContext";
import {
  googleLoginCustomerApi,
  loginCustomerApi,
} from "@/lib/api/customer-auth";
import { AUTH_NOTICE_STORAGE_KEY } from "@/lib/api/customer-client";
import { STORE_CONFIG } from "@/lib/config";
import type { AuthModalMode } from "@/types/store";

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsIdApi {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      text?: "signin_with" | "signup_with" | "continue_with" | "signin";
      shape?: "rectangular" | "pill" | "circle" | "square";
      width?: number;
      locale?: string;
    }
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsIdApi;
      };
    };
  }
}

const GOOGLE_CLIENT_ID = (
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ""
).trim();

export function CustomerAuthPortal({
  initialMode = "login",
}: {
  initialMode?: AuthModalMode;
}) {
  const router = useRouter();
  const { data, updateData } = useRegistration();

  const [mode, setMode] = useState<AuthModalMode>(initialMode);

  // Login state
  const [identifier, setIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [identifierError, setIdentifierError] = useState(false);
  const [passwordError, setPasswordError] = useState(false);
  const [loginSubmitting, setLoginSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);
  const googleBusyRef = useRef(false);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: "info" | "warning" | "error";
    icon: string;
    text: string;
  } | null>(null);

  useEffect(() => {
    try {
      const notice = sessionStorage.getItem(AUTH_NOTICE_STORAGE_KEY);
      if (notice) {
        sessionStorage.removeItem(AUTH_NOTICE_STORAGE_KEY);
        setStatusMessage({
          type: "warning",
          icon: "gpp_maybe",
          text: notice,
        });
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Register state
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const switchMode = (nextMode: AuthModalMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setStatusMessage(null);
    setFormError(null);
    setIdentifierError(false);
    setPasswordError(false);
    if (typeof window !== "undefined") {
      window.history.replaceState(
        null,
        "",
        nextMode === "login" ? "/login" : "/register"
      );
    }
  };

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

  const handleLoginSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loginSubmitting) return;
    setStatusMessage(null);

    const trimmedIdentifier = identifier.trim();
    const isIdInvalid = !trimmedIdentifier;
    const isPwdInvalid = !loginPassword || loginPassword.length < 6;

    setIdentifierError(isIdInvalid);
    setPasswordError(isPwdInvalid);

    if (isIdInvalid || isPwdInvalid) {
      return;
    }

    setLoginSubmitting(true);
    try {
      await loginCustomerApi({
        identifier: trimmedIdentifier,
        password: loginPassword,
        rememberMe,
      });
      router.push("/home_user");
    } catch (err) {
      setStatusMessage({
        type: "error",
        icon: "error",
        text:
          err instanceof Error
            ? err.message
            : "تعذر تسجيل الدخول، يرجى التحقق من بياناتك.",
      });
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleRegisterSubmit = (e: React.FormEvent<HTMLFormElement>) => {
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

    router.push("/complete-information");
  };

  const handleForgotPassword = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const trimmedIdentifier = identifier.trim();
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

  const handleGoogleCredential = useCallback(
    async (response: GoogleCredentialResponse) => {
      if (!response?.credential) {
        // User cancelled or dismissed Google dialog — do nothing
        return;
      }
      if (googleBusyRef.current) return;
      googleBusyRef.current = true;
      setGoogleSubmitting(true);
      setStatusMessage(null);
      setFormError(null);

      try {
        const res = await googleLoginCustomerApi({
          credential: response.credential,
          rememberMe,
        });
        const needsProfileCompletion =
          !res.customer?.phone?.trim() || !res.customer?.countryName?.trim();
        router.push(
          needsProfileCompletion ? "/complete-information" : "/home_user"
        );
        router.refresh();
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "تعذر تسجيل الدخول عبر Google، يرجى المحاولة مرة أخرى.";
        setStatusMessage({
          type: "error",
          icon: "error",
          text: msg,
        });
        setFormError(msg);
      } finally {
        googleBusyRef.current = false;
        setGoogleSubmitting(false);
      }
    },
    [rememberMe, router]
  );

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || typeof window === "undefined") {
      return;
    }

    const renderGoogleBtn = () => {
      const idApi = window.google?.accounts?.id;
      if (!idApi || !googleBtnRef.current) return false;
      idApi.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (res) => {
          void handleGoogleCredential(res);
        },
        cancel_on_tap_outside: true,
      });
      googleBtnRef.current.innerHTML = "";
      idApi.renderButton(googleBtnRef.current, {
        theme: "filled_black",
        size: "large",
        text: mode === "register" ? "signup_with" : "continue_with",
        shape: "rectangular",
        width: 380,
        locale: "ar",
      });
      setGoogleReady(true);
      return true;
    };

    if (renderGoogleBtn()) return;

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    const onLoad = () => {
      renderGoogleBtn();
    };
    const onError = () => {
      setGoogleReady(false);
    };

    if (existingScript) {
      existingScript.addEventListener("load", onLoad);
      existingScript.addEventListener("error", onError);
      return () => {
        existingScript.removeEventListener("load", onLoad);
        existingScript.removeEventListener("error", onError);
      };
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.addEventListener("load", onLoad);
    script.addEventListener("error", onError);
    document.head.appendChild(script);

    return () => {
      script.removeEventListener("load", onLoad);
      script.removeEventListener("error", onError);
    };
  }, [handleGoogleCredential, mode]);

  const handleGoogleFallbackClick = () => {
    setStatusMessage({
      type: "warning",
      icon: "info",
      text: GOOGLE_CLIENT_ID
        ? "جاري تحميل خدمة Google، يرجى المحاولة بعد لحظة."
        : "تسجيل الدخول عبر Google غير مهيأ حالياً (NEXT_PUBLIC_GOOGLE_CLIENT_ID غير مضبوط).",
    });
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

              {/* Instant Segmented Tab Navigation (no page reload) */}
              <div className="grid grid-cols-2 p-1 bg-surface-container-lowest rounded-xl mb-space-lg gap-1">
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  aria-current={mode === "login" ? "page" : undefined}
                  className={`py-2.5 px-4 rounded-lg font-label-lg text-label-lg transition-all duration-200 flex items-center justify-center gap-1.5 ${
                    mode === "login"
                      ? "bg-primary-container text-on-primary-container shadow-md cursor-default"
                      : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/60 cursor-pointer"
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    login
                  </span>
                  <span>تسجيل الدخول</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("register")}
                  aria-current={mode === "register" ? "page" : undefined}
                  className={`py-2.5 px-4 rounded-lg font-label-lg text-label-lg transition-all duration-200 flex items-center justify-center gap-1.5 ${
                    mode === "register"
                      ? "bg-primary-container text-on-primary-container shadow-md cursor-default"
                      : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/60 cursor-pointer"
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    person_add
                  </span>
                  <span>إنشاء حساب</span>
                </button>
              </div>

              {mode === "login" ? (
                <>
                  {/* Login Subheading */}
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
                      className={`mb-space-md p-3 rounded-lg font-body-md text-body-md flex items-center gap-2 transition-all ${
                        statusMessage.type === "error"
                          ? "bg-error-container/40 text-error"
                          : "bg-secondary-container/30 text-secondary"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[20px] shrink-0">
                        {statusMessage.icon}
                      </span>
                      <span>{statusMessage.text}</span>
                    </div>
                  )}

                  {/* Login Form */}
                  <form
                    className="space-y-space-md"
                    noValidate
                    onSubmit={(e) => void handleLoginSubmit(e)}
                  >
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
                          type={showLoginPassword ? "text" : "password"}
                          value={loginPassword}
                          onChange={(e) => {
                            setLoginPassword(e.target.value);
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
                          onClick={() =>
                            setShowLoginPassword((prev) => !prev)
                          }
                          aria-label="عرض أو إخفاء كلمة المرور"
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface transition-colors p-1 flex items-center justify-center cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[20px]">
                            {showLoginPassword
                              ? "visibility_off"
                              : "visibility"}
                          </span>
                        </button>
                      </div>
                      {passwordError && (
                        <span className="block text-error font-label-sm text-label-sm mt-1">
                          يجب أن تحتوي كلمة المرور على 6 خانات على الأقل
                        </span>
                      )}
                    </div>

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

                    <button
                      type="submit"
                      disabled={loginSubmitting}
                      className="w-full bg-primary-container hover:bg-primary-fixed-dim text-on-primary-container font-label-lg text-label-lg py-3.5 rounded-xl transition-all duration-200 flex items-center justify-center gap-2 shadow-lg shadow-primary-container/20 active:scale-[0.98] mt-space-md cursor-pointer disabled:opacity-60"
                    >
                      <span>
                        {loginSubmitting ? "جاري تسجيل الدخول..." : "تسجيل الدخول"}
                      </span>
                      <span className="material-symbols-outlined text-[20px]">
                        arrow_forward
                      </span>
                    </button>
                  </form>
                </>
              ) : (
                <>
                  {/* Register Subheading */}
                  <div className="mb-space-md text-right">
                    <h2 className="font-title-md text-title-md text-on-surface mb-1">
                      إنشاء حساب جديد
                    </h2>
                    <p className="font-body-md text-body-md text-on-surface-variant">
                      أنشئ حسابك واستمتع بأقوى العروض وشحن فوري لبطاقاتك.
                    </p>
                  </div>

                  {formError && (
                    <div
                      role="alert"
                      className="w-full mb-space-md p-3 rounded-xl bg-error-container/40 text-error font-label-md text-label-md flex items-center gap-2 text-right"
                    >
                      <span className="material-symbols-outlined text-[18px] shrink-0">
                        error
                      </span>
                      <span>{formError}</span>
                    </div>
                  )}

                  {/* Registration Form */}
                  <form
                    className="space-y-space-md"
                    noValidate
                    onSubmit={handleRegisterSubmit}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="text-right">
                        <label
                          className="block font-label-md text-label-md text-on-surface mb-1.5"
                          htmlFor="first-name"
                        >
                          الاسم الأول
                        </label>
                        <input
                          id="first-name"
                          type="text"
                          value={data.firstName}
                          onChange={(e) =>
                            updateData({ firstName: e.target.value })
                          }
                          placeholder="أدخل الاسم الأول"
                          required
                          className="w-full bg-surface-container-highest text-on-surface rounded-xl px-4 py-3 font-body-md text-body-md placeholder:text-outline focus:outline-none focus:bg-surface-bright transition-colors text-right"
                        />
                      </div>
                      <div className="text-right">
                        <label
                          className="block font-label-md text-label-md text-on-surface mb-1.5"
                          htmlFor="last-name"
                        >
                          اسم العائلة
                        </label>
                        <input
                          id="last-name"
                          type="text"
                          value={data.lastName}
                          onChange={(e) =>
                            updateData({ lastName: e.target.value })
                          }
                          placeholder="أدخل اسم العائلة"
                          required
                          className="w-full bg-surface-container-highest text-on-surface rounded-xl px-4 py-3 font-body-md text-body-md placeholder:text-outline focus:outline-none focus:bg-surface-bright transition-colors text-right"
                        />
                      </div>
                    </div>

                    <div className="text-right">
                      <label
                        className="block font-label-md text-label-md text-on-surface mb-1.5"
                        htmlFor="register-email"
                      >
                        البريد الإلكتروني
                      </label>
                      <div className="relative">
                        <input
                          id="register-email"
                          type="email"
                          dir="ltr"
                          value={data.email}
                          onChange={(e) => updateData({ email: e.target.value })}
                          placeholder="example@domain.com"
                          required
                          className="w-full bg-surface-container-highest text-on-surface rounded-xl px-4 py-3 pr-11 font-body-md text-body-md placeholder:text-outline focus:outline-none focus:bg-surface-bright transition-colors text-left"
                        />
                        <span className="material-symbols-outlined absolute right-3.5 top-1/2 -translate-y-1/2 text-outline text-[20px] pointer-events-none">
                          mail
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="flex justify-between items-center mb-1.5">
                        <label
                          className="font-label-md text-label-md text-on-surface"
                          htmlFor="register-username"
                        >
                          اسم المستخدم
                        </label>
                        <span className="font-label-sm text-label-sm text-outline">
                          حروف وأرقام فقط
                        </span>
                      </div>
                      <div className="relative">
                        <input
                          id="register-username"
                          type="text"
                          dir="ltr"
                          value={data.username}
                          onChange={(e) =>
                            updateData({ username: e.target.value })
                          }
                          placeholder="rawaqan_vip"
                          required
                          className="w-full bg-surface-container-highest text-on-surface rounded-xl px-4 py-3 pr-11 font-body-md text-body-md placeholder:text-outline focus:outline-none focus:bg-surface-bright transition-colors text-left"
                        />
                        <span className="material-symbols-outlined absolute right-3.5 top-1/2 -translate-y-1/2 text-outline text-[20px] pointer-events-none">
                          alternate_email
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <label
                        className="block font-label-md text-label-md text-on-surface mb-1.5"
                        htmlFor="register-password"
                      >
                        كلمة المرور
                      </label>
                      <div className="relative">
                        <input
                          id="register-password"
                          type={showRegisterPassword ? "text" : "password"}
                          value={data.password}
                          onChange={(e) =>
                            updateData({ password: e.target.value })
                          }
                          placeholder="••••••••••••"
                          required
                          className="w-full bg-surface-container-highest text-on-surface rounded-xl px-11 py-3 font-body-md text-body-md placeholder:text-outline focus:outline-none focus:bg-surface-bright transition-colors"
                        />
                        <span className="material-symbols-outlined absolute right-3.5 top-1/2 -translate-y-1/2 text-outline text-[20px] pointer-events-none">
                          lock
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setShowRegisterPassword((prev) => !prev)
                          }
                          aria-label="عرض أو إخفاء كلمة المرور"
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface transition-colors p-1 flex items-center justify-center cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[20px]">
                            {showRegisterPassword
                              ? "visibility_off"
                              : "visibility"}
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* Password Validation Checklist Box */}
                    <div className="bg-surface-container-high/60 p-3.5 rounded-xl flex flex-col gap-2">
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
                            } ${
                              rule.met
                                ? "text-tertiary-container"
                                : "text-outline"
                            }`}
                          >
                            <span
                              className="material-symbols-outlined text-[16px]"
                              style={{
                                fontVariationSettings: rule.met
                                  ? "'FILL' 1"
                                  : "'FILL' 0",
                              }}
                            >
                              {rule.met
                                ? "check_circle"
                                : "radio_button_unchecked"}
                            </span>
                            <span className="font-label-sm text-label-sm">
                              {rule.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none text-right">
                      <input
                        id="terms-agree"
                        type="checkbox"
                        checked={data.agreedToTerms}
                        onChange={(e) =>
                          updateData({ agreedToTerms: e.target.checked })
                        }
                        required
                        className="mt-1 w-4 h-4 rounded accent-primary-container cursor-pointer"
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

                    <button
                      type="submit"
                      className="w-full bg-primary-container hover:bg-primary-fixed-dim text-on-primary-container font-label-lg text-label-lg py-3.5 rounded-xl transition-all duration-200 flex items-center justify-center gap-2 shadow-lg shadow-primary-container/20 active:scale-[0.98] cursor-pointer"
                    >
                      <span>إنشاء الحساب والمتابعة</span>
                      <span className="material-symbols-outlined text-[20px]">
                        arrow_back
                      </span>
                    </button>
                  </form>
                </>
              )}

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
              {/* Official Google Identity Services Button */}
              <div className="space-y-2">
                {googleSubmitting && (
                  <div className="w-full py-2.5 rounded-xl bg-surface-container-high text-on-surface text-center text-xs font-semibold">
                    جاري تسجيل الدخول عبر Google...
                  </div>
                )}
                <div
                  className={`relative w-full overflow-hidden rounded-xl ${
                    googleSubmitting ? "pointer-events-none opacity-60" : ""
                  }`}
                >
                  <button
                    type="button"
                    disabled={googleSubmitting}
                    onClick={
                      !GOOGLE_CLIENT_ID || !googleReady
                        ? handleGoogleFallbackClick
                        : undefined
                    }
                    className="w-full bg-surface-container-highest/90 hover:bg-surface-bright border border-outline-variant/25 text-on-surface font-label-lg text-label-lg py-3 px-4 rounded-xl transition-all duration-200 flex items-center justify-center gap-3 active:scale-[0.98] shadow-[0_6px_18px_rgba(0,0,0,0.28)] cursor-pointer disabled:opacity-60"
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
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.7 0 3.26 2.7 1.29 6.61l3.98 3.1c.95-2.85 3.6-4.96 6.73-4.96z"
                        fill="#EA4335"
                      />
                    </svg>
                    <span>
                      {googleSubmitting
                        ? "جاري تسجيل الدخول عبر Google..."
                        : mode === "register"
                          ? "إنشاء حساب عبر Google"
                          : "المتابعة باستخدام Google"}
                    </span>
                  </button>
                  {GOOGLE_CLIENT_ID ? (
                    <div
                      ref={googleBtnRef}
                      aria-hidden="true"
                      className={`absolute inset-0 z-10 flex items-center justify-center overflow-hidden opacity-[0.01] ${
                        googleReady ? "" : "pointer-events-none"
                      }`}
                    />
                  ) : null}
                </div>
              </div>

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
