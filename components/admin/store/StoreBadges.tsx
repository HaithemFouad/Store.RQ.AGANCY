import type {
  ProductFulfillmentType,
  ProductOpeningType,
  ProductPricingType,
} from "@/lib/types/admin-store";

export function SectionStatusBadge({
  isActive,
  isVisible = true,
  isArchived,
}: {
  isActive: boolean;
  isVisible?: boolean;
  isArchived?: boolean;
}) {
  if (isArchived) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-surface-container-highest text-on-surface-variant border border-outline-variant/40">
        <span className="w-1.5 h-1.5 rounded-full bg-on-surface-variant" />
        مؤرشف
      </span>
    );
  }
  if (!isVisible) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-surface-container-highest text-secondary border border-surface-container-highest">
        <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
        مخفي
      </span>
    );
  }
  if (isActive) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-tertiary/10 text-tertiary border border-tertiary/30">
        <span className="w-1.5 h-1.5 rounded-full bg-tertiary" />
        متاح
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-error-container/25 text-error border border-error/30">
      <span className="w-1.5 h-1.5 rounded-full bg-error" />
      غير متاح
    </span>
  );
}

const OPENING_TYPE_MAP: Record<
  ProductOpeningType,
  { label: string; icon: string; className: string }
> = {
  packages_page: {
    label: "صفحة باقات",
    icon: "view_module",
    className:
      "bg-surface-container-highest text-on-surface border border-surface-bright/40",
  },
  direct_modal: {
    label: "نافذة مباشرة",
    icon: "open_in_new",
    className: "bg-tertiary/10 text-tertiary border border-tertiary/30",
  },
  server_first: {
    label: "اختيار سيرفر أولاً",
    icon: "dns",
    className: "bg-secondary/15 text-secondary border border-secondary/30",
  },
  custom: {
    label: "منتج مخصص",
    icon: "tune",
    className:
      "bg-primary-container/15 text-primary-container border border-primary-container/30",
  },
};

export function OpeningTypeBadge({ type }: { type: ProductOpeningType }) {
  const cfg = OPENING_TYPE_MAP[type];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap ${cfg.className}`}
    >
      <span className="material-symbols-outlined text-[14px]">{cfg.icon}</span>
      {cfg.label}
    </span>
  );
}

export function PricingTypeBadge({ type }: { type: ProductPricingType }) {
  return type === "packages" ? (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-surface-container-high text-primary border border-primary-container/25 whitespace-nowrap">
      <span className="material-symbols-outlined text-[14px]">layers</span>
      باقات متعددة
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-surface-container-high text-secondary border border-secondary/25 whitespace-nowrap">
      <span className="material-symbols-outlined text-[14px]">payments</span>
      سعر واحد ثابت
    </span>
  );
}

const FULFILLMENT_MAP: Record<
  ProductFulfillmentType,
  { label: string; icon: string; className: string }
> = {
  auto: {
    label: "فوري تلقائي",
    icon: "bolt",
    className: "bg-tertiary/15 text-tertiary border border-tertiary/30",
  },
  api: {
    label: "API خارجي",
    icon: "api",
    className: "bg-tertiary/15 text-tertiary border border-tertiary/30",
  },
  manual: {
    label: "يدوي عبر المشرف",
    icon: "engineering",
    className:
      "bg-primary-container/15 text-primary-container border border-primary-container/30",
  },
};

export function FulfillmentBadge({ type }: { type: ProductFulfillmentType }) {
  const cfg = FULFILLMENT_MAP[type];
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${cfg.className}`}
    >
      <span className="material-symbols-outlined text-[14px]">{cfg.icon}</span>
      {cfg.label}
    </span>
  );
}
