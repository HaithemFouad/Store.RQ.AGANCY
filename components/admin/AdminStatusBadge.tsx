"use client";

import type { OrderStatusType } from "@/lib/mock/admin-overview";

const STATUS_STYLE_MAP: Record<
  OrderStatusType,
  { label: string; bgClass: string; textHex: string }
> = {
  pending: {
    label: "قيد الانتظار",
    bgClass: "bg-[#F5B942]/15 border border-[#F5B942]/35",
    textHex: "#F5B942",
  },
  in_progress: {
    label: "قيد التنفيذ",
    bgClass: "bg-[#8B5CF6]/15 border border-[#8B5CF6]/35",
    textHex: "#C4B5FD",
  },
  completed: {
    label: "مكتمل",
    bgClass: "bg-[#00C978]/15 border border-[#00C978]/35",
    textHex: "#00C978",
  },
  failed: {
    label: "فشل",
    bgClass: "bg-[#EF4444]/15 border border-[#EF4444]/35",
    textHex: "#EF4444",
  },
  cancelled: {
    label: "ملغي",
    bgClass: "bg-slate-500/15 border border-slate-500/35",
    textHex: "#CBD5E1",
  },
  refunded: {
    label: "مسترد",
    bgClass: "bg-pink-500/15 border border-pink-500/35",
    textHex: "#F472B6",
  },
};

export function AdminStatusBadge({ status }: { status: OrderStatusType }) {
  const cfg = STATUS_STYLE_MAP[status];
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label-sm text-[10px] font-bold ${cfg.bgClass}`}
      style={{ color: cfg.textHex }}
    >
      {cfg.label}
    </span>
  );
}
