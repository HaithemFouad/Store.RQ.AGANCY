import Link from "next/link";

export default function StoreSectionNotFound() {
  return (
    <div
      dir="rtl"
      className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-3xl bg-surface-container border border-secondary-container/40 p-8 text-center shadow-2xl space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-error-container/25 border border-error/30 text-error flex items-center justify-center">
          <span className="material-symbols-outlined text-[36px]">
            search_off
          </span>
        </div>
        <div className="space-y-2">
          <span className="inline-block px-3 py-0.5 rounded-full bg-surface-container-highest text-secondary text-xs font-bold">
            404 — غير موجود
          </span>
          <h1 className="font-headline-md text-xl font-extrabold text-on-surface">
            القسم المطلوب غير موجود
          </h1>
          <p className="text-xs md:text-sm text-on-surface-variant leading-relaxed">
            عذراً، القسم الذي تبحث عنه غير متوفر أو تم نقله. يمكنك العودة إلى
            الصفحة الرئيسية لتصفح الأقسام المتاحة.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-primary-container text-on-primary-container font-headline-md text-sm font-bold hover:brightness-110 transition-all"
        >
          <span className="material-symbols-outlined text-[18px]">
            storefront
          </span>
          <span>العودة لصفحة المتجر الرئيسية</span>
        </Link>
      </div>
    </div>
  );
}
