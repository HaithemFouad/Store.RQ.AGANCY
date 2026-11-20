"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRegistration } from "@/components/auth/RegistrationContext";
import {
  getVerificationEmailSubject,
  renderVerificationEmailHtml,
} from "@/lib/email/verification-email";

export default function EmailTemplatePreviewPage() {
  const { data } = useRegistration();

  const defaultName =
    [data.firstName, data.lastName].filter(Boolean).join(" ").trim() ||
    "عميلنا العزيز";
  const defaultEmail = data.email.trim() || "rawaqan.vip@gmail.com";

  const [recipientName, setRecipientName] = useState(defaultName);
  const [recipientEmail, setRecipientEmail] = useState(defaultEmail);
  const [otpCode, setOtpCode] = useState("482915");
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [copied, setCopied] = useState(false);

  const emailSubject = useMemo(
    () => getVerificationEmailSubject(otpCode),
    [otpCode]
  );

  const emailHtml = useMemo(
    () =>
      renderVerificationEmailHtml({
        recipientName,
        recipientEmail,
        otpCode,
        logoUrl: "/images/logo.png",
      }),
    [recipientName, recipientEmail, otpCode]
  );

  const handleCopyHtml = async () => {
    try {
      await navigator.clipboard.writeText(emailHtml);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-on-surface px-4 sm:px-8 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-container rounded-2xl p-5 border border-surface-variant/60">
          <div>
            <h1 className="font-headline-md text-headline-md text-primary font-bold">
              معاينة رسالة تفعيل البريد الإلكتروني
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant mt-1">
              هذه هي الرسالة التي ستظهر للمستخدم في صندوق الوارد الخاص به متضمنة شعار المتجر وكود التحقق.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyHtml}
              className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary font-label-md text-label-md font-bold hover:opacity-90 transition-opacity cursor-pointer"
            >
              {copied ? "✓ تم نسخ كود HTML" : "نسخ كود HTML"}
            </button>
            <Link
              href="/email-confirmation"
              className="px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface hover:text-primary font-label-md text-label-md transition-colors"
            >
              صفحة إدخال الكود
            </Link>
          </div>
        </div>

        {/* Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-surface-container rounded-2xl p-4 border border-surface-variant/50">
          <label className="flex flex-col gap-1.5">
            <span className="font-label-sm text-label-sm text-on-surface-variant">
              اسم المستخدم
            </span>
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              className="bg-surface-container-high rounded-lg px-3 py-2 text-on-surface font-body-md text-body-md focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label-sm text-label-sm text-on-surface-variant">
              البريد المستلم
            </span>
            <input
              type="email"
              dir="ltr"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              className="bg-surface-container-high rounded-lg px-3 py-2 text-on-surface font-body-md text-body-md focus:outline-none text-left"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label-sm text-label-sm text-on-surface-variant">
              رمز التحقق (6 أرقام)
            </span>
            <input
              type="text"
              dir="ltr"
              maxLength={6}
              value={otpCode}
              onChange={(e) =>
                setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              className="bg-surface-container-high rounded-lg px-3 py-2 text-primary font-bold font-body-md text-body-md focus:outline-none text-left tracking-widest"
            />
          </label>
          <div className="flex flex-col gap-1.5">
            <span className="font-label-sm text-label-sm text-on-surface-variant">
              حجم العرض
            </span>
            <div className="flex items-center gap-2 bg-surface-container-high p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setViewport("desktop")}
                className={`flex-1 py-1.5 rounded-md font-label-sm text-label-sm cursor-pointer transition-colors ${
                  viewport === "desktop"
                    ? "bg-primary-container text-on-primary font-bold"
                    : "text-on-surface-variant"
                }`}
              >
                سطح المكتب
              </button>
              <button
                type="button"
                onClick={() => setViewport("mobile")}
                className={`flex-1 py-1.5 rounded-md font-label-sm text-label-sm cursor-pointer transition-colors ${
                  viewport === "mobile"
                    ? "bg-primary-container text-on-primary font-bold"
                    : "text-on-surface-variant"
                }`}
              >
                الجوال
              </button>
            </div>
          </div>
        </div>

        {/* Simulated Email Client Header */}
        <div className="bg-surface-container rounded-2xl border border-surface-variant/60 overflow-hidden shadow-2xl">
          <div className="px-5 py-3.5 bg-surface-container-high/80 border-b border-surface-variant/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-right">
            <div className="space-y-0.5">
              <div className="font-label-md text-label-md text-on-surface">
                <span className="text-on-surface-variant">العنوان: </span>
                <span className="font-bold">{emailSubject}</span>
              </div>
              <div className="font-label-sm text-label-sm text-on-surface-variant">
                <span>إلى: </span>
                <span dir="ltr" className="text-primary">
                  {recipientEmail}
                </span>
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-6 bg-[#0c0a28] flex justify-center">
            <iframe
              title="معاينة رسالة البريد الإلكتروني"
              srcDoc={emailHtml}
              className={`border-0 rounded-xl transition-all duration-300 bg-[#110f2d] ${
                viewport === "mobile"
                  ? "w-[390px] h-[780px]"
                  : "w-full max-w-[680px] h-[760px]"
              }`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
