"use client";

interface ConfirmArchiveDeleteModalProps {
  open: boolean;
  entityType: "section" | "product";
  entityName: string;
  /** True when section has products or product has orders -> archive/hide ONLY */
  archiveOnly: boolean;
  submitting?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmArchiveDeleteModal({
  open,
  entityType,
  entityName,
  archiveOnly,
  submitting = false,
  onCancel,
  onConfirm,
}: ConfirmArchiveDeleteModalProps) {
  if (!open) return null;

  const isSection = entityType === "section";

  const title = archiveOnly
    ? isSection
      ? "أرشفة القسم بدلاً من الحذف النهائي"
      : "إخفاء وأرشفة المنتج بدلاً من الحذف"
    : isSection
      ? "تأكيد حذف القسم نهائياً"
      : "تأكيد حذف المنتج نهائياً";

  const explanation = archiveOnly
    ? isSection
      ? `لا يمكن حذف القسم "${entityName}" نهائياً لأنه يحتوي على منتجات مسجلة بداخله. يمكنك أرشفته لإخفائه عن العملاء مع الحفاظ على جميع المنتجات والبيانات.`
      : `لا يمكن حذف المنتج "${entityName}" نهائياً لوجود طلبات سابقة مرتبطة به في سجل المتجر. يمكنك إخفاؤه وأرشفته لمنع الطلبات الجديدة دون التأثير على الفواتير القديمة.`
    : isSection
      ? `القسم "${entityName}" لا يحتوي على أي منتجات، لذا يمكن حذفه نهائياً ولن يتمكن العملاء من رؤيته.`
      : `المنتج "${entityName}" لا يحتوي على أي طلبات سابقة، لذا يمكن حذفه نهائياً من الكتالوج.`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-container-lowest/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="archive-delete-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-surface-container border border-surface-container-highest shadow-2xl overflow-hidden">
        <div className="p-5 border-b border-surface-container-highest/50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                archiveOnly
                  ? "bg-primary-container/15 text-primary-container"
                  : "bg-error-container/40 text-error"
              }`}
            >
              <span className="material-symbols-outlined text-[22px]">
                {archiveOnly ? "inventory_2" : "delete_forever"}
              </span>
            </div>
            <h3
              id="archive-delete-title"
              className="font-bold text-title-md text-on-surface"
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-secondary hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div
            className={`p-4 rounded-xl border text-body-md leading-relaxed ${
              archiveOnly
                ? "bg-primary-container/10 border-primary-container/30 text-primary"
                : "bg-error-container/20 border-error/30 text-error"
            }`}
          >
            {explanation}
          </div>
        </div>

        <div className="p-4 bg-surface-container-low border-t border-surface-container-highest/40 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface font-bold text-label-lg hover:bg-surface-bright transition-colors cursor-pointer disabled:opacity-50"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting}
            className={`px-4 py-2 rounded-xl font-bold text-label-lg transition-colors cursor-pointer disabled:opacity-50 ${
              archiveOnly
                ? "bg-primary-container text-on-primary hover:brightness-105"
                : "bg-error text-on-error hover:brightness-105"
            }`}
          >
            {submitting
              ? "جاري التنفيذ..."
              : archiveOnly
                ? isSection
                  ? "أرشفة القسم"
                  : "إخفاء وأرشفة المنتج"
                : "تأكيد الحذف النهائي"}
          </button>
        </div>
      </div>
    </div>
  );
}
