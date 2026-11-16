"use client";

import { STORE_CONFIG } from "@/lib/config";

function triggerPageLoading(pageName: string) {
  window.dispatchEvent(
    new CustomEvent("rokn:navigate", { detail: { target: `page:${pageName}` } })
  );
}

export function InPageFooterNote() {
  return (
    <div className="w-full pt-space-md flex flex-col items-center justify-center gap-space-xs text-center border-t border-surface-container-highest">
      <div className="flex items-center gap-space-md font-body-md text-body-md text-on-surface-variant">
        <a
          href="#privacy-policy"
          onClick={(e) => {
            e.preventDefault();
            triggerPageLoading("privacy-policy");
          }}
          className="hover:text-primary-container transition-colors"
        >
          سياسة الخصوصية
        </a>
        <span>•</span>
        <a
          href="#terms-of-use"
          onClick={(e) => {
            e.preventDefault();
            triggerPageLoading("terms-of-use");
          }}
          className="hover:text-primary-container transition-colors"
        >
          سياسة الاستخدام
        </a>
      </div>
      <p className="font-label-sm text-label-sm text-on-surface-variant/80">
        © {STORE_CONFIG.copyrightYear} {STORE_CONFIG.brandNameAr} (
        {STORE_CONFIG.brandNameEn}) - جميع الحقوق محفوظة
      </p>
    </div>
  );
}

export function AppFooter() {
  return (
    <footer className="">
    </footer>
  );
}
