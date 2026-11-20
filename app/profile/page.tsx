"use client";

import Link from "next/link";
import type { ChangeEvent, FormEvent } from "react";
import { useEffect, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { DEMO_USER, USER_ROUTES } from "@/data/user-data";
import {
  getCustomerById,
  hydrateCustomersFromStorage,
  updateCustomerApiSettings,
  type CustomerRecord,
} from "@/lib/data/customers";

export default function ProfilePage() {
  const [firstName, setFirstName] = useState(DEMO_USER.firstName);
  const [lastName, setLastName] = useState(DEMO_USER.lastName);
  const [email, setEmail] = useState(DEMO_USER.email);
  const [username, setUsername] = useState(DEMO_USER.username);
  const [phoneNumber, setPhoneNumber] = useState("+20 109 845 1230");
  const [avatarFileName, setAvatarFileName] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Sync with customer API settings (CUS-101) when activated by Admin
  const [customerRecord, setCustomerRecord] = useState<
    CustomerRecord | undefined
  >(() => getCustomerById("CUS-101"));
  const [allowedIps, setAllowedIps] = useState<string>(
    () => getCustomerById("CUS-101")?.apiSettings?.allowedIps || ""
  );
  const [webhookUrl, setWebhookUrl] = useState<string>(
    () => getCustomerById("CUS-101")?.apiSettings?.webhookUrl || ""
  );
  const [allowAllIps, setAllowAllIps] = useState<boolean>(() =>
    Boolean(getCustomerById("CUS-101")?.apiSettings?.allowAllIps ?? true)
  );
  const [copiedApiToken, setCopiedApiToken] = useState(false);

  useEffect(() => {
    const syncCustomer = () => {
      hydrateCustomersFromStorage();
      const found = getCustomerById("CUS-101");
      setCustomerRecord(found ? { ...found } : undefined);
      if (found?.apiSettings) {
        setAllowedIps(found.apiSettings.allowedIps || "");
        setWebhookUrl(found.apiSettings.webhookUrl || "");
        setAllowAllIps(Boolean(found.apiSettings.allowAllIps));
      }
    };
    syncCustomer();
    window.addEventListener("rokn-customers-updated", syncCustomer);
    window.addEventListener("storage", syncCustomer);
    return () => {
      window.removeEventListener("rokn-customers-updated", syncCustomer);
      window.removeEventListener("storage", syncCustomer);
    };
  }, []);

  const handleAvatarChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAvatarFileName(file.name);
      setSavedNotice(`تم اختيار الصورة الشخصية الجديدة (${file.name})`);
    }
  };

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    // TODO(BACKEND): Call `profileService.updateUserProfile({ firstName, lastName, email, username, phoneNumber })`
    setSavedNotice("تم حفظ تغييرات الملف الشخصي بنجاح ✨");
    setTimeout(() => setSavedNotice(null), 3500);
  };

  return (
    <UserPageLayout maxWidthClass="max-w-[960px]">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline-lg text-2xl md:text-3xl font-extrabold text-on-surface">
            حسابي وإعدادات الملف الشخصي
          </h1>
          <p className="text-xs md:text-sm text-on-surface-variant mt-1">
            تحكم في بياناتك الشخصية، معلومات التواصل، وإعدادات الأمان الخاصة
            بحسابك في ركن روقان.
          </p>
        </div>

        <Link
          href={USER_ROUTES.identityVerification}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-bright border border-secondary-container/40 text-xs font-headline-md font-bold text-primary-container transition-all self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-[18px]">
            verified_user
          </span>
          <span>حالة الهوية: {DEMO_USER.identityVerificationLabel}</span>
        </Link>
      </div>

      {savedNotice && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-tertiary-container/15 border border-tertiary/40 text-tertiary text-xs md:text-sm font-bold flex items-center gap-2.5 shadow-lg"
        >
          <span className="material-symbols-outlined text-[20px]">
            check_circle
          </span>
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Main Profile Edit Card */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-surface-container border border-secondary-container/40 rounded-3xl p-6 md:p-8 space-y-7 shadow-2xl"
      >
        {/* Circular Avatar with Camera Upload Button */}
        <div className="flex flex-col items-center text-center space-y-3 pb-6 border-b border-secondary-container/30">
          <div className="relative">
            <div className="w-28 h-28 rounded-full bg-surface-container-lowest p-1 border-2 border-primary-container shadow-[0_0_25px_rgba(255,196,0,0.25)] flex items-center justify-center">
              <div className="w-full h-full rounded-full bg-surface-container-high flex items-center justify-center text-primary-container">
                <span className="material-symbols-outlined text-[56px]">
                  person
                </span>
              </div>
            </div>

            {/* Camera Upload Trigger */}
            <label
              htmlFor="avatarUploadInput"
              title="تغيير الصورة الشخصية"
              className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-primary-container hover:brightness-110 text-surface-container-lowest border-2 border-surface flex items-center justify-center shadow-lg cursor-pointer transition-transform active:scale-95"
            >
              <span className="material-symbols-outlined text-[18px]">
                photo_camera
              </span>
              <input
                id="avatarUploadInput"
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </label>
          </div>

          <div>
            <h2 className="font-headline-md text-lg font-extrabold text-on-surface">
              {firstName} {lastName}
            </h2>
            <p className="text-xs text-on-surface-variant" dir="ltr">
              @{username} • {DEMO_USER.walletBalance}
            </p>
            {avatarFileName && (
              <span className="inline-block mt-1 text-[11px] text-tertiary">
                الصورة المحددة: {avatarFileName}
              </span>
            )}
          </div>
        </div>

        {/* Form Fields */}
        <div className="space-y-5">
          {/* First Name & Last Name Side-by-Side */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profileFirstName"
                className="block text-xs font-bold text-on-surface-variant mb-1.5"
              >
                الاسم الأول
              </label>
              <div className="relative">
                <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute right-3.5 top-1/2 -translate-y-1/2">
                  badge
                </span>
                <input
                  id="profileFirstName"
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full bg-surface border border-secondary-container/40 focus:border-primary-container rounded-xl py-3 pr-10 pl-4 text-xs md:text-sm text-on-surface focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profileLastName"
                className="block text-xs font-bold text-on-surface-variant mb-1.5"
              >
                الاسم الأخير
              </label>
              <div className="relative">
                <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute right-3.5 top-1/2 -translate-y-1/2">
                  badge
                </span>
                <input
                  id="profileLastName"
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full bg-surface border border-secondary-container/40 focus:border-primary-container rounded-xl py-3 pr-10 pl-4 text-xs md:text-sm text-on-surface focus:outline-none transition-colors"
                />
              </div>
            </div>
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="profileEmail"
              className="block text-xs font-bold text-on-surface-variant mb-1.5"
            >
              البريد الإلكتروني
            </label>
            <div className="relative">
              <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute right-3.5 top-1/2 -translate-y-1/2">
                mail
              </span>
              <input
                id="profileEmail"
                type="email"
                dir="ltr"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-surface border border-secondary-container/40 focus:border-primary-container rounded-xl py-3 pr-10 pl-4 text-xs md:text-sm text-on-surface text-left focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Username */}
          <div>
            <label
              htmlFor="profileUsername"
              className="block text-xs font-bold text-on-surface-variant mb-1.5"
            >
              اسم المستخدم
            </label>
            <div className="relative">
              <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute right-3.5 top-1/2 -translate-y-1/2">
                alternate_email
              </span>
              <input
                id="profileUsername"
                type="text"
                dir="ltr"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-surface border border-secondary-container/40 focus:border-primary-container rounded-xl py-3 pr-10 pl-4 text-xs md:text-sm text-on-surface text-left focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Phone Number */}
          <div>
            <label
              htmlFor="profilePhone"
              className="block text-xs font-bold text-on-surface-variant mb-1.5"
            >
              رقم الهاتف
            </label>
            <div className="relative">
              <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute right-3.5 top-1/2 -translate-y-1/2">
                call
              </span>
              <input
                id="profilePhone"
                type="tel"
                dir="ltr"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="w-full bg-surface border border-secondary-container/40 focus:border-primary-container rounded-xl py-3 pr-10 pl-4 text-xs md:text-sm text-on-surface text-left focus:outline-none transition-colors"
              />
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className="pt-3 border-t border-secondary-container/30 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="text-xs text-on-surface-variant flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px] text-tertiary">
              verified
            </span>
            <span>يتم مزامنة بيانات حسابك تلقائياً مع سجلات المحفظة</span>
          </span>

          <button
            type="submit"
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-primary-container to-primary hover:brightness-110 text-surface-container-lowest font-headline-md text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(255,196,0,0.3)] active:scale-95 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">save</span>
            <span>حفظ التغييرات</span>
          </button>
        </div>
      </form>

      {/* Customer API Section — Shown automatically when API is activated for this customer */}
      {customerRecord?.apiSettings?.apiEnabled &&
        customerRecord?.apiSettings?.apiToken && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateCustomerApiSettings(customerRecord.id, {
                allowedIps: allowedIps.trim(),
                webhookUrl: webhookUrl.trim(),
                allowAllIps,
              });
              setSavedNotice("تم حفظ إعدادات الـ API وعناوين الـ IP و Webhook بنجاح");
              setTimeout(() => setSavedNotice(null), 3500);
            }}
            className="rounded-3xl bg-[#070617] border border-white/[0.08] p-6 sm:p-9 shadow-[0_25px_70px_rgba(0,0,0,0.65)] space-y-6"
          >
            <div className="space-y-4 text-right">
              <h2 className="font-headline-lg text-2xl sm:text-3xl font-black text-white tracking-wide">
                API
              </h2>

              <h3 className="font-headline-md text-lg sm:text-xl font-bold text-white">
                معلومات حسابك
              </h3>

              <div className="space-y-2 pt-1">
                <p className="font-mono text-xs sm:text-sm font-black tracking-wider text-[#b4b2c5] uppercase">
                  API TOKEN
                </p>

                <div>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(
                        customerRecord.apiSettings.apiToken
                      );
                      setCopiedApiToken(true);
                      setSavedNotice("تم نسخ API TOKEN الخاص بحسابك بنجاح");
                      setTimeout(() => {
                        setCopiedApiToken(false);
                        setSavedNotice(null);
                      }, 3000);
                    }}
                    className="inline-flex items-center gap-2.5 rounded-full border border-[#00d66c] bg-[#00d66c]/[0.08] hover:bg-[#00d66c]/[0.16] px-4 sm:px-5 py-1.5 text-[#00d66c] font-mono text-xs sm:text-sm font-semibold transition-all cursor-pointer max-w-full overflow-x-auto"
                    dir="ltr"
                  >
                    <span className="material-symbols-outlined text-[18px] shrink-0">
                      {copiedApiToken ? "check" : "content_copy"}
                    </span>
                    <span className="truncate">
                      {customerRecord.apiSettings.apiToken}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <hr className="border-white/10" />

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
                value={allowedIps}
                onChange={(e) => setAllowedIps(e.target.value)}
                placeholder="IPS"
                className="w-full min-h-[175px] rounded-3xl bg-[#16152b] border border-white/[0.05] p-5 text-sm text-white font-mono placeholder:text-[#d5d4e2]/80 placeholder:text-right focus:outline-none focus:border-[#00d66c]/50 transition-colors"
              />
            </div>

            <div>
              <textarea
                id="profileWebhookUrl"
                rows={3}
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="webhook url"
                className="w-full min-h-[105px] rounded-3xl bg-[#16152b] border border-white/[0.05] p-5 text-sm text-white font-mono placeholder:text-[#d5d4e2]/80 placeholder:text-right focus:outline-none focus:border-[#00d66c]/50 transition-colors"
              />
            </div>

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
                  خاصية يمكن استخدمها للاختبار وعند الانتهاء من البرمجة من طرف
                  مبرمجكم يفضل ايقافها لامان حسابكم
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="rounded-full bg-[#00d66c] hover:brightness-110 text-white font-headline-sm text-sm font-black px-8 py-2.5 shadow-[0_6px_22px_rgba(0,214,108,0.35)] transition-all cursor-pointer"
              >
                حفظ
              </button>
            </div>
          </form>
        )}
    </UserPageLayout>
  );
}
