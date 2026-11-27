export type OrderStatus =
  | "completed"
  | "pending_review"
  | "processing"
  | "provider_unknown"
  | "failed"
  | "cancelled"
  | "refunded";

export type OrderBadgeTone = "success" | "warning" | "danger" | "neutral";

interface OrderStatusMeta {
  tone: OrderBadgeTone;
  fallbackLabel: string;
  forceDisplayLabel?: string;
}

const ORDER_STATUS_MAP: Record<OrderStatus, OrderStatusMeta> = {
  completed: {
    tone: "success",
    fallbackLabel: "مكتمل",
  },
  pending_review: {
    tone: "warning",
    fallbackLabel: "قيد المراجعة",
  },
  processing: {
    tone: "warning",
    fallbackLabel: "قيد التنفيذ",
  },
  provider_unknown: {
    tone: "warning",
    fallbackLabel: "قيد المعالجة",
    forceDisplayLabel: "قيد المعالجة",
  },
  failed: {
    tone: "danger",
    fallbackLabel: "فشل",
  },
  cancelled: {
    tone: "danger",
    fallbackLabel: "ملغي",
  },
  refunded: {
    tone: "neutral",
    fallbackLabel: "مسترد",
  },
};

const UNKNOWN_STATUS_FALLBACK: OrderStatusMeta = {
  tone: "neutral",
  fallbackLabel: "غير معروف",
};

export function resolveOrderStatusDisplay(
  status: string,
  apiLabelAr?: string | null
): { tone: OrderBadgeTone; label: string } {
  const key = status as OrderStatus;
  const meta = ORDER_STATUS_MAP[key] ?? UNKNOWN_STATUS_FALLBACK;

  if (meta.forceDisplayLabel) {
    return { tone: meta.tone, label: meta.forceDisplayLabel };
  }

  const trimmedApiLabel = apiLabelAr?.trim();
  return {
    tone: meta.tone,
    label: trimmedApiLabel || meta.fallbackLabel,
  };
}
