"use client";

import type {
  InstructionDisplayPosition,
  InstructionDisplayStyle,
  PaymentInstructionNote,
} from "@/lib/types/payment-deposit";

const STYLE_MAP: Record<
  InstructionDisplayStyle,
  {
    containerClass: string;
    iconBgClass: string;
    titleClass: string;
    badgeText: string;
    defaultIcon: string;
  }
> = {
  info: {
    containerClass:
      "bg-surface-container/90 border border-secondary-container/50 border-r-4 border-r-secondary",
    iconBgClass: "bg-secondary-container/50 text-secondary",
    titleClass: "text-secondary",
    badgeText: "معلومة",
    defaultIcon: "info",
  },
  warning: {
    containerClass:
      "bg-amber-500/10 border border-amber-500/35 border-r-4 border-r-amber-400",
    iconBgClass: "bg-amber-500/20 text-amber-300",
    titleClass: "text-amber-300",
    badgeText: "تنبيه هام",
    defaultIcon: "warning",
  },
  success: {
    containerClass:
      "bg-tertiary-container/10 border border-tertiary-container/35 border-r-4 border-r-tertiary",
    iconBgClass: "bg-tertiary-container/20 text-tertiary",
    titleClass: "text-tertiary",
    badgeText: "ميزة",
    defaultIcon: "verified",
  },
  important: {
    containerClass:
      "bg-primary-container/10 border border-primary-container/40 border-r-4 border-r-primary-container shadow-[0_0_20px_rgba(255,196,0,0.08)]",
    iconBgClass: "bg-primary-container/20 text-primary-container",
    titleClass: "text-primary-container",
    badgeText: "تعليمات أساسية",
    defaultIcon: "campaign",
  },
};

export function PaymentInstructionCard({
  note,
}: {
  note: PaymentInstructionNote;
}) {
  const cfg = STYLE_MAP[note.style];
  const iconName = note.icon || cfg.defaultIcon;

  return (
    <div
      className={`rounded-2xl p-4 flex items-start gap-3.5 ${cfg.containerClass}`}
    >
      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${cfg.iconBgClass}`}
      >
        <span className="material-symbols-outlined text-[21px]">
          {iconName}
        </span>
      </div>
      <div className="space-y-1 flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className={`font-headline-md text-xs md:text-sm font-bold ${cfg.titleClass}`}>
            {note.title}
          </h3>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${cfg.iconBgClass}`}
          >
            {cfg.badgeText}
          </span>
        </div>
        <p className="text-xs text-on-surface/90 leading-relaxed">
          {note.content}
        </p>
      </div>
    </div>
  );
}

export function PaymentInstructions({
  notes,
  position,
}: {
  notes: PaymentInstructionNote[];
  position: InstructionDisplayPosition;
}) {
  const visibleNotes = notes.filter(
    (n) => n.visible && n.position === position
  );

  if (visibleNotes.length === 0) return null;

  return (
    <div className="space-y-3">
      {visibleNotes.map((note) => (
        <PaymentInstructionCard key={note.id} note={note} />
      ))}
    </div>
  );
}
