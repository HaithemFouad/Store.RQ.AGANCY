import { STORE_CONFIG } from "@/lib/config";

export function WhatsAppFloatingButton() {
  return (
    <a
      href={STORE_CONFIG.whatsappSupportUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="تواصل معنا عبر واتساب"
      className="fixed left-6 bottom-6 z-40 flex items-center gap-2.5 px-4 py-3 rounded-full bg-tertiary-container hover:bg-tertiary-fixed text-on-tertiary-container font-label-lg text-label-lg font-bold shadow-[0_4px_24px_rgba(0,201,120,0.45)] hover:scale-105 transition-all"
    >
      <span className="relative flex h-3 w-3">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-tertiary opacity-75" />
        <span className="relative inline-flex rounded-full h-3 w-3 bg-surface" />
      </span>
      <span className="material-symbols-outlined text-[20px]">chat</span>
      <span>تواصل معنا</span>
    </a>
  );
}
