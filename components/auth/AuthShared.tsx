import { STORE_CONFIG } from "@/lib/config";

export function AuthFloatingSupportButton() {
  return (
    <div className="fixed bottom-6 left-6 z-30">
      <a
        aria-label="الدعم الفني"
        href={STORE_CONFIG.whatsappSupportUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-space-sm px-space-md py-space-sm rounded-full bg-surface-container-high/90 backdrop-blur-xl shadow-[0_4px_20px_rgba(0,201,120,0.25)] hover:bg-surface-container-highest transition-all duration-300 group"
      >
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-tertiary-container opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-tertiary-container" />
        </span>
        <span className="material-symbols-outlined text-tertiary-container text-[18px]">
          support_agent
        </span>
        <span className="font-label-md text-label-md text-on-surface group-hover:text-primary transition-colors">
          تواصل معنا
        </span>
      </a>
    </div>
  );
}

export function AuthAmbientBackdrop() {
  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      <div className="absolute -top-[25%] -right-[15%] w-[650px] h-[650px] rounded-full bg-secondary-container/20 blur-[130px]" />
      <div className="absolute top-[40%] -left-[20%] w-[550px] h-[550px] rounded-full bg-surface-container-highest/30 blur-[140px]" />
      <div className="absolute -bottom-[20%] right-[30%] w-[500px] h-[500px] rounded-full bg-secondary/10 blur-[120px]" />
    </div>
  );
}
