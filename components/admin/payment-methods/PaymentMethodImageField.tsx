"use client";

import { useEffect, useRef, useState } from "react";
import { validatePaymentMethodImageFile } from "@/lib/api/admin-payment-methods";

interface PaymentMethodImageFieldProps {
  currentImageUrl?: string | null;
  selectedFile: File | null;
  removedCurrent: boolean;
  onSelectFile: (file: File | null) => void;
  onRemoveImage: () => void;
  fallbackIcon?: string;
  disabled?: boolean;
}

export function PaymentMethodImageField({
  currentImageUrl,
  selectedFile,
  removedCurrent,
  onSelectFile,
  onRemoveImage,
  fallbackIcon = "payments",
  disabled = false,
}: PaymentMethodImageFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedFile]);

  const effectivePreviewUrl =
    previewObjectUrl ?? (!removedCurrent ? currentImageUrl || null : null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const validationError = validatePaymentMethodImageFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    onSelectFile(file);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="font-label-sm text-label-sm text-on-surface-variant block">
          صورة طريقة الدفع (اختياري)
        </label>
        <span className="text-[10px] text-on-surface-variant/80">
          PNG, JPG, JPEG, WEBP · حد أقصى 2MB
        </span>
      </div>

      <div className="p-3 rounded-2xl bg-surface-container-high/70 border border-surface-container-highest flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-surface-container border border-surface-container-highest flex items-center justify-center overflow-hidden shrink-0">
            {effectivePreviewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={effectivePreviewUrl}
                alt="معاينة صورة طريقة الدفع"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="material-symbols-outlined text-[26px] text-primary-container">
                {fallbackIcon}
              </span>
            )}
          </div>

          <div className="min-w-0">
            <p className="font-label-md text-xs font-bold text-on-surface truncate">
              {selectedFile
                ? selectedFile.name
                : effectivePreviewUrl
                  ? "الصورة الحالية لطريقة الدفع"
                  : "لم يتم اختيار صورة (يظهر الشعار الافتراضي)"}
            </p>
            <p className="text-[11px] text-on-surface-variant mt-0.5">
              {selectedFile
                ? `${(selectedFile.size / 1024).toFixed(1)} KB`
                : "تظهر في لوحة الإدارة وواجهة اختيار الدفع للعميل"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
            onChange={handleFileChange}
            disabled={disabled}
            className="hidden"
          />
          <button
            type="button"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className="px-3 py-1.5 rounded-xl bg-primary-container text-on-primary-container font-label-sm text-xs font-bold hover:brightness-105 cursor-pointer disabled:opacity-50"
          >
            {effectivePreviewUrl ? "استبدال" : "اختيار صورة"}
          </button>
          {effectivePreviewUrl && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setError(null);
                onRemoveImage();
              }}
              className="px-2.5 py-1.5 rounded-xl bg-error-container/25 text-error font-label-sm text-xs font-bold hover:bg-error-container/40 cursor-pointer disabled:opacity-50"
            >
              حذف
            </button>
          )}
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="text-xs font-bold text-error flex items-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[15px]">error</span>
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
