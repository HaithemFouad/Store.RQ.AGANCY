"use client";

import { useState } from "react";
import { SafeImage } from "@/components/store/SafeImage";
import { uploadAdminStoreImageApi } from "@/lib/api/admin-products";
import {
  DEFAULT_SECTION_ICON,
  resolveMaterialIconName,
  resolveStoreAssetUrl,
} from "@/lib/api/storefront";
import type { StoreSection, StoreSectionInput } from "@/lib/types/admin-store";

const MAX_STORE_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_STORE_IMAGE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);
const VALID_SECTION_UPLOAD_REGEX =
  /^\/uploads\/(products|sections)\/[a-f0-9-]+(-thumb|-full)?\.webp$/;

function sanitizeInitialSectionIcon(raw?: string | null): string {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return DEFAULT_SECTION_ICON;
  if (VALID_SECTION_UPLOAD_REGEX.test(trimmed)) return trimmed;
  if (/^[a-z][a-z0-9_]{1,40}$/.test(trimmed)) return trimmed;
  return DEFAULT_SECTION_ICON;
}

function hadInvalidStoredSectionIcon(section?: StoreSection | null): boolean {
  if (!section) return false;
  const raw = section.icon?.trim() ?? "";
  if (!raw) return false;
  return (
    !VALID_SECTION_UPLOAD_REGEX.test(raw) &&
    !/^[a-z][a-z0-9_]{1,40}$/.test(raw)
  );
}

interface SectionDrawerProps {
  open: boolean;
  mode: "create" | "edit";
  initialSection?: StoreSection | null;
  onClose: () => void;
  onSubmit: (data: StoreSectionInput) => Promise<void>;
}

const SECTION_ICON_OPTIONS = [
  { icon: "sports_esports", label: "ألعاب" },
  { icon: "redeem", label: "بطاقات وهدايا" },
  { icon: "cell_tower", label: "بيانات واتصال" },
  { icon: "graphic_eq", label: "تطبيقات صوتية" },
  { icon: "account_balance", label: "بنوك ومحافظ" },
  { icon: "workspace_premium", label: "VIP ومكافآت" },
  { icon: "category", label: "تصنيف عام" },
];

