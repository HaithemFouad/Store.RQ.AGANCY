"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { SafeImage } from "@/components/store/SafeImage";
import {
  AdminBannersApiError,
  createAdminBannerApi,
  deleteAdminBannerApi,
  fetchAdminBannersApi,
  reorderAdminBannersApi,
  toggleAdminBannerActiveApi,
  updateAdminBannerApi,
  type AdminBanner,
} from "@/lib/api/admin-banners";
import { resolveStoreAssetUrl } from "@/lib/api/storefront";

const MAX_BANNERS = 10;
const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024;
const ALLOWED_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);

function validateBannerLinkClient(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.length > 2048) {
    return "الرابط طويل جداً (الحد الأقصى 2048 حرفاً).";
  }

  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || trimmed.includes("\\")) {
      return "المسار الداخلي يجب أن يبدأ بـ / واحدة فقط (بدون //).";
    }
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      !parsed.hostname
    ) {
      return "يُسمح فقط بروابط http:// أو https:// أو مسار داخلي يبدأ بـ /.";
    }
    return null;
  } catch {
    return "صيغة الرابط غير صحيحة. أدخل رابط https://... أو مسار داخلي يبدأ بـ /.";
  }
}

interface BannerDrawerProps {
  mode: "create" | "edit";
  initialBanner?: AdminBanner | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

function BannerDrawer({
  mode,
  initialBanner,
  onClose,
  onSaved,
}: BannerDrawerProps) {
  const [altText, setAltText] = useState(
    mode === "edit" && initialBanner ? initialBanner.altText : ""
  );
  const [linkUrl, setLinkUrl] = useState(
    mode === "edit" && initialBanner ? initialBanner.linkUrl ?? "" : ""
  );
  const [isActive, setIsActive] = useState(
    mode === "edit" && initialBanner ? initialBanner.isActive : true
  );

  const [desktopFile, setDesktopFile] = useState<File | null>(null);
  const [desktopPreview, setDesktopPreview] = useState<string | undefined>(
    mode === "edit" && initialBanner
      ? resolveStoreAssetUrl(initialBanner.imageDesktopUrl)
      : undefined
  );

  const [mobileFile, setMobileFile] = useState<File | null>(null);
  const [mobilePreview, setMobilePreview] = useState<string | undefined>(
    mode === "edit" && initialBanner
      ? resolveStoreAssetUrl(initialBanner.imageMobileUrl)
      : undefined
  );
  const [removeMobileImage, setRemoveMobileImage] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleFileSelect = (
    e: ChangeEvent<HTMLInputElement>,
    target: "desktop" | "mobile"
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!ALLOWED_MIMES.has(file.type)) {
      setError("صيغة الصورة غير مدعومة. الصيغ المدعومة فقط: PNG, JPEG, WEBP.");
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError("حجم الصورة يتجاوز الحد الأقصى المسموح به (8 ميجابايت).");
      return;
    }

    setError(null);
    const previewUrl = URL.createObjectURL(file);
    if (target === "desktop") {
      setDesktopFile(file);
      setDesktopPreview(previewUrl);
    } else {
      setMobileFile(file);
      setMobilePreview(previewUrl);
      setRemoveMobileImage(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === "create" && !desktopFile) {
      setError("يرجى رفع صورة البانر الأساسية (سطح المكتب).");
      return;
    }

    const linkValidationErr = validateBannerLinkClient(linkUrl);
    if (linkValidationErr) {
      setLinkError(linkValidationErr);
      return;
    }

    setSaving(true);
    try {
      if (mode === "create" && desktopFile) {
        await createAdminBannerApi({
          desktopImage: desktopFile,
          mobileImage: mobileFile,
          altText: altText.trim(),
          linkUrl: linkUrl.trim(),
          isActive,
        });
      } else if (mode === "edit" && initialBanner) {
        await updateAdminBannerApi(initialBanner.id, {
          desktopImage: desktopFile,
          mobileImage: mobileFile,
          removeMobileImage,
          altText: altText.trim(),
          linkUrl: linkUrl.trim(),
          isActive,
        });
      }
      await onSaved();
      onClose();
    } catch (err) {
      setError(
        err instanceof AdminBannersApiError
          ? err.message
          : "حدث خطأ أثناء حفظ البانر."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-surface-container-lowest/75 backdrop-blur-sm">
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={mode === "create" ? "إضافة بانر جديد" : "تعديل البانر"}
        className="w-full max-w-lg bg-surface-container-low border-r border-surface-container-highest shadow-2xl h-full flex flex-col overflow-hidden"
      >
        <div className="p-5 border-b border-surface-container-highest/60 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-title-md text-on-surface">
              {mode === "create"
                ? "إضافة بانر جديد للرئيسية"
                : "تعديل بيانات البانر"}
            </h2>
            <p className="text-body-sm text-secondary mt-0.5">
              يتم تحويل الصور تلقائياً إلى صيغة WebP عالية الأداء مع حذف البيانات
              الوصفية.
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

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-5"
        >
          {error && (
            <div className="p-3 rounded-xl bg-error-container/30 border border-error/40 text-error text-body-sm font-bold">
              {error}
            </div>
          )}

          {/* Desktop Image Upload */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-label-md font-bold text-on-surface">
                صورة البانر الأساسية (سطح المكتب){" "}
                <span className="text-error">*</span>
              </label>
              <span className="text-[11px] text-secondary">
                المقاس الموصى به: 1920×600 (حد أقصى 8MB)
              </span>
            </div>

            {desktopPreview && (
              <div className="relative w-full h-36 rounded-xl overflow-hidden bg-surface-container-highest border border-surface-container-highest">
                <SafeImage
                  src={desktopPreview}
                  alt={altText || "معاينة البانر"}
                  width={640}
                  height={200}
                  fallbackIcon="image"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-container border border-dashed border-outline-variant/60 cursor-pointer hover:border-primary-container/60">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="material-symbols-outlined text-primary-container text-[22px]">
                  upload_file
                </span>
                <div className="min-w-0">
                  <p className="text-label-md font-bold text-on-surface truncate">
                    {desktopFile
                      ? desktopFile.name
                      : "اختر ملف صورة سطح المكتب"}
                  </p>
                  <p className="text-[11px] text-secondary">
                    PNG, JPEG, WEBP — يتم توليد نسخة موبايل تلقائياً إن لم ترفق
                    واحدة
                  </p>
                </div>
              </div>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => handleFileSelect(e, "desktop")}
                className="sr-only"
              />
              <span className="px-3 py-1.5 rounded-lg bg-surface-container-high text-on-surface text-[11px] font-bold shrink-0">
                رفع صورة
              </span>
            </label>
          </div>

          {/* Optional Mobile Image Upload */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-label-md font-bold text-on-surface">
                صورة مخصصة للموبايل (اختياري)
              </label>
              <span className="text-[11px] text-secondary">
                المقاس الموصى به: 800×450
              </span>
            </div>

            {mobilePreview && !removeMobileImage && (
              <div className="relative w-full h-28 rounded-xl overflow-hidden bg-surface-container-highest border border-surface-container-highest">
                <SafeImage
                  src={mobilePreview}
                  alt={altText || "معاينة بانر الموبايل"}
                  width={400}
                  height={225}
                  fallbackIcon="image"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="flex items-center gap-2">
              <label className="flex-1 flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container border border-dashed border-outline-variant/60 cursor-pointer hover:border-primary-container/60">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="material-symbols-outlined text-secondary text-[20px]">
                    smartphone
                  </span>
                  <span className="text-body-sm text-on-surface truncate">
                    {mobileFile
                      ? mobileFile.name
                      : "رفع صورة موبايل مخصصة (اختياري)"}
                  </span>
                </div>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => handleFileSelect(e, "mobile")}
                  className="sr-only"
                />
                <span className="px-2.5 py-1 rounded-lg bg-surface-container-high text-on-surface text-[11px] font-bold shrink-0">
                  اختيار
                </span>
              </label>

              {mobilePreview && !removeMobileImage && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileFile(null);
                    setMobilePreview(undefined);
                    setRemoveMobileImage(true);
                  }}
                  className="px-3 py-3 rounded-xl bg-surface-container text-error hover:bg-error-container/20 text-xs font-bold cursor-pointer shrink-0"
                >
                  إزالة
                </button>
              )}
            </div>
          </div>

          {/* Alt Text */}
          <div>
            <label className="block text-label-md font-bold text-on-surface mb-1.5">
              النص البديل للصورة (Alt Text)
            </label>
            <input
              type="text"
              maxLength={200}
              value={altText}
              onChange={(e) => setAltText(e.target.value)}
              placeholder="مثال: عروض الصيف في ركن روقان ستور"
              className="w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container"
            />
          </div>

          {/* Optional Link URL */}
          <div>
            <label className="block text-label-md font-bold text-on-surface mb-1.5">
              رابط الانتقال عند الضغط (اختياري)
            </label>
            <input
              type="text"
              dir="ltr"
              value={linkUrl}
              onChange={(e) => {
                const val = e.target.value;
                setLinkUrl(val);
                setLinkError(validateBannerLinkClient(val));
              }}
              placeholder="https://example.com أو /store/..."
              className={`w-full h-11 px-3.5 rounded-xl bg-surface-container text-on-surface border focus:outline-none ${
                linkError
                  ? "border-error"
                  : "border-surface-container-highest focus:ring-1 focus:ring-primary-container"
              }`}
            />
            {linkError ? (
              <p className="text-[11px] font-bold text-error mt-1">
                {linkError}
              </p>
            ) : (
              <p className="text-[11px] text-secondary mt-1">
                اتركه فارغاً إذا كنت تريد البانر صورة فقط بدون رابط. عند إضافة
                رابط يُفتح في تبويب جديد.
              </p>
            )}
          </div>

          {/* Active Toggle */}
          <div className="p-3.5 rounded-xl bg-surface-container border border-surface-container-highest flex items-center justify-between">
            <div>
              <p className="font-bold text-label-lg text-on-surface">
                تفعيل البانر في الصفحة الرئيسية
              </p>
              <p className="text-[11px] text-secondary">
                البانرات المفعلة فقط تظهر للزوار والعملاء في السلايدر الرئيسي.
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
              disabled={saving || Boolean(linkError)}
              className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary font-bold text-label-lg hover:brightness-105 cursor-pointer disabled:opacity-50"
            >
              {saving
                ? "جاري الرفع والحفظ..."
                : mode === "create"
                  ? "إضافة البانر"
                  : "حفظ التعديلات"}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}

export default function AdminBannersPage() {
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingBanner, setEditingBanner] = useState<AdminBanner | null>(null);
  const [deletingBanner, setDeletingBanner] = useState<AdminBanner | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  const bannersQuery = useQuery({
    queryKey: ["admin", "banners"],
    queryFn: () => fetchAdminBannersApi(),
    staleTime: 15_000, // 15s (short staleTime for admin)
  });

  const banners = bannersQuery.data ?? [];

  const invalidateAllBannerQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "banners"] }),
      queryClient.invalidateQueries({ queryKey: ["storefront", "banners"] }),
      queryClient.invalidateQueries({ queryKey: ["storefront"] }),
    ]);
  };

  const handleToggleActive = async (banner: AdminBanner) => {
    setActionError(null);
    try {
      await toggleAdminBannerActiveApi(banner.id, !banner.isActive);
      await invalidateAllBannerQueries();
    } catch (err) {
      setActionError(
        err instanceof AdminBannersApiError
          ? err.message
          : "تعذر تحديث حالة البانر."
      );
    }
  };

  const handleMove = async (index: number, direction: "up" | "down") => {
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= banners.length) return;
    setActionError(null);

    const copy = [...banners];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);

    try {
      await reorderAdminBannersApi(copy.map((b) => b.id));
      await invalidateAllBannerQueries();
    } catch (err) {
      setActionError(
        err instanceof AdminBannersApiError
          ? err.message
          : "تعذر إعادة ترتيب البانرات."
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingBanner) return;
    setDeleting(true);
    setActionError(null);
    try {
      await deleteAdminBannerApi(deletingBanner.id);
      setDeletingBanner(null);
      await invalidateAllBannerQueries();
    } catch (err) {
      setActionError(
        err instanceof AdminBannersApiError
          ? err.message
          : "تعذر حذف البانر."
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="p-5 rounded-2xl bg-surface-container-low border border-surface-container-highest/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline-md text-headline-sm font-bold text-on-surface">
            إدارة بانرات الصفحة الرئيسية
          </h1>
          <p className="text-body-sm text-secondary mt-1">
            تحكم في شرائح البانر الإعلانية وترتيب ظهورها وروابطها في الصفحة
            الرئيسية ({banners.length} / {MAX_BANNERS}).
          </p>
        </div>

        <button
          type="button"
          disabled={banners.length >= MAX_BANNERS}
          onClick={() => {
            setDrawerMode("create");
            setEditingBanner(null);
            setDrawerOpen(true);
          }}
          className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary font-bold text-label-lg hover:brightness-105 cursor-pointer disabled:opacity-50 self-start sm:self-auto"
        >
          + إضافة بانر جديد
        </button>
      </div>

      {(bannersQuery.isError || actionError) && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-error-container/25 border border-error/40 text-error flex items-center justify-between gap-3 text-xs font-bold"
        >
          <span>
            {actionError || "تعذر تحميل قائمة البانرات من الخادم."}
          </span>
          {bannersQuery.isError && (
            <button
              type="button"
              onClick={() => void bannersQuery.refetch()}
              className="px-4 py-1.5 rounded-xl bg-error text-on-error cursor-pointer"
            >
              إعادة المحاولة
            </button>
          )}
        </div>
      )}

      {/* Banners List / Skeleton / Empty */}
      {bannersQuery.isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-28 rounded-2xl bg-surface-container-low border border-surface-container-highest/40 animate-pulse"
            />
          ))}
        </div>
      ) : banners.length === 0 ? (
        <div className="p-12 rounded-2xl bg-surface-container-low border border-dashed border-surface-container-highest text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-surface-container-high flex items-center justify-center text-secondary">
            <span className="material-symbols-outlined text-[32px]">
              view_carousel
            </span>
          </div>
          <h3 className="font-bold text-title-md text-on-surface">
            لا توجد بانرات مضافة بعد
          </h3>
          <p className="text-body-sm text-secondary max-w-md mx-auto">
            عند عدم وجود بانرات نشطة، تعرض الصفحة الرئيسية صورة الهيرو الافتراضية
            تلقائياً.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {banners.map((banner, index) => (
            <div
              key={banner.id}
              className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-highest/50 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4 min-w-0">
                {/* Order Controls */}
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={index <= 0}
                    onClick={() => void handleMove(index, "up")}
                    aria-label="نقل لأعلى"
                    className="p-1 rounded-lg bg-surface-container text-secondary hover:text-on-surface disabled:opacity-30 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      arrow_upward
                    </span>
                  </button>
                  <span className="text-[11px] font-bold text-secondary">
                    #{index + 1}
                  </span>
                  <button
                    type="button"
                    disabled={index >= banners.length - 1}
                    onClick={() => void handleMove(index, "down")}
                    aria-label="نقل لأسفل"
                    className="p-1 rounded-lg bg-surface-container text-secondary hover:text-on-surface disabled:opacity-30 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      arrow_downward
                    </span>
                  </button>
                </div>

                {/* Thumbnail Preview */}
                <div className="w-36 h-20 rounded-xl overflow-hidden bg-surface-container-high border border-surface-container-highest shrink-0 flex items-center justify-center">
                  <SafeImage
                    src={resolveStoreAssetUrl(banner.imageDesktopUrl)}
                    alt={banner.altText || `بانر #${index + 1}`}
                    width={180}
                    height={100}
                    fallbackIcon="image"
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Info */}
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-body-md text-on-surface truncate">
                      {banner.altText || `بانر بدون نص بديل (#${index + 1})`}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        banner.isActive
                          ? "bg-tertiary/15 text-tertiary border border-tertiary/30"
                          : "bg-surface-container-highest text-secondary"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          banner.isActive ? "bg-tertiary" : "bg-secondary"
                        }`}
                      />
                      {banner.isActive ? "نشط" : "معطل"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-secondary">
                    <span className="material-symbols-outlined text-[15px]">
                      {banner.linkUrl ? "open_in_new" : "link_off"}
                    </span>
                    {banner.linkUrl ? (
                      <span
                        dir="ltr"
                        className="truncate max-w-xs text-primary-container"
                      >
                        {banner.linkUrl}
                      </span>
                    ) : (
                      <span>صورة فقط (بدون رابط)</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 shrink-0">
                <button
                  type="button"
                  role="switch"
                  aria-checked={banner.isActive}
                  title={banner.isActive ? "إيقاف البانر" : "تفعيل البانر"}
                  onClick={() => void handleToggleActive(banner)}
                  className={`w-11 h-6 rounded-full relative transition-colors cursor-pointer ${
                    banner.isActive
                      ? "bg-tertiary"
                      : "bg-surface-container-highest"
                  }`}
                >
                  <span
                    className={`absolute top-1 w-4 h-4 rounded-full bg-surface-container-lowest transition-all ${
                      banner.isActive ? "left-1" : "right-1"
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDrawerMode("edit");
                    setEditingBanner(banner);
                    setDrawerOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-surface-container-high hover:bg-surface-bright text-on-surface text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    edit
                  </span>
                  <span>تعديل</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDeletingBanner(banner)}
                  aria-label="حذف البانر"
                  className="p-2 rounded-xl bg-surface-container-high text-secondary hover:text-error cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[17px]">
                    delete
                  </span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {drawerOpen && (
        <BannerDrawer
          mode={drawerMode}
          initialBanner={editingBanner}
          onClose={() => setDrawerOpen(false)}
          onSaved={invalidateAllBannerQueries}
        />
      )}

      {deletingBanner && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-surface-container-low border border-surface-container-highest p-6 space-y-4 shadow-2xl">
            <h3 className="font-bold text-title-md text-on-surface">
              تأكيد حذف البانر
            </h3>
            <p className="text-body-sm text-secondary leading-relaxed">
              هل أنت متأكد من حذف هذا البانر نهائياً؟ سيتم حذف ملفات الصور
              المرتبطة به من الخادم.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeletingBanner(null)}
                className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-xl bg-error text-on-error text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {deleting ? "جاري الحذف..." : "حذف نهائي"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
