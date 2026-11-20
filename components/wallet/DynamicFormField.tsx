"use client";

import type { ChangeEvent } from "react";
import type { DynamicDepositFormField } from "@/lib/types/payment-deposit";

export type FormFieldValue = string | boolean | string[] | File | null;

interface DynamicFormFieldProps {
  field: DynamicDepositFormField;
  value: FormFieldValue;
  onChange: (value: FormFieldValue) => void;
  error?: string;
}

export function DynamicFormField({
  field,
  value,
  onChange,
  error,
}: DynamicFormFieldProps) {
  const inputBaseClass = `w-full rounded-2xl bg-[#0c0a24] border px-4 py-3 text-xs md:text-sm font-medium text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none transition-all ${
    error
      ? "border-error focus:ring-2 focus:ring-error/30"
      : "border-secondary-container/45 focus:border-primary-container focus:ring-2 focus:ring-primary-container/25"
  }`;

  const renderControl = () => {
    switch (field.type) {
      case "long_text":
        return (
          <textarea
            id={field.id}
            rows={3}
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder={field.placeholder}
            aria-invalid={Boolean(error)}
            className={`${inputBaseClass} resize-none`}
          />
        );

      case "dropdown":
        return (
          <select
            id={field.id}
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            aria-invalid={Boolean(error)}
            className={`${inputBaseClass} cursor-pointer`}
          >
            <option value="">
              {field.placeholder || `اختر ${field.label}...`}
            </option>
            {(field.options ?? []).map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-surface">
                {opt.label}
              </option>
            ))}
          </select>
        );

      case "multi_select": {
        const selectedArr = Array.isArray(value) ? value : [];
        return (
          <div className="flex flex-wrap gap-2">
            {(field.options ?? []).map((opt) => {
              const active = selectedArr.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    const next = active
                      ? selectedArr.filter((v) => v !== opt.value)
                      : [...selectedArr, opt.value];
                    onChange(next);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    active
                      ? "bg-primary-container text-surface-container-lowest border-primary-container"
                      : "bg-[#0c0a24] text-on-surface-variant border-secondary-container/40 hover:text-on-surface"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        );
      }

      case "radio":
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(field.options ?? []).map((opt) => {
              const active = value === opt.value;
              return (
                <label
                  key={opt.value}
                  className={`flex items-center gap-2.5 p-3 rounded-2xl border cursor-pointer transition-all ${
                    active
                      ? "bg-primary-container/15 border-primary-container text-on-surface font-bold"
                      : "bg-[#0c0a24] border-secondary-container/40 text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  <input
                    type="radio"
                    name={field.key}
                    value={opt.value}
                    checked={active}
                    onChange={() => onChange(opt.value)}
                    className="accent-primary-container w-4 h-4"
                  />
                  <span className="text-xs">{opt.label}</span>
                </label>
              );
            })}
          </div>
        );

      case "checkbox":
        return (
          <label
            htmlFor={field.id}
            className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition-all ${
              value === true
                ? "bg-primary-container/10 border-primary-container/50 text-on-surface"
                : "bg-[#0c0a24] border-secondary-container/40 text-on-surface-variant"
            }`}
          >
            <input
              id={field.id}
              type="checkbox"
              checked={value === true}
              onChange={(e) => onChange(e.target.checked)}
              className="accent-primary-container w-4 h-4 mt-0.5 shrink-0 cursor-pointer"
            />
            <span className="text-xs font-semibold leading-relaxed">
              {field.label}
              {field.required && <span className="text-error mr-1">*</span>}
            </span>
          </label>
        );

      case "image_upload":
      case "file_upload": {
        const currentFile = value instanceof File ? value : null;
        return (
          <div className="space-y-2">
            <label
              htmlFor={field.id}
              className="w-full rounded-2xl border border-dashed border-secondary-container/50 hover:border-primary-container bg-[#0c0a24] p-4 flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="material-symbols-outlined text-primary-container text-[22px]">
                  {field.type === "image_upload" ? "image" : "attach_file"}
                </span>
                <span className="text-xs text-on-surface truncate">
                  {currentFile
                    ? currentFile.name
                    : field.placeholder || "اضغط لاختيار الملف..."}
                </span>
              </div>
              <span className="px-3 py-1 rounded-xl bg-surface-container-high text-xs font-bold text-on-surface shrink-0">
                تصفح
              </span>
              <input
                id={field.id}
                type="file"
                accept={
                  field.type === "image_upload"
                    ? "image/*"
                    : ".pdf,.jpg,.jpeg,.png,.doc,.docx"
                }
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  onChange(e.target.files?.[0] ?? null)
                }
                className="hidden"
              />
            </label>
          </div>
        );
      }

      case "number":
      case "amount":
        return (
          <input
            id={field.id}
            type="number"
            inputMode="decimal"
            min={field.validation?.min}
            max={field.validation?.max}
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder={field.placeholder}
            aria-invalid={Boolean(error)}
            className={inputBaseClass}
          />
        );

      case "phone":
        return (
          <input
            id={field.id}
            type="tel"
            dir="ltr"
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder={field.placeholder || "010xxxxxxxx"}
            aria-invalid={Boolean(error)}
            className={`${inputBaseClass} text-right font-mono`}
          />
        );

      case "email":
        return (
          <input
            id={field.id}
            type="email"
            dir="ltr"
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder={field.placeholder || "name@example.com"}
            aria-invalid={Boolean(error)}
            className={`${inputBaseClass} text-right`}
          />
        );

      case "url":
        return (
          <input
            id={field.id}
            type="url"
            dir="ltr"
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder={field.placeholder || "https://..."}
            aria-invalid={Boolean(error)}
            className={`${inputBaseClass} text-right`}
          />
        );

      case "date":
        return (
          <input
            id={field.id}
            type="date"
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            aria-invalid={Boolean(error)}
            className={inputBaseClass}
          />
        );

      case "short_text":
      default:
        return (
          <input
            id={field.id}
            type="text"
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder={field.placeholder}
            aria-invalid={Boolean(error)}
            className={inputBaseClass}
          />
        );
    }
  };

  return (
    <div
      className={
        field.width === "half" ? "col-span-1" : "col-span-1 sm:col-span-2"
      }
    >
      {field.type !== "checkbox" && (
        <label
          htmlFor={field.id}
          className="block text-xs font-bold text-on-surface mb-1.5"
        >
          <span>{field.label}</span>
          {field.required && <span className="text-error mr-1">*</span>}
        </label>
      )}

      {renderControl()}

      {field.helperText && !error && (
        <p className="mt-1 text-[11px] text-on-surface-variant">
          {field.helperText}
        </p>
      )}

      {error && (
        <p className="mt-1.5 text-xs text-error font-semibold flex items-center gap-1">
          <span className="material-symbols-outlined text-[15px]">error</span>
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
