"use client";

import Link from "next/link";
import type { ChangeEvent, FormEvent } from "react";
import { useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { DEMO_USER, USER_ROUTES } from "@/data/user-data";

export default function ProfilePage() {
  const [firstName, setFirstName] = useState(DEMO_USER.firstName);
  const [lastName, setLastName] = useState(DEMO_USER.lastName);
  const [email, setEmail] = useState(DEMO_USER.email);
  const [username, setUsername] = useState(DEMO_USER.username);
  const [phoneNumber, setPhoneNumber] = useState("+20 109 845 1230");
  const [avatarFileName, setAvatarFileName] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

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
    </UserPageLayout>
  );
}