export function SectionDrawer({
  open,
  mode,
  initialSection,
  onClose,
  onSubmit,
}: SectionDrawerProps) {
  if (!open) return null;

  return (
    <SectionDrawerForm
      key={mode === "edit" ? initialSection?.id ?? "edit" : "create"}
      mode={mode}
      initialSection={initialSection}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

function SectionDrawerForm({
  mode,
  initialSection,
  onClose,
  onSubmit,
}: Omit<SectionDrawerProps, "open">) {
  const [name, setName] = useState(
    mode === "edit" && initialSection ? initialSection.name : ""
  );
  const [nameEn, setNameEn] = useState(
    mode === "edit" && initialSection ? initialSection.nameEn ?? "" : ""
  );
  const [description, setDescription] = useState(
    mode === "edit" && initialSection ? initialSection.description : ""
  );
  const [icon, setIcon] = useState(
    mode === "edit" && initialSection
      ? sanitizeInitialSectionIcon(initialSection.icon)
      : DEFAULT_SECTION_ICON
  );
  const [badgeText, setBadgeText] = useState(
    mode === "edit" && initialSection ? initialSection.badgeText ?? "" : ""
  );
  const [isActive, setIsActive] = useState(
    mode === "edit" && initialSection ? initialSection.isActive : true
  );
  const [isVisible, setIsVisible] = useState(
    mode === "edit" && initialSection
      ? (initialSection.isVisible ?? initialSection.isActive)
      : true
  );
  const [error, setError] = useState<string | null>(null);
  const [sanitizedIconNotice, setSanitizedIconNotice] = useState<boolean>(() =>
    mode === "edit" && hadInvalidStoredSectionIcon(initialSection)
  );
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);

  const isUploadedImage = VALID_SECTION_UPLOAD_REGEX.test(icon);
  const resolvedIconUrl = isUploadedImage ? resolveStoreAssetUrl(icon) : undefined;

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!ALLOWED_STORE_IMAGE_MIMES.has(file.type)) {
      setError("صيغة الصورة غير مدعومة. الصيغ المسموحة فقط: PNG, JPEG, WEBP.");
      return;
    }
    if (file.size > MAX_STORE_IMAGE_BYTES) {
      setError("حجم الصورة يتجاوز الحد الأقصى المسموح به (5 ميجابايت).");
      return;
    }

    setError(null);
    setUploadingImage(true);
    try {
      const uploaded = await uploadAdminStoreImageApi("section", file);
      setIcon(uploaded.fullUrl);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "تعذر رفع صورة القسم."
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("يرجى إدخال اسم القسم.");
      return;
    }
    if (!description.trim()) {
      setError("يرجى إدخال وصف مختصر للقسم.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        nameEn: nameEn.trim() || undefined,
        description: description.trim(),
        icon,
        isActive,
        isVisible,
        badgeText: badgeText.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "حدث خطأ أثناء حفظ بيانات القسم."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-surface-container-lowest/75 backdrop-blur-sm">
      <div
        className="flex-1"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={mode === "create" ? "إضافة قسم جديد" : "تعديل بيانات القسم"}
        className="w-full max-w-md bg-surface-container-low border-r border-surface-container-highest shadow-2xl h-full flex flex-col overflow-hidden"
      >
        <div className="p-5 border-b border-surface-container-highest/60 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-title-md text-on-surface">
              {mode === "create" ? "إضافة قسم جديد للمتجر" : "تعديل بيانات القسم"}
            </h2>
            <p className="text-body-sm text-secondary mt-0.5">
              حدد الاسم والوصف والأيقونة وحالة الظهور للعملاء.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-secondary hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-error-container/30 border border-error/40 text-error text-body-sm font-bold">
              {error}
            </div>
          )}

          <div>
            <label className="block text-label-md font-bold text-on-surface mb-1.5">
              اسم القسم بالعربية <span className="text-error">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: شحن الألعاب"
              className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container"
            />
          </div>

          <div>
            <label className="block text-label-md font-bold text-on-surface mb-1.5">
              اسم القسم بالإنجليزية (اختياري)
            </label>
            <input
              type="text"
              dir="ltr"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="e.g. Games Top-Up"
              className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container"
            />
          </div>

          <div>
            <label className="block text-label-md font-bold text-on-surface mb-1.5">
              وصف القسم <span className="text-error">*</span>
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="وصف مختصر يوضح محتوى القسم للعملاء..."
              className="w-full p-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container resize-none"
            />
          </div>

          <div>
            <label className="block text-label-md font-bold text-on-surface mb-1.5">
              شارة اختيارية (Badge)
            </label>
            <input
              type="text"
              value={badgeText}
              onChange={(e) => setBadgeText(e.target.value)}
              placeholder="مثال: الأكثر شعبية، جديد"
              className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container"
            />
          </div>

          <div>
            <label className="block text-label-md font-bold text-on-surface mb-2">
              أيقونة أو صورة القسم
            </label>
            {sanitizedIconNotice && (
              <div className="mb-3 p-2.5 rounded-xl bg-primary-container/15 border border-primary-container/35 text-primary-container text-xs font-bold flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px]">
                  info
                </span>
                <span>
                  تم استبدال رابط صورة قديم غير صالح بالأيقونة الافتراضية ({DEFAULT_SECTION_ICON}). يمكنك رفع صورة جديدة أو حفظ القسم كما هو.
                </span>
              </div>
            )}
            <div className="grid grid-cols-4 gap-2 mb-3">
              {SECTION_ICON_OPTIONS.map((opt) => {
                const selected = icon === opt.icon;
                return (
                  <button
                    key={opt.icon}
                    type="button"
                    onClick={() => setIcon(opt.icon)}
                    className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      selected
                        ? "bg-primary-container/15 border-primary-container text-primary-container"
                        : "bg-surface-container border-surface-container-highest text-secondary hover:text-on-surface"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {opt.icon}
                    </span>
                    <span className="truncate w-full text-center">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container border border-dashed border-outline-variant/60 cursor-pointer hover:border-primary-container/60">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-11 h-11 rounded-lg bg-surface-container-high flex items-center justify-center shrink-0 overflow-hidden">
                    <SafeImage
                      src={resolvedIconUrl}
                      alt="معاينة صورة القسم"
                      width={44}
                      height={44}
                      fallbackIcon={resolveMaterialIconName(icon, "upload_file")}
                      iconClassName="material-symbols-outlined text-primary-container text-[22px]"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-label-md font-bold text-on-surface truncate">
                      {uploadingImage
                        ? "جاري رفع ومعالجة الصورة..."
                        : isUploadedImage
                          ? "تم رفع صورة مخصصة للقسم"
                          : "أو رفع صورة مخصصة للقسم"}
                    </p>
                    <p className="text-[11px] text-secondary">
                      PNG, JPG, WEBP — حد أقصى 5MB (تحويل تلقائي لـ WebP)
                    </p>
                  </div>
                </div>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploadingImage || saving}
                  onChange={handleImageUpload}
                  className="sr-only"
                />
                <span className="px-2.5 py-1 rounded-lg bg-surface-container-high text-on-surface text-[11px] font-bold shrink-0">
                  {uploadingImage ? "جاري الرفع..." : isUploadedImage ? "تغيير الصورة" : "اختر ملف"}
                </span>
              </label>

              {isUploadedImage && (
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-surface-container-high/60 border border-surface-container-highest text-xs">
                  <span className="text-secondary truncate" dir="ltr">
                    {icon}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIcon("category")}
                    className="text-error font-bold hover:underline shrink-0 mr-2 cursor-pointer"
                  >
                    إزالة الصورة
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-surface-container border border-surface-container-highest flex items-center justify-between">
            <div>
              <p className="font-bold text-label-lg text-on-surface">
                متاح للشراء
              </p>
              <p className="text-[11px] text-secondary">
                عند إيقافه يبقى القسم ظاهراً للعملاء كـ (غير متاح) ويتعطل الشراء داخله.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              onClick={() => setIsActive((v) => !v)}
              className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                isActive ? "bg-tertiary" : "bg-surface-container-highest"
              }`}
            >
              <span
                className={`absolute top-1 w-4 h-4 rounded-full bg-surface-container-lowest transition-all ${
                  isActive ? "left-1" : "right-1"
                }`}
              />
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-surface-container border border-surface-container-highest flex items-center justify-between">
            <div>
              <p className="font-bold text-label-lg text-on-surface">
                إخفاء عن العملاء (مخفي / مسودة)
              </p>
              <p className="text-[11px] text-secondary">
                عند تفعيله يختفي القسم تماماً من واجهة المتجر للعملاء.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={!isVisible}
              onClick={() => setIsVisible((v) => !v)}
              className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                !isVisible ? "bg-primary-container" : "bg-surface-container-highest"
              }`}
            >
              <span
                className={`absolute top-1 w-4 h-4 rounded-full bg-surface-container-lowest transition-all ${
                  !isVisible ? "left-1" : "right-1"
                }`}
              />
            </button>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface font-bold text-label-lg cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary font-bold text-label-lg hover:brightness-105 cursor-pointer disabled:opacity-50"
            >
              {saving
                ? "جاري الحفظ..."
                : mode === "create"
                  ? "إنشاء القسم"
                  : "حفظ التعديلات"}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
