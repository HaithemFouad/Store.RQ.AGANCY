"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ChangeEvent, FormEvent } from "react";
import { useEffect, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { SafeImage } from "@/components/store/SafeImage";
import { DEMO_USER, USER_ROUTES } from "@/data/user-data";
import {
  getCustomerMeApi,
  removeCustomerAvatarApi,
  resolveCustomerAssetUrl,
  updateCustomerProfileApi,
  uploadCustomerAvatarApi,
  type CustomerProfile,
} from "@/lib/api/customer-auth";
import type { DemoUser } from "@/types/store";

function formatWalletBalance(balance: number, currency: string): string {
  const formatted = Number(balance || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const unit = currency === "EGP" ? "ج.م" : currency || "USD";
  return `${formatted} ${unit}`;
}

function mapCustomerToUser(customer: CustomerProfile): DemoUser {
  return {
    id: customer.id,
    customerCode: customer.customerCode,
    name:
      customer.displayName ||
      `${customer.firstName} ${customer.lastName}`.trim() ||
      customer.username,
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email,
    username: customer.username,
    walletBalance: formatWalletBalance(
      customer.walletBalance ?? 0,
      customer.currency
    ),
    accountStatusLabel: "نشط",
    accountStatus: "Active",
    identityVerification: customer.kycVerified ? "Verified" : "Not verified",
    identityVerificationLabel: customer.kycVerified ? "موثّق" : "غير موثّق",
    apiEnabled: customer.apiEnabled,
    avatarUrl: resolveCustomerAssetUrl(customer.avatarUrl),
  };
}

export default function ProfilePage() {
  const router = useRouter();
  const [authChecking, setAuthChecking] = useState(true);
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const applyCustomerState = (next: CustomerProfile) => {
    setCustomer(next);
    setFirstName(next.firstName || "");
    setLastName(next.lastName || "");
    setEmail(next.email || "");
    setUsername(next.username || "");
    setPhoneNumber(next.phone || "");
    setAvatarUrl(resolveCustomerAssetUrl(next.avatarUrl));
  };

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const me = await getCustomerMeApi();
        if (!active) return;
        if (!me) {
          router.replace("/login");
          return;
        }
        applyCustomerState(me.customer);
        setAuthChecking(false);
      } catch {
        if (active) router.replace("/login");
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [router]);

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorNotice(null);
    setSavedNotice(null);

    if (!file.type.startsWith("image/")) {
      setErrorNotice("يرجى اختيار ملف صورة صالح (JPG, PNG, WEBP, GIF).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorNotice("حجم الصورة يجب أن لا يتجاوز 5 ميجابايت.");
      return;
    }

    setAvatarUploading(true);
    try {
      const res = await uploadCustomerAvatarApi(file);
      applyCustomerState(res.customer);
      setSavedNotice("تم رفع وتحديث الصورة الشخصية بنجاح ✨");
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : "تعذر رفع الصورة الشخصية."
      );
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setErrorNotice(null);
    setSavedNotice(null);
    setAvatarUploading(true);
    try {
      const res = await removeCustomerAvatarApi();
      applyCustomerState(res.customer);
      setSavedNotice("تمت إزالة الصورة الشخصية.");
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : "تعذر إزالة الصورة الشخصية."
      );
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setErrorNotice(null);
    setSavedNotice(null);
    setSaving(true);
    try {
      const res = await updateCustomerProfileApi({
        firstName,
        lastName,
        email,
        username,
        phone: phoneNumber,
      });
      applyCustomerState(res.customer);
      setSavedNotice("تم حفظ تغييرات الملف الشخصي بنجاح ✨");
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : "تعذر حفظ تغييرات الملف الشخصي."
      );
    } finally {
      setSaving(false);
    }
  };

  const sidebarUser = customer ? mapCustomerToUser(customer) : DEMO_USER;

  if (authChecking) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center text-on-surface-variant text-sm font-bold">
        جاري تحميل بيانات الملف الشخصي...
      </div>
    );
  }

  return (
    <UserPageLayout maxWidthClass="max-w-[960px]" user={sidebarUser}>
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
          <span>حالة الهوية: {sidebarUser.identityVerificationLabel}</span>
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

      {errorNotice && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-error/15 border border-error/40 text-error text-xs md:text-sm font-bold flex items-center gap-2.5 shadow-lg"
        >
          <span className="material-symbols-outlined text-[20px]">error</span>
          <span>{errorNotice}</span>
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
              <div className="w-full h-full rounded-full bg-surface-container-high flex items-center justify-center text-primary-container overflow-hidden relative">
                <SafeImage
                  src={avatarUrl}
                  alt={`${firstName} ${lastName}`.trim() || username || "المستخدم"}
                  width={112}
                  height={112}
                  fallbackIcon="person"
                  iconClassName="material-symbols-outlined text-[56px]"
                  className="w-full h-full object-cover"
                />
                {avatarUploading && (
                  <div className="absolute inset-0 bg-surface-container-lowest/75 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[28px] animate-spin text-primary-container">
                      progress_activity
                    </span>
                  </div>
                )}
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
                accept="image/jpeg,image/png,image/webp,image/gif"
                disabled={avatarUploading}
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
              @{username} • {sidebarUser.walletBalance}
            </p>
            {avatarUrl && (
              <button
                type="button"
                disabled={avatarUploading}
                onClick={handleRemoveAvatar}
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-error hover:underline cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[14px]">
                  delete
                </span>
                <span>إزالة الصورة الشخصية</span>
              </button>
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
            disabled={saving}
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-primary-container to-primary hover:brightness-110 text-surface-container-lowest font-headline-md text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(255,196,0,0.3)] active:scale-95 transition-all cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[20px]">save</span>
            <span>{saving ? "جاري الحفظ..." : "حفظ التغييرات"}</span>
          </button>
        </div>
      </form>
    </UserPageLayout>
  );
}
