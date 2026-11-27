import type { OrderBadgeTone } from "@/constants/orderStatus";
import type { DepositStatus } from "@/types/deposit";

interface DepositStatusMeta {
  tone: OrderBadgeTone;
  label: string;
  description: string;
}

const DEPOSIT_STATUS_MAP: Record<DepositStatus, DepositStatusMeta> = {
  pending: {
    tone: "warning",
    label: "بانتظار الإيصال",
    description: "يرجى إتمام التحويل ورفع صورة الإيصال قبل انتهاء المهلة.",
  },
  under_review: {
    tone: "warning",
    label: "قيد المراجعة",
    description: "تم استلام إيصال التحويل وجارٍ مراجعته وتأكيده.",
  },
  confirmed: {
    tone: "success",
    label: "مقبول",
    description: "تم تأكيد الإيداع وإضافة المبلغ إلى محفظتك بنجاح.",
  },
  rejected: {
    tone: "danger",
    label: "مرفوض",
    description: "تم رفض طلب الإيداع، يمكنك مراجعة السبب أدناه.",
  },
  expired: {
    tone: "neutral",
    label: "منتهي",
    description: "انتهت مهلة الـ 20 دقيقة قبل رفع الإيصال، يمكنك إنشاء طلب جديد.",
  },
  cancelled: {
    tone: "neutral",
    label: "ملغي",
    description: "تم إلغاء طلب الإيداع.",
  },
};

export function resolveDepositStatusDisplay(status: DepositStatus): DepositStatusMeta {
  return DEPOSIT_STATUS_MAP[status];
}
