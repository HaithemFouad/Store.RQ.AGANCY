"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  AuthAmbientBackdrop,
  AuthFloatingSupportButton,
} from "@/components/auth/AuthShared";
import { useRegistration } from "@/components/auth/RegistrationContext";
import {
  completeCustomerProfileApi,
  getCustomerMeApi,
  startCustomerRegistrationApi,
  type CustomerProfile,
} from "@/lib/api/customer-auth";
import { STORE_CONFIG } from "@/lib/config";

interface CountryOption {
  name: string;
  shortLabel?: string;
  flag: string;
  dialCode: string;
}

const COUNTRY_OPTIONS: CountryOption[] = [
  { name: "مصر", flag: "🇪🇬", dialCode: "+20" },
  { name: "المملكة العربية السعودية", flag: "🇸🇦", dialCode: "+966" },
  {
    name: "الإمارات العربية المتحدة",
    shortLabel: "الإمارات",
    flag: "🇦🇪",
    dialCode: "+971",
  },
  { name: "الكويت", flag: "🇰🇼", dialCode: "+965" },
  { name: "الولايات المتحدة", flag: "🇺🇸", dialCode: "+1" },
];

const CURRENCY_OPTIONS = [
  { value: "EGP", label: "EGP - جنيه مصري (ج.م)", disabled: false },
  { value: "USD", label: "USD - دولار أمريكي ($) — قريباً", disabled: true },
  { value: "SAR", label: "SAR - ريال سعودي (ر.س) — قريباً", disabled: true },
  { value: "AED", label: "AED - درهم إماراتي (د.إ) — قريباً", disabled: true },
];

