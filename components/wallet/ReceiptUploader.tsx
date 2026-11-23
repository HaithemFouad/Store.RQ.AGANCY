"use client";

import type { ChangeEvent } from "react";
import { useEffect, useState } from "react";
import { SafeImage } from "@/components/store/SafeImage";

interface ReceiptUploaderProps {
  file: File | null;
  onFileChange: (file: File | null) => void;
  allowedExtensions?: string[];
  maxFileSizeMb?: number;
  required?: boolean;
  error?: string;
}

export function ReceiptUploader({
  file,
  onFileChange,
  allowedExtensions = ["JPG", "PNG", "WEBP", "PDF"],
  maxFileSizeMb = 5,
  required = true,
  error,
}: ReceiptUploaderProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) {
      setPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  const handleSelectFile = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    const maxBytes = maxFileSizeMb * 1024 * 1024;
    if (selected.size > maxBytes) {
      setLocalError(
        `حجم الملف يتجاوز الحد الأقصى المسموح به (${maxFileSizeMb} ميجابايت)`
      );
      onFileChange(null);
      return;
    }

    const ext = selected.name.split(".").pop()?.toUpperCase() || "";
    const normalizedAllowed = allowedExtensions.map((x) => x.toUpperCase());
    if (
      normalizedAllowed.length > 0 &&
      !normalizedAllowed.includes(ext) &&
      !(ext === "JPEG" && normalizedAllowed.includes("JPG"))
    ) {
      setLocalError(
        `نوع الملف غير مدعوم. الصيغ المسموحة: ${allowedExtensions.join(", ")}`
      );
      onFileChange(null);
      return;
    }

    setLocalError(null);
    onFileChange(selected);
  };

  const displayError = error || localError;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label
          htmlFor="deposit-receipt-upload"
          className="text-xs md:text-sm font-bold text-on-surface flex items-center gap-1"
        >
          <span>صورة إيصال التحويل / إشعار العملية</span>
          {required ? (
            <span className="text-error">*</span>
          ) : (
            <span className="text-on-surface-variant font-normal text-xs">
              (اختياري)
            </span>
          )}
        </label>
        <span className="text-[11px] text-on-surface-variant">
          بحد أقصى {maxFileSizeMb}MB ({allowedExtensions.join(", ")})
        </span>
      </div>

      {!file ? (
        <label
          htmlFor="deposit-receipt-upload"
          className={`w-full rounded-2xl border-2 border-dashed p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
            displayError
              ? "border-error bg-error-container/10"
              : "border-secondary-container/50 hover:border-primary-container bg-[#0c0a24]/90 hover:bg-surface-container-low"
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-primary-container/15 text-primary-container flex items-center justify-center mb-2">
            <span className="material-symbols-outlined text-[28px]">
              cloud_upload
            </span>
          </div>
          <span className="text-xs md:text-sm font-bold text-on-surface">
            اضغط لاختيار صورة إيصال التحويل من جهازك
          </span>
          <span className="text-[11px] text-on-surface-variant mt-1">
            يرجى إرفاق لقطة شاشة واضحة يظهر بها المبلغ ورقم العملية المرجعي
          </span>
          <input
            id="deposit-receipt-upload"
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf,image/*"
            onChange={handleSelectFile}
            className="hidden"
          />
        </label>
      ) : (
        <div className="rounded-2xl border border-tertiary/40 bg-tertiary-container/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              {previewUrl ? (
                <div className="w-14 h-14 rounded-xl overflow-hidden border border-tertiary/40 shrink-0 flex items-center justify-center bg-tertiary-container/20">
                  <SafeImage
                    src={previewUrl}
                    alt="معاينة إيصال التحويل"
                    width={56}
                    height={56}
                    fallbackIcon="description"
                    iconClassName="material-symbols-outlined text-[24px] text-tertiary"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-12 h-12 rounded-xl bg-tertiary-container/20 text-tertiary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[24px]">
                    description
                  </span>
                </div>
              )}

              <div className="min-w-0">
                <p className="text-xs font-bold text-on-surface truncate">
                  {file.name}
                </p>
                <p className="text-[11px] text-tertiary mt-0.5">
                  تم إرفاق الإيصال بنجاح •{" "}
                  {(file.size / (1024 * 1024)).toFixed(2)} MB
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label
                htmlFor="deposit-receipt-replace"
                className="px-3 py-1.5 rounded-xl bg-surface-container-high hover:bg-surface-bright text-on-surface text-xs font-bold cursor-pointer transition-colors"
              >
                تغيير الملف
                <input
                  id="deposit-receipt-replace"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf,image/*"
                  onChange={handleSelectFile}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => onFileChange(null)}
                className="px-3 py-1.5 rounded-xl bg-error-container/30 hover:bg-error-container/50 text-error text-xs font-bold cursor-pointer transition-colors"
              >
                حذف
              </button>
            </div>
          </div>
        </div>
      )}

      {displayError && (
        <p className="text-xs text-error font-semibold flex items-center gap-1">
          <span className="material-symbols-outlined text-[15px]">error</span>
          <span>{displayError}</span>
        </p>
      )}
    </div>
  );
}
