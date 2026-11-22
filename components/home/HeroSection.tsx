"use client";

import Image from "next/image";
import Link from "next/link";

export function HeroSection({
  showRegisterCta = true,
}: {
  showRegisterCta?: boolean;
}) {
  const handleSmoothScrollToCategories = (
    e: React.MouseEvent<HTMLAnchorElement>
  ) => {
    e.preventDefault();
    const section = document.getElementById("categories-matrix");
    if (section) {
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <section className="relative w-full rounded-2xl overflow-hidden shadow-2xl bg-surface-container-high">
      {/* Background Visual Container */}
      <div className="relative w-full min-h-[300px] md:min-h-[360px] lg:h-[390px] flex items-center">
        <Image
          src="/images/hero-banner.jpg"
          alt="عروض وباقات ركن روقان ستور الرقمية"
          fill
          priority
          sizes="(max-width: 768px) 100vw, (max-width: 1280px) 85vw, 1280px"
          className="object-cover object-center"
        />

        {/* High Contrast Multi-Stage Scrim Overlay (RTL Weighted) */}
        <div className="absolute inset-0 bg-gradient-to-l from-background/95 via-background/80 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent opacity-90" />
        <div className="absolute -right-20 -top-20 w-80 h-80 rounded-full bg-primary-container/15 blur-3xl pointer-events-none" />

        {/* Hero Content Layer */}
        <div className="relative z-10 w-full px-space-md md:px-space-xl py-space-lg flex flex-col justify-center max-w-2xl text-right">
          {/* Exclusive Tag */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-highest/90 w-fit backdrop-blur-md mb-space-sm shadow-[0_0_20px_rgba(255,196,0,0.2)]">
            <span className="w-2 h-2 rounded-full bg-primary-container animate-ping" />
            <span className="font-label-lg text-label-lg text-primary-container font-bold">
              عروض وباقات حصرية ⚡
            </span>
          </div>

          {/* Main Title */}
          <h1 className="font-headline-xl text-headline-xl-mobile sm:text-headline-xl text-on-surface font-extrabold tracking-tight drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)] leading-tight mb-space-xs">
            كل المنتجات الرقمية <br className="hidden sm:inline" />
            <span className="text-primary-container drop-shadow-[0_0_25px_rgba(255,196,0,0.4)]">
              في مكان واحد
            </span>
          </h1>

          {/* Supporting Text */}
          <p className="font-body-lg text-body-lg text-secondary mb-space-lg max-w-xl leading-relaxed">
            أفضل الأسعار وأسرع خدمات الشحن الفوري للألعاب، بطاقات الهدايا
            الرقمية، والبنوك الإلكترونية المعتمدة.
          </p>

          {/* Interactive Action Pills */}
          <div className="flex flex-wrap items-center gap-space-md">
            <a
              href="#categories-matrix"
              onClick={handleSmoothScrollToCategories}
              className="inline-flex items-center justify-center gap-2 px-space-lg py-3 rounded-xl bg-primary-container hover:bg-primary-fixed text-on-primary-container font-label-lg text-label-lg font-bold shadow-[0_4px_24px_rgba(255,196,0,0.35)] hover:shadow-[0_8px_30px_rgba(255,196,0,0.5)] transform hover:-translate-y-0.5 transition-all"
            >
              <span>تصفح الأقسام والخدمات الآن</span>
              <span className="material-symbols-outlined text-[18px]">
                arrow_downward
              </span>
            </a>

            {showRegisterCta && (
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-2 px-space-md py-3 rounded-xl bg-surface-bright/70 hover:bg-surface-bright text-on-surface backdrop-blur-md font-label-lg text-label-lg transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px] text-tertiary">
                  person_add
                </span>
                <span>إنشاء حساب مجاني</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
