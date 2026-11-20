"use client";

import { useState } from "react";
import {
  containsSensitiveFieldKeyword,
  createFieldFromPreset,
  PRODUCT_FIELD_PRESETS,
} from "@/lib/mock/admin-store";
import type { ProductField, ProductFieldKind } from "@/lib/types/admin-store";

interface FieldBuilderProps {
  fields: ProductField[];
  onChange: (nextFields: ProductField[]) => void;
}

const FIELD_KIND_LABELS: Record<ProductFieldKind, string> = {
  player_id: "معرف اللاعب (Player ID)",
  user_id: "معرف المستخدم (User ID)",
  egypt_phone: "رقم هاتف مصري (+20)",
  email: "بريد إلكتروني",
  quantity: "كمية",
  amount: "مبلغ",
  notes: "ملاحظات",
  text: "نص حر",
  number: "أرقام فقط",
  select: "قائمة اختيارات (Select)",
};

export function FieldBuilder({ fields, onChange }: FieldBuilderProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    fields[0]?.id ?? null
  );
  const [securityError, setSecurityError] = useState<string | null>(null);

  const sortedFields = fields.slice().sort((a, b) => a.order - b.order);

  const normalizeOrder = (list: ProductField[]) =>
    list.map((f, idx) => ({ ...f, order: idx + 1 }));

  const handleAddPreset = (kind: ProductFieldKind) => {
    const newField = createFieldFromPreset(kind, sortedFields.length + 1);
    const next = normalizeOrder([...sortedFields, newField]);
    onChange(next);
    setExpandedId(newField.id);
    setSecurityError(null);
  };

  const handleUpdateField = (
    id: string,
    patch: Partial<ProductField>
  ) => {
    if (patch.label !== undefined) {
      const blockedReason = containsSensitiveFieldKeyword(patch.label);
      if (blockedReason) {
        setSecurityError(blockedReason);
        return;
      }
      setSecurityError(null);
    }
    onChange(
      sortedFields.map((f) => (f.id === id ? { ...f, ...patch } : f))
    );
  };

  const handleMove = (index: number, direction: "up" | "down") => {
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= sortedFields.length) return;
    const copy = [...sortedFields];
    const [item] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, item);
    onChange(normalizeOrder(copy));
  };

  const handleRemove = (id: string) => {
    const next = normalizeOrder(sortedFields.filter((f) => f.id !== id));
    onChange(next);
    if (expandedId === id) {
      setExpandedId(next[0]?.id ?? null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Quick Presets Bar */}
      <div className="p-4 rounded-2xl bg-surface-container border border-surface-container-highest/60 space-y-3">
        <p className="text-label-md font-bold text-on-surface">
          إضافة خانة سريعة من القوالب الجاهزة:
        </p>
        <div className="flex flex-wrap gap-2">
          {PRODUCT_FIELD_PRESETS.map((preset) => (
            <button
              key={preset.kind}
              type="button"
              onClick={() => handleAddPreset(preset.kind)}
              className="px-3 py-1.5 rounded-xl bg-surface-container-high hover:bg-surface-bright text-on-surface text-label-md font-bold border border-surface-container-highest transition-colors cursor-pointer"
            >
              {preset.presetLabel}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleAddPreset("text")}
            className="px-3 py-1.5 rounded-xl bg-primary-container text-on-primary text-label-md font-bold hover:brightness-105 transition-all cursor-pointer"
          >
            + إضافة خانة مخصصة
          </button>
        </div>
      </div>

      {/* Security Validation Error */}
      {securityError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-error-container/40 border border-error/50 text-error text-body-sm font-bold flex items-start gap-2"
        >
          <span className="material-symbols-outlined text-[20px] shrink-0">
            gpp_bad
          </span>
          <span>{securityError}</span>
        </div>
      )}

      {/* Fields List */}
      {sortedFields.length === 0 ? (
        <div className="p-8 rounded-2xl bg-surface-container border border-dashed border-surface-container-highest text-center space-y-2">
          <span className="material-symbols-outlined text-secondary text-[32px]">
            input
          </span>
          <p className="font-bold text-body-md text-on-surface">
            لا توجد خانات مضافة لهذا المنتج حالياً
          </p>
          <p className="text-body-sm text-secondary">
            اضغط على أي قالب جاهز بالأعلى أو أضف خانة مخصصة لبناء نموذج الشراء.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedFields.map((field, idx) => {
            const isExpanded = expandedId === field.id;
            return (
              <div
                key={field.id}
                className={`rounded-2xl bg-surface-container border transition-colors ${
                  isExpanded
                    ? "border-primary-container/60"
                    : "border-surface-container-highest/60"
                }`}
              >
                {/* Header Row */}
                <div className="p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="material-symbols-outlined text-secondary text-[18px] cursor-grab"
                      aria-hidden="true"
                    >
                      drag_indicator
                    </span>
                    <span className="w-6 h-6 rounded-lg bg-primary-container/20 text-primary-container text-label-sm font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : field.id)
                      }
                      className="text-right min-w-0 cursor-pointer"
                    >
                      <p className="font-bold text-body-md text-on-surface truncate">
                        {field.label || "خانة مخصصة"}
                      </p>
                      <p className="text-[11px] text-secondary truncate">
                        النوع: {FIELD_KIND_LABELS[field.kind]}
                      </p>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        field.required
                          ? "bg-error-container/40 text-error"
                          : "bg-surface-container-high text-secondary"
                      }`}
                    >
                      {field.required ? "مطلوب إجباري" : "اختياري"}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleMove(idx, "up")}
                      disabled={idx === 0}
                      aria-label="تحريك لأعلى"
                      className="p-1.5 rounded-lg bg-surface-container-high text-secondary hover:text-on-surface disabled:opacity-30 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        arrow_upward
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(idx, "down")}
                      disabled={idx === sortedFields.length - 1}
                      aria-label="تحريك لأسفل"
                      className="p-1.5 rounded-lg bg-surface-container-high text-secondary hover:text-on-surface disabled:opacity-30 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        arrow_downward
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : field.id)
                      }
                      aria-label="تعديل الخانة"
                      className="p-1.5 rounded-lg bg-surface-container-high text-secondary hover:text-primary-container cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        {isExpanded ? "expand_less" : "edit"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemove(field.id)}
                      aria-label="حذف الخانة"
                      className="p-1.5 rounded-lg bg-surface-container-high text-secondary hover:text-error cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        delete
                      </span>
                    </button>
                  </div>
                </div>

                {/* Expanded Editor */}
                {isExpanded && (
                  <div className="p-4 pt-2 border-t border-surface-container-highest/50 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-secondary mb-1">
                        الاسم الظاهر للعميل (Label)
                      </label>
                      <input
                        type="text"
                        value={field.label}
                        onChange={(e) =>
                          handleUpdateField(field.id, { label: e.target.value })
                        }
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface text-body-sm border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-secondary mb-1">
                        النص التوضيحي داخل الخانة (Placeholder)
                      </label>
                      <input
                        type="text"
                        value={field.placeholder}
                        onChange={(e) =>
                          handleUpdateField(field.id, {
                            placeholder: e.target.value,
                          })
                        }
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface text-body-sm border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-secondary mb-1">
                        نوع الخانة
                      </label>
                      <select
                        value={field.kind}
                        onChange={(e) =>
                          handleUpdateField(field.id, {
                            kind: e.target.value as ProductFieldKind,
                          })
                        }
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface text-body-sm border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container"
                      >
                        {Object.entries(FIELD_KIND_LABELS).map(([k, lbl]) => (
                          <option key={k} value={k}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-surface-container-low border border-surface-container-highest">
                      <div>
                        <p className="text-[12px] font-bold text-on-surface">
                          حقل إجباري (Required)
                        </p>
                        <p className="text-[10px] text-secondary">
                          لا يمكن إتمام الطلب بدونه
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={field.required}
                        onClick={() =>
                          handleUpdateField(field.id, {
                            required: !field.required,
                          })
                        }
                        className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${
                          field.required
                            ? "bg-primary-container"
                            : "bg-surface-container-highest"
                        }`}
                      >
                        <span
                          className={`absolute top-1 w-4 h-4 rounded-full bg-surface-container-lowest transition-all ${
                            field.required ? "left-1" : "right-1"
                          }`}
                        />
                      </button>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-secondary mb-1">
                        الحد الأدنى (Min)
                      </label>
                      <input
                        type="number"
                        value={field.min ?? ""}
                        onChange={(e) =>
                          handleUpdateField(field.id, {
                            min:
                              e.target.value === ""
                                ? undefined
                                : Number(e.target.value),
                          })
                        }
                        placeholder="اختياري"
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface text-body-sm border border-surface-container-highest focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-secondary mb-1">
                        الحد الأقصى (Max)
                      </label>
                      <input
                        type="number"
                        value={field.max ?? ""}
                        onChange={(e) =>
                          handleUpdateField(field.id, {
                            max:
                              e.target.value === ""
                                ? undefined
                                : Number(e.target.value),
                          })
                        }
                        placeholder="اختياري"
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface text-body-sm border border-surface-container-highest focus:outline-none"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-bold text-secondary mb-1">
                        نمط التحقق (Regex Validation Pattern - اختياري)
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={field.validationPattern ?? ""}
                        onChange={(e) =>
                          handleUpdateField(field.id, {
                            validationPattern: e.target.value || undefined,
                          })
                        }
                        placeholder="مثال: ^[0-9]{8,12}$"
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface text-body-sm border border-surface-container-highest focus:outline-none"
                      />
                    </div>

                    {field.kind === "select" && (
                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-bold text-secondary mb-1">
                          خيارات القائمة (افصل بين كل خيار بفاصلة ,)
                        </label>
                        <input
                          type="text"
                          value={(field.options ?? []).join("، ")}
                          onChange={(e) =>
                            handleUpdateField(field.id, {
                              options: e.target.value
                                .split(/[,،]/)
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                          placeholder="خيار 1، خيار 2، خيار 3"
                          className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface text-body-sm border border-surface-container-highest focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Mandatory Security Warning Banner */}
      <div className="p-4 rounded-2xl bg-error-container/20 border border-error/30 flex items-start gap-3">
        <span className="material-symbols-outlined text-error text-[22px] shrink-0">
          verified_user
        </span>
        <div>
          <p className="font-bold text-body-md text-error">
            تنبيه أمني إداري صارم: لا تطلب كلمات سر الحسابات أو بيانات بطاقات بنكية
          </p>
          <p className="text-body-sm text-on-surface-variant mt-0.5">
            يُمنع نهائياً إضافة أي حقل يطلب كلمة المرور أو بيانات تسجيل الدخول الحساسة أو أرقام البطاقات البنكية لضمان الامتثال وسياسات حماية المستخدمين.
          </p>
        </div>
      </div>
    </div>
  );
}