export default function CompleteInformationPage() {
  const router = useRouter();
  const { data, updateData } = useRegistration();
  const [isCountryOpen, setIsCountryOpen] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [authenticatedCustomer, setAuthenticatedCustomer] =
    useState<CustomerProfile | null>(null);
  const dropdownContainerRef = useRef<HTMLDivElement | null>(null);
  const updateDataRef = useRef(updateData);

  useEffect(() => {
    updateDataRef.current = updateData;
  }, [updateData]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await getCustomerMeApi();
        if (!active || !res?.customer) return;
        setAuthenticatedCustomer(res.customer);
        const country = res.customer.countryName?.trim();
        if (country) {
          const matched = COUNTRY_OPTIONS.find((c) => c.name === country);
          if (matched) {
            updateDataRef.current({
              countryName: matched.name,
              countryFlag: matched.flag,
              countryDialCode: matched.dialCode,
            });
          }
        }
        if (res.customer.currency === "EGP") {
          updateDataRef.current({ currency: "EGP" });
        }
      } catch {
        // Unauthenticated visitor continuing normal email registration
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownContainerRef.current &&
        !dropdownContainerRef.current.contains(event.target as Node)
      ) {
        setIsCountryOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectCountry = (country: CountryOption) => {
    updateData({
      countryName: country.name,
      countryFlag: country.flag,
      countryDialCode: country.dialCode,
    });
    setIsCountryOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    setPhoneError(null);

    const sanitizedPhone = data.phoneNumber.replace(/\s+/g, "");
    if (!sanitizedPhone || !/^[0-9]{7,15}$/.test(sanitizedPhone)) {
      setPhoneError("يرجى إدخال رقم هاتف صحيح (من 7 إلى 15 رقماً).");
      return;
    }

    if (authenticatedCustomer) {
      setSubmitting(true);
      try {
        await completeCustomerProfileApi({
          countryName: data.countryName,
          phone: `${data.countryDialCode}${sanitizedPhone}`,
          currency: data.currency,
          ...(data.referralCode.trim()
            ? { referralCode: data.referralCode.trim() }
            : {}),
        });
        router.push("/home_user");
        router.refresh();
      } catch (err) {
        setPhoneError(
          err instanceof Error
            ? err.message
            : "تعذر حفظ البيانات، يرجى المحاولة مرة أخرى."
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (
      !data.firstName.trim() ||
      !data.lastName.trim() ||
      !data.email.trim() ||
      !data.username.trim() ||
      !data.password
    ) {
      setPhoneError("بيانات التسجيل الأساسية غير مكتملة، يرجى العودة للخطوة السابقة.");
      return;
    }

    setSubmitting(true);
    try {
      await startCustomerRegistrationApi({
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        email: data.email.trim(),
        username: data.username.trim(),
        password: data.password,
        countryName: data.countryName,
        phone: `${data.countryDialCode}${sanitizedPhone}`,
        currency: data.currency,
        ...(data.referralCode.trim()
          ? { referralCode: data.referralCode.trim() }
          : {}),
      });
      router.push("/email-confirmation");
    } catch (err) {
      setPhoneError(
        err instanceof Error
          ? err.message
          : "تعذر إرسال رمز التحقق، يرجى المحاولة مرة أخرى."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isPhoneValidLength = data.phoneNumber.trim().length >= 7;

  return (
    <div className="bg-surface font-body-lg text-body-lg text-on-surface antialiased min-h-screen relative overflow-x-hidden selection:bg-primary selection:text-on-primary">
      <AuthAmbientBackdrop />
      <AuthFloatingSupportButton />

      <main className="relative z-10 w-full min-h-screen flex flex-col justify-center items-center px-margin md:px-margin-desktop py-space-xl">
        <div className="flex flex-col w-full items-center justify-center py-6 px-4">
          {/* Main Card Container */}
          <div className="relative w-full max-w-[540px] bg-surface-container rounded-3xl p-6 sm:p-9 shadow-[0_20px_50px_rgba(12,10,40,0.85)] overflow-hidden">
            {/* Ambient Internal Edge Lighting Glow */}
            <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-64 h-64 bg-primary-container/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -right-20 w-52 h-52 bg-secondary-container/20 rounded-full blur-2xl pointer-events-none" />

            {/* Header Section */}
            <div className="relative flex flex-col items-center text-center">
              {/* Store Logo without background */}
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

              {/* Store Branding */}
              <h2 className="font-headline-md text-headline-md text-primary-fixed tracking-tight">
                {STORE_CONFIG.brandNameAr}
              </h2>
              <span className="font-label-sm text-label-sm text-primary-container tracking-widest uppercase mt-0.5">
                {STORE_CONFIG.brandNameEn}
              </span>
              <p className="font-label-md text-label-md text-on-surface-variant mt-0.5">
                خدمات رقمية، تجربة أسهل
              </p>

              {/* Main Step Heading */}
              <h1 className="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg text-on-surface mt-5">
                أكمل معلومات حسابك
              </h1>
              <p className="font-body-md text-body-md text-on-surface-variant mt-1.5 max-w-sm">
                نحتاج هذه المعلومات لإتمام إعداد حسابك بأمان ومتابعة طلباتك
                الرقمية فورياً.
              </p>
            </div>

            {/* Informative Step Banner */}
            <div className="relative mt-6 mb-6 p-4 rounded-xl bg-surface-container-high flex items-start gap-3 text-right">
              <div className="flex-shrink-0 w-7 h-7 rounded-lg bg-surface-container-highest flex items-center justify-center text-tertiary">
                <span
                  className="material-symbols-outlined text-base"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  verified
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-title-md text-title-md text-tertiary">
                  الخطوة الأخيرة
                </span>
                <span className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
                  أكمل بيانات الاتصال لتفعيل حسابك والبدء في الشحن والتسوق
                  الفوري.
                </span>
              </div>
            </div>

            {/* Form Section */}
            <form className="space-y-4" noValidate onSubmit={handleSubmit}>
              {/* Field 1: Country Dropdown */}
              <div className="relative" ref={dropdownContainerRef}>
                <label
                  className="block font-label-lg text-label-lg text-on-surface mb-1.5 text-right"
                  htmlFor="countrySelectTrigger"
                >
                  الدولة <span className="text-primary-container">*</span>
                </label>
                {/* Custom Styled Trigger */}
                <button
                  id="countrySelectTrigger"
                  type="button"
                  onClick={() => setIsCountryOpen((prev) => !prev)}
                  aria-expanded={isCountryOpen}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface transition-colors focus:outline-none focus:bg-surface-container-highest cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xl">{data.countryFlag}</span>
                    <span className="font-body-lg text-body-lg text-on-surface">
                      {data.countryName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className="font-label-md text-label-md text-on-surface-variant"
                      dir="ltr"
                    >
                      {data.countryDialCode}
                    </span>
                    <span
                      className={`material-symbols-outlined text-on-surface-variant transition-transform duration-200 ${
                        isCountryOpen ? "rotate-180" : "rotate-0"
                      }`}
                    >
                      expand_more
                    </span>
                  </div>
                </button>

                {/* Dropdown Menu */}
                {isCountryOpen && (
                  <div className="absolute top-full mt-2 w-full bg-surface-container-highest rounded-xl shadow-2xl z-40 max-h-56 overflow-y-auto p-1">
                    {COUNTRY_OPTIONS.map((country) => (
                      <button
                        key={country.dialCode}
                        type="button"
                        onClick={() => handleSelectCountry(country)}
                        className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-surface-container cursor-pointer transition-colors text-right"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-lg">{country.flag}</span>
                          <span className="font-body-md text-body-md text-on-surface">
                            {country.shortLabel ?? country.name}
                          </span>
                        </div>
                        <span
                          className="font-label-md text-label-md text-on-surface-variant"
                          dir="ltr"
                        >
                          {country.dialCode}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Field 2: Phone Number Composite Input */}
              <div>
                <label
                  className="block font-label-lg text-label-lg text-on-surface mb-1.5 text-right"
                  htmlFor="phoneNumber"
                >
                  رقم الهاتف <span className="text-primary-container">*</span>
                </label>
                <div className="flex items-center bg-surface-container-high rounded-xl overflow-hidden focus-within:bg-surface-container-highest transition-colors">
                  <div
                    className="flex items-center gap-1.5 px-3 py-3 bg-surface-container-highest text-on-surface font-label-md text-label-md select-none shrink-0"
                    dir="ltr"
                  >
                    <span>{data.countryFlag}</span>
                    <span>{data.countryDialCode}</span>
                  </div>
                  <input
                    id="phoneNumber"
                    type="tel"
                    dir="rtl"
                    value={data.phoneNumber}
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/[^0-9\s]/g, "");
                      updateData({ phoneNumber: digitsOnly });
                      if (phoneError) setPhoneError(null);
                    }}
                    placeholder="أدخل رقم الهاتف (مثال: 01012345678)"
                    required
                    className="w-full bg-transparent px-3.5 py-3 text-on-surface font-body-lg text-body-lg placeholder:text-outline focus:outline-none text-right"
                  />
                </div>
                {phoneError && (
                  <span className="block text-error font-label-sm text-label-sm mt-1 text-right">
                    {phoneError}
                  </span>
                )}
              </div>

              {/* Field 3: Preferred Currency Dropdown */}
              <div>
                <label
                  className="block font-label-lg text-label-lg text-on-surface mb-1.5 text-right"
                  htmlFor="currencySelect"
                >
                  العملة المفضلة{" "}
                  <span className="text-primary-container">*</span>
                </label>
                <div className="relative">
                  <select
                    id="currencySelect"
                    value="EGP"
                    onChange={(e) => updateData({ currency: e.target.value })}
                    className="w-full appearance-none bg-surface-container-high hover:bg-surface-container-highest text-on-surface px-4 py-3 rounded-xl font-body-lg text-body-lg focus:outline-none focus:bg-surface-container-highest transition-colors cursor-pointer text-right"
                  >
                    {CURRENCY_OPTIONS.map((curr) => (
                      <option
                        key={curr.value}
                        value={curr.value}
                        disabled={curr.disabled}
                        className="bg-surface-container-highest text-on-surface disabled:text-outline"
                      >
                        {curr.label}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center px-4 text-on-surface-variant">
                    <span className="material-symbols-outlined">
                      expand_more
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-on-surface-variant mt-1.5 text-right">
                  عملة المحفظة الأساسية حالياً هي الجنيه المصري (EGP). يمكنك اختيار عملة عرض إضافية لاحقاً من قائمة حسابك.
                </p>
              </div>

              {/* Field 4: Agent Referral Code (Optional) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    className="font-label-lg text-label-lg text-on-surface"
                    htmlFor="agentCode"
                  >
                    رمز الوكيل
                  </label>
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    (اختياري)
                  </span>
                </div>
                <div className="relative flex items-center">
                  <input
                    id="agentCode"
                    type="text"
                    dir="rtl"
                    value={data.referralCode}
                    onChange={(e) =>
                      updateData({ referralCode: e.target.value })
                    }
                    placeholder="أدخل رمز الوكيل إن وجد"
                    className="w-full bg-surface-container-high hover:bg-surface-container-highest focus:bg-surface-container-highest text-on-surface px-4 py-3 pl-11 rounded-xl font-body-lg text-body-lg placeholder:text-outline focus:outline-none transition-colors text-right"
                  />
                  <div className="absolute left-3 flex items-center pointer-events-none text-on-surface-variant">
                    <span className="material-symbols-outlined text-xl">
                      loyalty
                    </span>
                  </div>
                </div>
              </div>

              {/* Primary Action Button */}
              <div className="pt-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full flex items-center justify-center gap-2 bg-tertiary-container hover:brightness-110 active:scale-[0.99] text-on-tertiary-container font-label-lg text-label-lg py-3.5 px-6 rounded-xl transition-all cursor-pointer disabled:opacity-60 ${
                    isPhoneValidLength
                      ? "shadow-[0_4px_25px_rgba(68,232,147,0.45)]"
                      : "shadow-[0_4px_25px_rgba(68,232,147,0.3)]"
                  }`}
                >
                  <span>
                    {submitting
                      ? "جاري إرسال رمز التحقق..."
                      : "إتمام وإنشاء الحساب"}
                  </span>
                  <span
                    className="material-symbols-outlined text-lg"
                    style={{ transform: "rotate(180deg)" }}
                  >
                    arrow_forward
                  </span>
                </button>
              </div>
            </form>

            {/* Step Back Link */}
            <div className="mt-5 text-center">
              <Link
                href="/register"
                className="inline-flex items-center gap-1.5 font-label-md text-label-md text-on-surface-variant hover:text-primary transition-colors"
              >
                <span className="material-symbols-outlined text-base">
                  arrow_forward
                </span>
                <span>العودة للخطوة السابقة</span>
              </Link>
            </div>

            {/* Trust Markers */}
            <div className="mt-8 pt-5 border-t border-surface-container-highest/60 flex flex-col items-center gap-2 text-center">
              <div className="flex items-center gap-4 font-label-sm text-label-sm text-on-surface-variant">
                <a
                  className="hover:text-primary transition-colors"
                  href="#help"
                  onClick={(e) => e.preventDefault()}
                >
                  المساعدة
                </a>
                <span>•</span>
                <a
                  className="hover:text-primary transition-colors"
                  href="#security"
                  onClick={(e) => e.preventDefault()}
                >
                  الأمان
                </a>
                <span>•</span>
                <a
                  className="hover:text-primary transition-colors"
                  href="#privacy"
                  onClick={(e) => e.preventDefault()}
                >
                  سياسة الخصوصية
                </a>
              </div>
              <p className="font-label-sm text-label-sm text-outline">
                جميع الحقوق محفوظة لدى {STORE_CONFIG.brandNameAr} ({STORE_CONFIG.brandNameEn}) © {STORE_CONFIG.copyrightYear}
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
