"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useRegistration } from "@/components/auth/RegistrationContext";
import {
  resendCustomerOtpApi,
  verifyCustomerOtpApi,
} from "@/lib/api/customer-auth";
import { STORE_CONFIG } from "@/lib/config";

export default function EmailConfirmationPage() {
  const router = useRouter();
  const { data, updateData, resetData } = useRegistration();
  const displayEmail = data.email.trim();
  const [submitting, setSubmitting] = useState(false);

  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [editedEmail, setEditedEmail] = useState(displayEmail);
  const [otpDigits, setOtpDigits] = useState<string[]>([
    "",
    "",
    "",
    "",
    "",
    "",
  ]);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(58);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [frontendActivationNotice, setFrontendActivationNotice] = useState<
    string | null
  >(null);

  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Focus first OTP box on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      otpInputRefs.current[0]?.focus();
    }, 250);
    return () => clearTimeout(timer);
  }, []);

  // Countdown timer for resend OTP
  useEffect(() => {
    if (remainingSeconds <= 0) return;
    const interval = setInterval(() => {
      setRemainingSeconds((prev) => Math.max(prev - 1, 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [remainingSeconds]);

  const showToast = (msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const handleDigitChange = (index: number, rawVal: string) => {
    const digit = rawVal.replace(/[^0-9]/g, "").slice(0, 1);
    const nextDigits = [...otpDigits];
    nextDigits[index] = digit;
    setOtpDigits(nextDigits);
    setOtpError(null);
    setFrontendActivationNotice(null);

    if (digit && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const applyPastedCode = (rawCode: string) => {
    const sanitized = rawCode.replace(/\D/g, "").slice(0, 6);
    if (!sanitized) return;
    const nextDigits = ["", "", "", "", "", ""];
    sanitized.split("").forEach((ch, idx) => {
      if (idx < 6) nextDigits[idx] = ch;
    });
    setOtpDigits(nextDigits);
    setOtpError(null);
    setFrontendActivationNotice(null);
    const targetIdx = Math.min(sanitized.length, 5);
    otpInputRefs.current[targetIdx]?.focus();
  };

  const handlePasteShortcut = async () => {
    try {
      const clipText = await navigator.clipboard.readText();
      applyPastedCode(clipText);
    } catch {
      otpInputRefs.current[0]?.focus();
    }
  };

  const handleOpenEditEmail = () => {
    setEditedEmail(displayEmail);
    setIsEditingEmail(true);
  };

  const handleSaveEmail = async () => {
    const trimmed = editedEmail.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setOtpError("يرجى إدخال بريد إلكتروني صحيح.");
      return;
    }
    if (!displayEmail) {
      updateData({ email: trimmed });
      setIsEditingEmail(false);
      return;
    }
    setSubmitting(true);
    setOtpError(null);
    try {
      const res = await resendCustomerOtpApi({
        email: displayEmail,
        newEmail: trimmed,
      });
      updateData({ email: res.email });
      setIsEditingEmail(false);
      setRemainingSeconds(res.resendCooldownSeconds);
      showToast("تم تحديث البريد الإلكتروني وإرسال رمز تحقق جديد");
    } catch (err) {
      setOtpError(
        err instanceof Error ? err.message : "تعذر تحديث البريد الإلكتروني."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendCode = async () => {
    if (!displayEmail || submitting) return;
    setSubmitting(true);
    setOtpError(null);
    setFrontendActivationNotice(null);
    try {
      const res = await resendCustomerOtpApi({ email: displayEmail });
      setRemainingSeconds(res.resendCooldownSeconds);
      setOtpDigits(["", "", "", "", "", ""]);
      showToast("تم إرسال رمز تحقق جديد إلى بريدك الإلكتروني");
      otpInputRefs.current[0]?.focus();
    } catch (err) {
      setOtpError(
        err instanceof Error ? err.message : "تعذر إعادة إرسال الرمز."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySubmit = async () => {
    if (submitting) return;
    setOtpError(null);
    setFrontendActivationNotice(null);

    if (!displayEmail) {
      setOtpError("لا يوجد بريد إلكتروني مسجل في هذه الجلسة، يرجى التسجيل أولاً.");
      return;
    }

    const code = otpDigits.join("");
    if (code.length < 6) {
      setOtpError("يرجى إدخال رمز التحقق المكون من 6 أرقام بالكامل.");
      const emptyIdx = otpDigits.findIndex((d) => !d);
      if (emptyIdx !== -1) {
        otpInputRefs.current[emptyIdx]?.focus();
      }
      return;
    }

    setSubmitting(true);
    try {
      await verifyCustomerOtpApi({ email: displayEmail, code });
      resetData();
      showToast("تم تفعيل حسابك بنجاح! جاري تحويلك...");
      router.push("/home_user");
    } catch (err) {
      setOtpError(
        err instanceof Error ? err.message : "رمز التحقق غير صحيح."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const formattedCountdown = `(00:${
    remainingSeconds < 10 ? `0${remainingSeconds}` : remainingSeconds
  })`;

  return (
    <div className="bg-background font-body-md text-on-surface min-h-screen relative overflow-x-hidden selection:bg-primary-container selection:text-on-primary-container">
      {/* Ambient Background Glows */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -top-32 right-1/4 h-96 w-96 rounded-full bg-secondary-container/20 blur-[120px]" />
        <div className="absolute top-1/3 left-1/4 h-80 w-80 rounded-full bg-primary-container/10 blur-[100px]" />
        <div className="absolute -bottom-24 right-1/3 h-96 w-96 rounded-full bg-tertiary-container/10 blur-[140px]" />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col justify-between px-margin lg:px-margin-desktop py-space-lg">
        {/* Top Brand Header */}
        <header className="w-full flex flex-col items-center justify-center pt-space-md">
          <Link href="/" className="flex flex-col items-center gap-space-xs group">
            <div className="relative flex h-20 w-20 items-center justify-center group-hover:scale-105 transition-transform">
              <Image
                src="/images/logo.png"
                alt={STORE_CONFIG.brandNameAr}
                width={80}
                height={80}
                priority
                className="w-full h-full object-contain drop-shadow-[0_0_24px_rgba(255,196,0,0.35)]"
              />
            </div>
            <span className="font-headline-md text-headline-md text-primary tracking-wide">
              {STORE_CONFIG.brandNameAr}
            </span>
            <span className="font-label-sm text-label-sm text-secondary-fixed-dim tracking-widest uppercase">
              {STORE_CONFIG.brandNameEn}
            </span>
          </Link>
        </header>

        {/* Main Content */}
        <main className="w-full flex-1 flex items-center justify-center py-space-xl">
          <div className="flex flex-col w-full">
            <div className="w-full max-w-xl mx-auto relative px-4 sm:px-6">
              {/* Ambient Behind-Card Glow */}
              <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-80 h-80 bg-primary-container/15 rounded-full blur-[90px] pointer-events-none" />
              <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 w-96 h-64 bg-secondary-container/20 rounded-full blur-[110px] pointer-events-none" />

              {/* Main Verification Surface Card */}
              <div className="relative w-full rounded-xl bg-surface-container/90 backdrop-blur-2xl p-6 sm:p-10 shadow-[0_20px_60px_-15px_rgba(12,10,40,0.85)] overflow-hidden">
                {/* Top Aesthetic Accent Line */}
                <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-primary-container to-transparent opacity-80" />

                {/* Step Indicator Badge */}
                <div className="flex justify-center mb-6">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-container-high/80 text-primary-fixed shadow-sm">
                    <span
                      className="material-symbols-outlined text-[16px] text-tertiary-container"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      verified_user
                    </span>
                    <span className="font-label-md text-label-md tracking-wider">
                      خطوة التحقق النهائية • الخطوة 4 من 4
                    </span>
                  </div>
                </div>

                {/* Header Section */}
                <div className="text-center space-y-2 mb-8">
                  <h1 className="font-headline-lg text-headline-lg text-on-surface font-extrabold tracking-tight">
                    تفعيل الحساب
                  </h1>
                  <p className="font-body-md text-body-md text-on-surface-variant max-w-md mx-auto">
                    لقد أرسلنا لك كود التفعيل الرقمي المكوّن من 6 أرقام إلى
                    بريدك المعتمد:
                  </p>
                </div>

                {/* Dynamic Email Bar & Inline Edit Module */}
                <div className="mb-8">
                  {!isEditingEmail ? (
                    <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-surface-container-lowest/80 text-on-surface">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-primary text-[18px]">
                            mark_email_read
                          </span>
                        </div>
                        <span
                          className="font-body-lg text-body-lg text-primary font-semibold truncate tracking-wide"
                          dir="ltr"
                        >
                          {displayEmail}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={handleOpenEditEmail}
                          className="group flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-variant transition-all text-on-surface hover:text-primary cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px] group-hover:rotate-12 transition-transform text-secondary-fixed-dim">
                            edit
                          </span>
                          <span className="font-label-md text-label-md font-medium">
                            تغيير
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 mt-2 p-3 rounded-lg bg-surface-container-lowest">
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <input
                            type="email"
                            dir="ltr"
                            value={editedEmail}
                            onChange={(e) => setEditedEmail(e.target.value)}
                            placeholder="name@example.com"
                            className="w-full bg-surface-container-high px-3.5 py-2 rounded-lg font-body-md text-body-md text-on-surface focus:outline-none focus:bg-surface-bright transition-all"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleSaveEmail}
                          className="px-3.5 py-2 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md font-bold hover:opacity-90 transition-opacity cursor-pointer"
                        >
                          حفظ
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditingEmail(false)}
                          className="px-3 py-2 rounded-lg bg-surface-container text-on-surface-variant font-label-md text-label-md hover:text-on-surface transition-colors cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                      <div className="flex items-center justify-between pt-1 px-1">
                        <Link
                          href="/register"
                          className="font-label-sm text-label-sm text-primary hover:underline"
                        >
                          العودة لصفحة التسجيل لتعديل كافة البيانات
                        </Link>
                      </div>
                    </div>
                  )}

                  {/* Notification Subtext */}
                  <div className="flex items-start gap-1.5 mt-2.5 px-1 text-on-surface-variant/80">
                    <span className="material-symbols-outlined text-[15px] shrink-0 mt-0.5 text-secondary">
                      info
                    </span>
                    <p className="font-label-sm text-label-sm leading-relaxed">
                      يرجى التحقق من صندوق الوارد أو مجلد الرسائل غير المرغوب
                      فيها (Spam).
                    </p>
                  </div>
                </div>

                {/* Verification Code 6-Digit Section */}
                <div className="mb-8">
                  <div className="flex items-center justify-between mb-3 px-1">
                    <label className="font-label-lg text-label-lg text-on-surface font-semibold flex items-center gap-2">
                      <span>رمز التحقق (6 أرقام)</span>
                    </label>
                    <button
                      type="button"
                      onClick={handlePasteShortcut}
                      className="font-label-sm text-label-sm text-on-surface-variant cursor-pointer hover:text-primary transition-colors flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-[13px]">
                        content_paste
                      </span>
                      <span>لصق الكود</span>
                    </button>
                  </div>

                  {/* Inputs Container (LTR strictly for digital sequence) */}
                  <div
                    className="flex items-center justify-between gap-2 sm:gap-3"
                    dir="ltr"
                    onPaste={(e) => {
                      e.preventDefault();
                      const pasted = e.clipboardData.getData("text");
                      applyPastedCode(pasted);
                    }}
                  >
                    {[0, 1, 2].map((idx) => (
                      <input
                        key={idx}
                        ref={(el) => {
                          otpInputRefs.current[idx] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        autoComplete={idx === 0 ? "one-time-code" : "off"}
                        value={otpDigits[idx]}
                        onChange={(e) => handleDigitChange(idx, e.target.value)}
                        onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                        onFocus={(e) => e.currentTarget.select()}
                        aria-label={`الرقم ${idx + 1} من رمز التحقق`}
                        className="w-11 sm:w-14 h-14 sm:h-16 text-center text-2xl sm:text-3xl font-extrabold text-primary-fixed bg-surface-container-lowest rounded-xl caret-primary-container shadow-inner focus:outline-none focus:bg-surface-container-high transition-all"
                      />
                    ))}

                    <span className="w-2 h-1 bg-surface-variant rounded-full opacity-60" />

                    {[3, 4, 5].map((idx) => (
                      <input
                        key={idx}
                        ref={(el) => {
                          otpInputRefs.current[idx] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        autoComplete="off"
                        value={otpDigits[idx]}
                        onChange={(e) => handleDigitChange(idx, e.target.value)}
                        onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                        onFocus={(e) => e.currentTarget.select()}
                        aria-label={`الرقم ${idx + 1} من رمز التحقق`}
                        className="w-11 sm:w-14 h-14 sm:h-16 text-center text-2xl sm:text-3xl font-extrabold text-primary-fixed bg-surface-container-lowest rounded-xl caret-primary-container shadow-inner focus:outline-none focus:bg-surface-container-high transition-all"
                      />
                    ))}
                  </div>

                  {otpError && (
                    <p
                      role="alert"
                      className="flex font-label-md text-label-md text-error text-center mt-3 items-center justify-center gap-1"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        error
                      </span>
                      <span>{otpError}</span>
                    </p>
                  )}

                  {frontendActivationNotice && (
                    <div
                      role="status"
                      className="mt-4 p-3 rounded-xl bg-surface-container-high text-primary font-label-md text-label-md flex items-center justify-center gap-2 text-center"
                    >
                      <span className="material-symbols-outlined text-[18px] text-tertiary-container shrink-0">
                        info
                      </span>
                      <span>{frontendActivationNotice}</span>
                    </div>
                  )}
                </div>

                {/* Action Button */}
                <div className="mb-6">
                  <button
                    type="button"
                    onClick={handleVerifySubmit}
                    className="w-full relative overflow-hidden group flex items-center justify-center gap-2.5 py-4 px-6 rounded-xl bg-primary-container text-on-primary font-title-md text-title-md font-bold shadow-[0_4px_24px_rgba(255,196,0,0.3)] hover:shadow-[0_6px_30px_rgba(255,196,0,0.45)] active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <span>تفعيل الحساب</span>
                      <span className="material-symbols-outlined text-[20px] font-bold group-hover:-translate-x-1 transition-transform">
                        arrow_left_alt
                      </span>
                    </span>
                  </button>
                </div>

                {/* Resend & Countdown Status Area */}
                <div className="flex flex-col sm:flex-row items-center justify-center gap-2 text-center text-on-surface-variant font-label-md text-label-md mb-8">
                  <span>لم يصلك الرمز؟</span>
                  {remainingSeconds > 0 ? (
                    <div className="flex items-center gap-1.5 text-secondary-fixed-dim">
                      <span className="material-symbols-outlined text-[15px] animate-pulse">
                        hourglass_bottom
                      </span>
                      <span>إعادة إرسال رمز التفعيل بعد</span>
                      <span className="font-bold text-primary" dir="ltr">
                        {formattedCountdown}
                      </span>
                      <button
                        type="button"
                        onClick={handleResendCode}
                        className="text-primary hover:underline mr-1 font-bold cursor-pointer"
                      >
                        (إعادة إرسال الآن)
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResendCode}
                      className="flex items-center gap-1.5 text-primary hover:text-primary-fixed underline underline-offset-4 font-bold transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        sync
                      </span>
                      <span>إعادة إرسال الرمز الآن</span>
                    </button>
                  )}
                </div>

                {/* Trust Assurance & Security Note */}
                <div className="pt-5 border-t border-surface-variant/40 flex items-center justify-center gap-2.5 text-on-surface-variant text-center">
                  <span
                    className="material-symbols-outlined text-[18px] text-tertiary-container"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    lock
                  </span>
                  <span className="font-label-sm text-label-sm">
                    تشفير كامل للبيانات وتفعيل فوري للحساب والوصول إلى لوحة
                    التحكم
                  </span>
                </div>
              </div>

              {/* Floating Toast Feedback */}
              {toastMessage && (
                <div
                  role="status"
                  className="fixed top-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-5 py-3 rounded-full bg-surface-container-high text-on-surface shadow-2xl transition-all duration-300"
                >
                  <span className="material-symbols-outlined text-tertiary-container text-[20px]">
                    check_circle
                  </span>
                  <span className="font-label-md text-label-md font-semibold">
                    {toastMessage}
                  </span>
                </div>
              )}
            </div>
          </div>
        </main>

        {/* Bottom Footer */}
        <footer className="w-full flex flex-col sm:flex-row items-center justify-between gap-space-md pt-space-lg text-on-surface-variant font-label-md text-label-md">
          <div className="flex items-center gap-space-lg">
            <a
              className="text-on-surface-variant hover:text-primary transition-colors"
              href="#help-center"
              onClick={(e) => e.preventDefault()}
            >
              المساعدة
            </a>
            <span className="text-surface-variant">•</span>
            <a
              className="text-on-surface-variant hover:text-primary transition-colors"
              href="#security-info"
              onClick={(e) => e.preventDefault()}
            >
              الأمان
            </a>
            <span className="text-surface-variant">•</span>
            <a
              className="text-on-surface-variant hover:text-primary transition-colors"
              href="#privacy-policy"
              onClick={(e) => e.preventDefault()}
            >
              سياسة الخصوصية
            </a>
          </div>
          <div className="text-on-surface-variant/80 font-body-md text-body-md">
            © {STORE_CONFIG.copyrightYear} {STORE_CONFIG.brandNameAr} ({STORE_CONFIG.brandNameEn}). جميع الحقوق محفوظة.
          </div>
        </footer>
      </div>

      {/* Floating Support Button matching _1/code.html */}
      <div className="fixed bottom-6 left-6 z-50">
        <a
          href={STORE_CONFIG.whatsappSupportUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex items-center gap-space-sm rounded-full bg-surface-container px-space-md py-space-sm text-on-surface shadow-[0_4px_20px_rgba(0,201,120,0.35)] transition-all hover:bg-surface-container-high focus:outline-none"
        >
          <span className="relative flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-tertiary-fixed opacity-75" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-tertiary-container" />
          </span>
          <span className="material-symbols-outlined text-tertiary-container text-[20px]">
            forum
          </span>
          <span className="font-label-md text-label-md text-on-surface group-hover:text-tertiary transition-colors">
            تواصل معنا
          </span>
        </a>
      </div>
    </div>
  );
}
