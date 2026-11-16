"use client";

import Link from "next/link";
import type { ChangeEvent } from "react";
import { useMemo, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { USER_ROUTES } from "@/data/user-data";

type PaymentCategory = "all" | "local" | "intl" | "crypto" | "cards";
type CurrencyCode = "USD" | "EGP";

interface PaymentGateway {
  id: string;
  category: Exclude<PaymentCategory, "all">;
  name: string;
  subtitle: string;
  description: string;
  badgeText: string;
  badgeTone: "emerald" | "gold" | "purple";
  icon: string;
  minLimitLabel: string;
  speedOrFeeTag: string;
  speedOrFeeTone: "emerald" | "gold" | "purple";
  network: string;
  recipient: string;
  accLabel: string;
  accNumber: string;
  minAmount: number;
  currency: CurrencyCode;
  rateToEGP: number;
}

/**
 * Payment Gateways Catalog (Matching Stitch reference `(4)/code.html` / `_3/code.html`).
 * TODO(BACKEND): Replace `PAYMENT_GATEWAYS` with `depositsService.getActivePaymentGateways()`.
 */
const PAYMENT_GATEWAYS: PaymentGateway[] = [
  {
    id: "attijari",
    category: "local",
    name: "التجاري بنك",
    subtitle: "Attijariwafa Bank",
    description: "حوالة بنكية مباشرة",
    badgeText: "متاح فوري",
    badgeTone: "emerald",
    icon: "account_balance",
    minLimitLabel: "الحد الأدنى: 200 ج.م",
    speedOrFeeTag: "بدون عمولة",
    speedOrFeeTone: "emerald",
    network: "تحويل بنكي محلي مباشر • 0% عمولة",
    recipient: "شركة ركن روقان للخدمات الرقمية ش.ذ.م.م",
    accLabel: "رقم الحساب / IBAN (التجاري وفابنك):",
    accNumber: "EG49 0019 0005 0000 0012 3456 7890",
    minAmount: 200,
    currency: "EGP",
    rateToEGP: 1,
  },
  {
    id: "cashplus",
    category: "local",
    name: "كاش بلاس",
    subtitle: "Cash Plus Morocco",
    description: "إيداع نقدي / وكيل",
    badgeText: "متاح",
    badgeTone: "purple",
    icon: "payments",
    minLimitLabel: "الحد الأدنى: 100 ج.م",
    speedOrFeeTag: "بدون عمولة",
    speedOrFeeTone: "emerald",
    network: "تحويل عبر فروع وتطبيق Cash Plus",
    recipient: "ROKN RAWAQAN AGENT - محمد العلوي",
    accLabel: "رقم الهاتف / كود الوكيل المعتمد:",
    accNumber: "+212 661-984512 (Code: RR-908)",
    minAmount: 100,
    currency: "EGP",
    rateToEGP: 1,
  },
  {
    id: "online-exchange",
    category: "intl",
    name: "شركة صرافة أونلاين",
    subtitle: "Online Exchange Co.",
    description: "تحويل فوري عالمي",
    badgeText: "نشط",
    badgeTone: "emerald",
    icon: "currency_exchange",
    minLimitLabel: "الحد الأدنى: 20 $",
    speedOrFeeTag: "فوري",
    speedOrFeeTone: "purple",
    network: "حوالات سريعة دولية • تسوية فورية",
    recipient: "ROKN RAWAQAN GLOBAL LTD",
    accLabel: "رقم حساب الصرافة الموحد:",
    accNumber: "EX-9940-2218-ROKN",
    minAmount: 20,
    currency: "USD",
    rateToEGP: 50.0,
  },
  {
    id: "turkey-exchange",
    category: "intl",
    name: "صرافة تركيا",
    subtitle: "Exchange Turkey (TRY/USD)",
    description: "ليرة تركية / دولار",
    badgeText: "نشط TR",
    badgeTone: "purple",
    icon: "travel_explore",
    minLimitLabel: "الحد الأدنى: 15 $",
    speedOrFeeTag: "تحويل بنكي",
    speedOrFeeTone: "emerald",
    network: "حوالة مكتب صرافة إسطنبول / زراعات بنك",
    recipient: "ROKN RAWAQAN TURKEY TICARET",
    accLabel: "TR IBAN (USD / TRY):",
    accNumber: "TR33 0001 0021 4598 7654 3210 04",
    minAmount: 15,
    currency: "USD",
    rateToEGP: 50.0,
  },
  {
    id: "sepa",
    category: "intl",
    name: "بنك ألماني (SEPA)",
    subtitle: "German SEPA IBAN",
    description: "تحويل بنكي أوروبي",
    badgeText: "نشط DE",
    badgeTone: "purple",
    icon: "account_balance",
    minLimitLabel: "الحد الأدنى: 25 € / $",
    speedOrFeeTag: "بدون عمولة",
    speedOrFeeTone: "emerald",
    network: "SEPA Instant Credit Transfer (أوروبا)",
    recipient: "ROKN RAWAQAN EUROPE GMBH",
    accLabel: "German IBAN (BIC: N26BDEBBXXX):",
    accNumber: "DE89 3704 0044 0532 0130 00",
    minAmount: 25,
    currency: "USD",
    rateToEGP: 50.0,
  },
  {
    id: "sham-usd",
    category: "local",
    name: "شام كاش دولار",
    subtitle: "Sham Cash USD",
    description: "استلام وتسليم بالدولار",
    badgeText: "متاح SY",
    badgeTone: "emerald",
    icon: "attach_money",
    minLimitLabel: "الحد الأدنى: 10 $",
    speedOrFeeTag: "تسليم سريع",
    speedOrFeeTone: "purple",
    network: "تحويل محفظة شام كاش مباشر (فئة الدولار)",
    recipient: "محفظة ركن روقان المعتمدة - شام كاش",
    accLabel: "معرف محفظة Sham Cash (USD):",
    accNumber: "SHAM-USD-8849201",
    minAmount: 10,
    currency: "USD",
    rateToEGP: 50.0,
  },
  {
    id: "sham-syp",
    category: "local",
    name: "شام كاش ليرة",
    subtitle: "Sham Cash Syrian Pound",
    description: "تحويل بالليرة السورية",
    badgeText: "متاح SY",
    badgeTone: "purple",
    icon: "credit_card",
    minLimitLabel: "الحد الأدنى: 50,000 ل.س",
    speedOrFeeTag: "متاح",
    speedOrFeeTone: "emerald",
    network: "تحويل محفظة شام كاش مباشر (الليرة السورية)",
    recipient: "محفظة ركن روقان المعتمدة - شام كاش",
    accLabel: "معرف محفظة Sham Cash (SYP):",
    accNumber: "SHAM-SYP-8849202",
    minAmount: 100,
    currency: "EGP",
    rateToEGP: 1,
  },
  {
    id: "african-bank",
    category: "intl",
    name: "البنك الأفريقي",
    subtitle: "African Regional Bank",
    description: "تحويل بنكي أفريقي",
    badgeText: "متاح",
    badgeTone: "purple",
    icon: "domain",
    minLimitLabel: "الحد الأدنى: 30 $",
    speedOrFeeTag: "معتمد",
    speedOrFeeTone: "emerald",
    network: "Pan-African Banking Network Transfer",
    recipient: "ROKN RAWAQAN AFRICA HOLDINGS",
    accLabel: "Account Number / SWIFT Code:",
    accNumber: "AF92-004918273645 (SWIFT: AFRIXXXX)",
    minAmount: 30,
    currency: "USD",
    rateToEGP: 50.0,
  },
  {
    id: "usdt",
    category: "crypto",
    name: "USDT / Tether",
    subtitle: "TRC20 & BEP20",
    description: "عملات رقمية سريعة وفورية",
    badgeText: "آلي 100%",
    badgeTone: "gold",
    icon: "currency_bitcoin",
    minLimitLabel: "الحد الأدنى: 10 USDT",
    speedOrFeeTag: "تأكيد آلي (2 دقيقة)",
    speedOrFeeTone: "emerald",
    network: "TRON Network (TRC20) • عمولة 0%",
    recipient: "محفظة ركن روقان الرسمية المعتمدة (Auto-Confirm)",
    accLabel: "عنوان محفظة الإيداع (USDT - TRC20):",
    accNumber: "TX9Q7zR5kL8mN2pW4vB6cY1xH3jF9sG2dK",
    minAmount: 10,
    currency: "USD",
    rateToEGP: 50.0,
  },
  {
    id: "epay",
    category: "cards",
    name: "E-Pay Wallet",
    subtitle: "Electronic Cards & Balance",
    description: "شحن عبر المحفظة الرقمية",
    badgeText: "فوري",
    badgeTone: "emerald",
    icon: "account_balance_wallet",
    minLimitLabel: "الحد الأدنى: 10 $",
    speedOrFeeTag: "بدون عمولة",
    speedOrFeeTone: "emerald",
    network: "بوابة الدفع الإلكتروني الفوري E-Pay Global",
    recipient: "merchant@roknrawaqan.com",
    accLabel: "معرف التاجر E-Pay Merchant ID:",
    accNumber: "EPAY-RR-774190",
    minAmount: 10,
    currency: "USD",
    rateToEGP: 50.0,
  },
  {
    id: "mass",
    category: "local",
    name: "MASS Transfer",
    subtitle: "خدمة ماس المالية المباشرة",
    description: "حوالات نقدية سريعة",
    badgeText: "متاح",
    badgeTone: "purple",
    icon: "swap_horiz",
    minLimitLabel: "الحد الأدنى: 150 ج.م",
    speedOrFeeTag: "نشط",
    speedOrFeeTone: "emerald",
    network: "شبكة تحويلات MASS السريعة المعتمدة",
    recipient: "فرع ركن روقان الرئيسي - قسم المبيعات",
    accLabel: "رقم اعتماد التحويل (MASS ID):",
    accNumber: "MASS-2025-88310",
    minAmount: 150,
    currency: "EGP",
    rateToEGP: 1,
  },
];

export default function ChargePage() {
  const [activeCategory, setActiveCategory] = useState<PaymentCategory>("all");
  const [selectedGatewayId, setSelectedGatewayId] = useState<string>("usdt");
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>("USD");
  const [depositAmount, setDepositAmount] = useState<string>("25");
  const [senderReference, setSenderReference] = useState<string>("");
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [submittedRequestId, setSubmittedRequestId] = useState<string | null>(
    null
  );

  const selectedGateway = useMemo(
    () =>
      PAYMENT_GATEWAYS.find((g) => g.id === selectedGatewayId) ??
      PAYMENT_GATEWAYS[8],
    [selectedGatewayId]
  );

  const filteredGateways = useMemo(() => {
    if (activeCategory === "all") return PAYMENT_GATEWAYS;
    return PAYMENT_GATEWAYS.filter((g) => g.category === activeCategory);
  }, [activeCategory]);

  const numericAmount = parseFloat(depositAmount) || 0;
  const creditedEGP = useMemo(() => {
    if (selectedCurrency === "USD") {
      return numericAmount * 50.0;
    }
    return numericAmount;
  }, [numericAmount, selectedCurrency]);

  const handleSelectGateway = (gateway: PaymentGateway) => {
    setSelectedGatewayId(gateway.id);
    setSelectedCurrency(gateway.currency);
    setDepositAmount(String(gateway.minAmount));
  };

  const handleCopyAccount = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(selectedGateway.accNumber);
        setCopiedAccount(true);
        setTimeout(() => setCopiedAccount(false), 2200);
      }
    } catch {
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 2200);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadedFileName(file.name);
    }
  };

  const handleSubmitDeposit = () => {
    // TODO(BACKEND): Call `depositsService.createDepositOrder(...)` with receipt file and amount
    const randomReq = `#REQ-${Math.floor(100000 + Math.random() * 900000)}`;
    setSubmittedRequestId(randomReq);
  };

  return (
    <UserPageLayout>
      {/* 1. Promotional Top Header Banner */}
      <section className="relative rounded-3xl overflow-hidden bg-surface-container border border-secondary-container/40 shadow-2xl">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-25 mix-blend-luminosity pointer-events-none"
          style={{ backgroundImage: "url('/images/hero-banner.jpg')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-l from-surface via-surface/90 to-secondary-container/40 pointer-events-none" />

        <div className="relative z-10 p-6 md:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-container/15 border border-primary-container/30 text-primary-container text-xs font-bold">
              <span className="material-symbols-outlined text-[16px]">
                account_balance_wallet
              </span>
              <span>بوابة الدفع والشحن المعتمدة</span>
            </div>
            <h1 className="font-headline-lg text-2xl md:text-4xl font-extrabold text-on-surface tracking-tight">
              إضافة رصيد إلى محفظتك
            </h1>
            <p className="text-on-surface-variant text-sm md:text-base leading-relaxed">
              اختر طريقة الدفع المناسبة لك وأضف رصيدك بسهولة وأمان فوري 100% مع
              ربط آلي وسريع للحسابات.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-start lg:justify-end">
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface/80 border border-secondary-container/40 backdrop-blur-md">
              <span className="material-symbols-outlined text-tertiary text-[19px]">
                bolt
              </span>
              <span className="text-xs font-bold text-on-surface">
                شحن فوري خلال دقائق
              </span>
            </div>
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface/80 border border-secondary-container/40 backdrop-blur-md">
              <span className="material-symbols-outlined text-primary-container text-[19px]">
                verified
              </span>
              <span className="text-xs font-bold text-on-surface">
                بدون عمولات مخفية (0%)
              </span>
            </div>
            <Link
              href={USER_ROUTES.chargeHistory}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-container text-on-primary-container font-headline-md text-xs font-bold shadow-[0_0_16px_rgba(255,196,0,0.3)] hover:brightness-110 transition-all"
            >
              <span className="material-symbols-outlined text-[18px]">
                receipt_long
              </span>
              <span>سجل الإيداعات</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Important Financial Notice Strip */}
      <div className="rounded-2xl bg-gradient-to-l from-secondary-container/40 via-surface-container to-surface-container border border-secondary-container/40 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-lg">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-primary-container/15 border border-primary-container/40 flex items-center justify-center shrink-0 text-primary-container">
            <span className="material-symbols-outlined text-[22px]">info</span>
          </div>
          <div>
            <h2 className="font-headline-md font-bold text-xs md:text-sm text-on-surface">
              إشعار مالي هام للمشتركين
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              الرجاء إرفاق كود الإيداع الخاص بحسابك (
              <strong className="text-primary-container" dir="ltr">
                ID: 94821035
              </strong>
              ) في ملاحظات التحويل البنكي أو العملات لتجنب التأخير.
            </p>
          </div>
        </div>
        <span className="text-[11px] font-bold text-tertiary bg-tertiary-container/15 border border-tertiary-container/30 px-3 py-1.5 rounded-lg shrink-0 flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[15px]">
            check_circle
          </span>
          <span>بوابات الدفع نشطة كلياً</span>
        </span>
      </div>

      {/* 3. Payment Method Selector Grid */}
      <section className="space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-6 rounded-full bg-primary-container inline-block" />
              <h2 className="font-headline-lg text-lg md:text-xl font-bold text-on-surface">
                اختر طريقة الدفع
              </h2>
            </div>
            <p className="text-xs text-on-surface-variant mt-1 mr-3.5">
              حدد وسيلة الدفع المناسبة لإضافة الرصيد إلى حسابك الشخصي وستظهر لك
              تفاصيل التحويل فوراً.
            </p>
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1.5 bg-surface-container p-1.5 rounded-xl border border-secondary-container/30 overflow-x-auto">
            {(
              [
                { id: "all", label: `الكل (${PAYMENT_GATEWAYS.length})` },
                { id: "local", label: "بنوك ومحافظ محلية" },
                { id: "intl", label: "تحويلات دولية" },
                { id: "crypto", label: "العملات الرقمية (Crypto)" },
                { id: "cards", label: "بطاقات إلكترونية" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  activeCategory === tab.id
                    ? "bg-primary-container text-surface-container-lowest shadow"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* 11 Payment Method Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredGateways.map((gateway) => {
            const isSelected = gateway.id === selectedGateway.id;
            const badgeClasses =
              gateway.badgeTone === "gold"
                ? "bg-primary-container text-surface-container-lowest font-extrabold shadow"
                : gateway.badgeTone === "emerald"
                  ? "bg-tertiary-container/15 text-tertiary border border-tertiary-container/30 font-bold"
                  : "bg-secondary-container/40 text-secondary border border-secondary-container/50 font-semibold";

            const footerTagClasses =
              gateway.speedOrFeeTone === "emerald"
                ? "text-tertiary bg-tertiary-container/10"
                : gateway.speedOrFeeTone === "gold"
                  ? "text-primary-container bg-primary-container/10"
                  : "text-secondary bg-secondary-container/30";

            return (
              <div
                key={gateway.id}
                role="button"
                tabIndex={0}
                onClick={() => handleSelectGateway(gateway)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleSelectGateway(gateway);
                  }
                }}
                className={`group rounded-2xl p-4 cursor-pointer flex flex-col justify-between relative overflow-hidden transition-all duration-200 ${
                  isSelected
                    ? "bg-surface-container-high border-2 border-primary-container shadow-[0_0_24px_rgba(255,196,0,0.22)] -translate-y-0.5"
                    : "bg-surface-container hover:bg-surface-container-high border border-secondary-container/30 hover:-translate-y-0.5"
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105 ${
                      isSelected
                        ? "bg-gradient-to-br from-primary-container to-amber-500 text-surface-container-lowest shadow-lg shadow-primary-container/20"
                        : "bg-gradient-to-br from-secondary-container/60 to-surface-container-lowest border border-primary-container/30 text-primary-container"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[26px]">
                      {gateway.icon}
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] flex items-center gap-1 ${badgeClasses}`}
                  >
                    {gateway.badgeTone === "gold" && (
                      <span className="material-symbols-outlined text-[12px]">
                        bolt
                      </span>
                    )}
                    <span>{gateway.badgeText}</span>
                  </span>
                </div>

                <div>
                  <h3 className="font-headline-md font-bold text-sm text-on-surface group-hover:text-primary-container transition-colors">
                    {gateway.name}
                  </h3>
                  <p
                    className={`text-[11px] mt-0.5 ${
                      isSelected
                        ? "text-primary-container font-semibold"
                        : "text-on-surface-variant"
                    }`}
                  >
                    {gateway.subtitle}
                  </p>
                  <p className="text-[11px] text-on-surface/80 mt-2">
                    {gateway.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-secondary-container/30 flex items-center justify-between text-[11px]">
                  <span className="text-on-surface-variant">
                    {gateway.minLimitLabel}
                  </span>
                  <span
                    className={`font-bold px-2 py-0.5 rounded ${footerTagClasses}`}
                  >
                    {gateway.speedOrFeeTag}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Interactive Selected Payment Gateway Details & Deposit Request Form */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-surface-container-low border border-secondary-container/35 rounded-3xl p-5 md:p-7 shadow-2xl">
        {/* Right Column: Selected Gateway Account Info */}
        <div className="lg:col-span-6 flex flex-col justify-between gap-5 bg-surface-container p-5 rounded-2xl border border-secondary-container/30">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-primary-container/15 border border-primary-container/40 flex items-center justify-center text-primary-container">
                  <span className="material-symbols-outlined text-[26px]">
                    {selectedGateway.icon}
                  </span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-headline-md text-base font-bold text-on-surface">
                      {selectedGateway.name}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary-container text-surface-container-lowest">
                      {selectedGateway.badgeText}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    {selectedGateway.network}
                  </p>
                </div>
              </div>
            </div>

            {/* Recipient Name */}
            <div className="p-3.5 rounded-xl bg-surface-container-lowest/80 border border-secondary-container/25 space-y-1">
              <span className="text-[11px] text-on-surface-variant block">
                اسم المستلم / الجهة المعتمدة:
              </span>
              <p className="font-headline-md text-xs md:text-sm font-bold text-on-surface">
                {selectedGateway.recipient}
              </p>
            </div>

            {/* Account Number / Wallet Address with Copy */}
            <div className="p-4 rounded-xl bg-surface-container-lowest border border-primary-container/35 space-y-2">
              <span className="text-[11px] text-primary-container font-bold block">
                {selectedGateway.accLabel}
              </span>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <code
                  dir="ltr"
                  className="text-xs md:text-sm font-bold text-on-surface bg-surface-container px-3 py-1.5 rounded-lg select-all break-all"
                >
                  {selectedGateway.accNumber}
                </code>
                <button
                  type="button"
                  onClick={handleCopyAccount}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                    copiedAccount
                      ? "bg-tertiary-container text-on-tertiary-container"
                      : "bg-primary-container hover:brightness-110 text-surface-container-lowest"
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {copiedAccount ? "check" : "content_copy"}
                  </span>
                  <span>{copiedAccount ? "تم النسخ!" : "نسخ الحساب"}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-tertiary-container/10 border border-tertiary-container/25 flex items-center gap-2.5 text-xs text-tertiary">
            <span className="material-symbols-outlined text-[18px] shrink-0">
              verified_user
            </span>
            <span>
              بعد التحويل إلى الحساب أعلاه، أدخل المبلغ وأرفق صورة الإيصال
              ليتم إضافة الرصيد فوراً إلى محفظتك.
            </span>
          </div>
        </div>

        {/* Left Column: Amount Calculator, Receipt Upload & Submit */}
        <div className="lg:col-span-6 flex flex-col justify-between gap-4 bg-surface-container p-5 rounded-2xl border border-secondary-container/30">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline-md text-sm md:text-base font-bold text-on-surface">
                بيانات طلب الإيداع ({selectedGateway.name})
              </h3>
              {/* Currency Switcher */}
              <div className="flex items-center gap-1 bg-surface-container-lowest p-1 rounded-xl border border-secondary-container/30">
                <button
                  type="button"
                  onClick={() => setSelectedCurrency("EGP")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    selectedCurrency === "EGP"
                      ? "bg-primary-container text-surface-container-lowest shadow"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  ج.م (EGP)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCurrency("USD")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    selectedCurrency === "USD"
                      ? "bg-primary-container text-surface-container-lowest shadow"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  دولار (USD)
                </button>
              </div>
            </div>

            {/* Amount & Reference Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="depositAmountInput"
                  className="block text-xs text-on-surface-variant mb-1.5 font-semibold"
                >
                  المبلغ المحول ({selectedCurrency}) — الحد الأدنى:{" "}
                  <span className="text-primary-container">
                    {selectedGateway.minAmount} {selectedGateway.currency}
                  </span>
                </label>
                <input
                  id="depositAmountInput"
                  type="number"
                  min={1}
                  step="any"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  className="w-full bg-surface-container-lowest border border-secondary-container/40 focus:border-primary-container rounded-xl px-3.5 py-2.5 text-sm font-bold text-on-surface focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="senderReferenceInput"
                  className="block text-xs text-on-surface-variant mb-1.5 font-semibold"
                >
                  رقم العملية المرجعي / اسم المحول
                </label>
                <input
                  id="senderReferenceInput"
                  type="text"
                  value={senderReference}
                  onChange={(e) => setSenderReference(e.target.value)}
                  placeholder="مثال: TXN-984218 أو رقم المحفظة"
                  className="w-full bg-surface-container-lowest border border-secondary-container/40 focus:border-primary-container rounded-xl px-3.5 py-2.5 text-xs text-on-surface placeholder-on-surface-variant/60 focus:outline-none"
                />
              </div>
            </div>

            {/* Receipt Upload Dropzone */}
            <div>
              <span className="block text-xs text-on-surface-variant mb-1.5 font-semibold">
                إرفاق صورة إيصال التحويل (اختياري للتأكيد السريع)
              </span>
              <label
                htmlFor="receiptUploadInput"
                className={`w-full rounded-2xl border-2 border-dashed p-4 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                  uploadedFileName
                    ? "border-tertiary bg-tertiary-container/10"
                    : "border-secondary-container/50 hover:border-primary-container/60 bg-surface-container-lowest/60"
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[28px] mb-1 ${
                    uploadedFileName
                      ? "text-tertiary"
                      : "text-primary-container"
                  }`}
                >
                  {uploadedFileName ? "task_alt" : "cloud_upload"}
                </span>
                <span className="text-xs font-bold text-on-surface">
                  {uploadedFileName
                    ? "تم إرفاق الإيصال بنجاح"
                    : "اضغط لرفع صورة الإيصال أو اسحب الملف هنا"}
                </span>
                <span className="text-[11px] text-on-surface-variant mt-0.5">
                  {uploadedFileName ?? "يدعم PNG, JPG, PDF بحد أقصى 5MB"}
                </span>
                <input
                  id="receiptUploadInput"
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            {/* Live Financial Summary */}
            <div className="p-3.5 rounded-xl bg-surface-container-lowest/90 border border-secondary-container/30 flex items-center justify-between text-xs">
              <div>
                <span className="text-on-surface-variant block">
                  المبلغ المرسل ({selectedGateway.name}):
                </span>
                <strong className="text-on-surface text-sm" dir="ltr">
                  {numericAmount.toFixed(2)} {selectedCurrency}
                </strong>
              </div>
              <div className="text-left">
                <span className="text-on-surface-variant block">
                  الرصيد الصافي المضاف للمحفظة:
                </span>
                <strong
                  className="text-tertiary text-base font-extrabold"
                  dir="ltr"
                >
                  {creditedEGP.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  EGP
                </strong>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSubmitDeposit}
            className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-primary-container to-primary hover:brightness-110 text-surface-container-lowest font-headline-md text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(255,196,0,0.3)] active:scale-98 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">
              check_circle
            </span>
            <span>تأكيد وإرسال طلب شحن الرصيد</span>
          </button>
        </div>
      </section>

      {/* 5. Quick FAQ / Help Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
        <div className="rounded-2xl bg-surface-container/70 border border-secondary-container/30 p-4 flex items-start gap-3.5">
          <span className="material-symbols-outlined text-primary-container text-[24px] shrink-0 mt-0.5">
            schedule
          </span>
          <div>
            <h3 className="font-headline-md font-bold text-xs text-on-surface">
              كم يستغرق شحن الرصيد؟
            </h3>
            <p className="text-[11px] text-on-surface-variant mt-1 leading-relaxed">
              العملات الرقمية (USDT) والمحافظ الإلكترونية تُضاف تلقائياً خلال
              دقيقة إلى 3 دقائق بعد التحقق من كود الإيداع.
            </p>
          </div>
        </div>
        <div className="rounded-2xl bg-surface-container/70 border border-secondary-container/30 p-4 flex items-start gap-3.5">
          <span className="material-symbols-outlined text-tertiary text-[24px] shrink-0 mt-0.5">
            security
          </span>
          <div>
            <h3 className="font-headline-md font-bold text-xs text-on-surface">
              هل الرصيد محمي ومضمون؟
            </h3>
            <p className="text-[11px] text-on-surface-variant mt-1 leading-relaxed">
              نعم، جميع معاملات المتجر مغطاة بنظام الأمان المؤسسي مع كود تعريفي
              خاص بكل مستخدم لحفظ الحقوق بالكامل.
            </p>
          </div>
        </div>
        <div className="rounded-2xl bg-surface-container/70 border border-secondary-container/30 p-4 flex items-start gap-3.5">
          <span className="material-symbols-outlined text-secondary text-[24px] shrink-0 mt-0.5">
            help_outline
          </span>
          <div>
            <h3 className="font-headline-md font-bold text-xs text-on-surface">
              واجهت مشكلة في التحويل؟
            </h3>
            <p className="text-[11px] text-on-surface-variant mt-1 leading-relaxed">
              فريق خدمة العملاء متواجد على مدار 24 ساعة عبر زر الدعم المباشر أو
              المحادثة الفورية لحل أي استفسار.
            </p>
          </div>
        </div>
      </section>

      {/* Deposit Request Confirmation Modal */}
      {submittedRequestId && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-surface-container border border-primary-container/40 rounded-3xl max-w-md w-full p-6 text-center space-y-4 shadow-2xl">
            <div className="w-16 h-16 rounded-full bg-tertiary-container/20 border border-tertiary text-tertiary flex items-center justify-center mx-auto shadow-[0_0_25px_rgba(0,201,120,0.3)]">
              <span className="material-symbols-outlined text-[36px]">
                check_circle
              </span>
            </div>
            <h3 className="font-headline-lg text-lg font-extrabold text-on-surface">
              تم استلام طلب شحن الرصيد بنجاح!
            </h3>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              جاري التحقق الآلي من التحويل عبر{" "}
              <strong className="text-on-surface">
                {selectedGateway.name}
              </strong>{" "}
              وسيتم إضافة{" "}
              <strong className="text-tertiary" dir="ltr">
                {creditedEGP.toFixed(2)} EGP
              </strong>{" "}
              إلى محفظتك خلال لحظات.
            </p>
            <div className="bg-surface p-3 rounded-xl border border-secondary-container/30 text-xs flex items-center justify-between">
              <span className="text-on-surface-variant">رقم طلب الإيداع:</span>
              <span
                className="font-bold text-primary-container"
                dir="ltr"
              >
                {submittedRequestId}
              </span>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Link
                href={USER_ROUTES.chargeHistory}
                className="flex-1 py-3 rounded-xl bg-primary-container text-surface-container-lowest font-headline-md font-bold text-xs hover:brightness-110 transition-all"
              >
                متابعة سجل الإيداعات
              </Link>
              <button
                type="button"
                onClick={() => setSubmittedRequestId(null)}
                className="flex-1 py-3 rounded-xl bg-surface-container-high text-on-surface font-headline-md font-bold text-xs hover:bg-surface-bright transition-all cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </UserPageLayout>
  );
}
