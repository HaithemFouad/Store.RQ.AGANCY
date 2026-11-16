"use client";

import Image from "next/image";
import Link from "next/link";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { USER_ROUTES } from "@/data/user-data";
import { STORE_CONFIG } from "@/lib/config";

export default function AboutPage() {
  return (
    <UserPageLayout maxWidthClass="max-w-[1160px]">
      {/* Hero Section */}
      <section className="relative rounded-3xl overflow-hidden bg-gradient-to-l from-on-secondary-fixed via-surface-container to-surface p-6 md:p-10 border border-secondary-container/40 shadow-2xl">
        <div className="flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-container/15 border border-primary-container/30 text-primary-container text-xs font-bold">
              <span className="material-symbols-outlined text-[16px]">
                workspace_premium
              </span>
              <span>منصة الشحن الرقمي المعتمدة في الشرق الأوسط</span>
            </div>
            <h1 className="font-headline-lg text-2xl md:text-4xl font-extrabold text-on-surface leading-tight">
              حول متجر {STORE_CONFIG.brandNameAr} ({STORE_CONFIG.brandNameEn})
            </h1>
            <p className="text-xs md:text-base text-on-surface-variant leading-relaxed">
              وُجد متجر {STORE_CONFIG.brandNameAr} ليقدم للاعبين وصناع المحتوى
              في الوطن العربي تجربة شحن فورية، آمنة، وموثوقة لجميع الألعاب،
              تطبيقات الدردشة الصوتية، البطاقات الرقمية، والبنوك الإلكترونية
              بأسعار تنافسية وتنفيذ آلي على مدار 24 ساعة.
            </p>
          </div>

          <div className="shrink-0 flex flex-col items-center gap-2">
            <div className="w-28 h-28 flex items-center justify-center">
              <Image
                src="/images/logo.png"
                alt={STORE_CONFIG.brandNameAr}
                width={112}
                height={112}
                className="w-full h-full object-contain drop-shadow-[0_0_25px_rgba(255,196,0,0.4)]"
              />
            </div>
            <span className="font-headline-md text-sm font-bold text-primary-container">
              {STORE_CONFIG.brandNameEn}
            </span>
          </div>
        </div>
      </section>

      {/* Core Pillars */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-surface-container border border-secondary-container/35 rounded-2xl p-6 space-y-2.5 shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container">
            <span className="material-symbols-outlined text-[26px]">bolt</span>
          </div>
          <h2 className="font-headline-md text-base font-bold text-on-surface">
            ربط سحابي مباشر (API)
          </h2>
          <p className="text-xs text-on-surface-variant leading-relaxed">
            أكثر من 95% من طلبات الشحن والأكواد الرقمية يتم تنفيذها آلياً خلال
            ثوانٍ معدودة عبر الربط المباشر مع السيرفرات الرسمية.
          </p>
        </div>

        <div className="bg-surface-container border border-secondary-container/35 rounded-2xl p-6 space-y-2.5 shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-tertiary-container/15 border border-tertiary-container/30 flex items-center justify-center text-tertiary">
            <span className="material-symbols-outlined text-[26px]">
              verified_user
            </span>
          </div>
          <h2 className="font-headline-md text-base font-bold text-on-surface">
            ضمان رسمي وأمان مالي 100%
          </h2>
          <p className="text-xs text-on-surface-variant leading-relaxed">
            دفتر أستاذ مالي دقيق يوثق كل عملية إيداع وشراء واسترداد مع دعم
            وسائل الدفع المحلية والدولية والعملات الرقمية (USDT).
          </p>
        </div>

        <div className="bg-surface-container border border-secondary-container/35 rounded-2xl p-6 space-y-2.5 shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-secondary-container/40 border border-secondary-container flex items-center justify-center text-secondary">
            <span className="material-symbols-outlined text-[26px]">
              support_agent
            </span>
          </div>
          <h2 className="font-headline-md text-base font-bold text-on-surface">
            دعم فني متواصل 24/7
          </h2>
          <p className="text-xs text-on-surface-variant leading-relaxed">
            فريق متخصص لخدمة العملاء والوكلاء عبر واتساب المباشر لمتابعة
            العمليات وتقديم المساعدة الفورية في أي وقت.
          </p>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="rounded-3xl bg-surface-container-high border border-secondary-container/40 p-6 md:p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1 text-center sm:text-right">
          <h3 className="font-headline-md text-base md:text-lg font-extrabold text-on-surface">
            جاهز لبدء تجربة الشحن الأسرع؟
          </h3>
          <p className="text-xs text-on-surface-variant">
            تصفح أقسام المتجر أو تواصل مع فريق الدعم المباشر لأي استفسار.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={USER_ROUTES.homeUser}
            className="px-5 py-2.5 rounded-xl bg-primary-container text-surface-container-lowest font-headline-md text-xs font-extrabold shadow-lg hover:brightness-110 transition-all"
          >
            استعراض أقسام المتجر
          </Link>
          <a
            href={STORE_CONFIG.whatsappSupportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-2.5 rounded-xl bg-tertiary-container text-on-tertiary-container font-headline-md text-xs font-extrabold shadow-lg hover:brightness-110 transition-all flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[18px]">chat</span>
            <span>تواصل عبر واتساب</span>
          </a>
        </div>
      </section>
    </UserPageLayout>
  );
}
