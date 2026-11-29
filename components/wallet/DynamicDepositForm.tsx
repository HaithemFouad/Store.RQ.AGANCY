"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ActiveDepositBlockerCard } from "@/components/wallet/ActiveDepositBlocker";
import { DepositAmountCalculator } from "@/components/wallet/DepositAmountCalculator";
import {
  DynamicFormField,
  type FormFieldValue,
} from "@/components/wallet/DynamicFormField";
import { PaymentInstructions } from "@/components/wallet/PaymentInstructions";
import { ReceiptUploader } from "@/components/wallet/ReceiptUploader";
import { USER_ROUTES } from "@/data/user-data";
import {
  DepositConflictError,
  submitCustomerDepositApi,
  uploadDepositReceiptApi,
  type CustomerDepositRequest,
} from "@/lib/api/customer-payment-methods";
import {
  getHistoricalReceiptRecords,
  submitCustomerDepositRequest,
  updateDepositVerificationReport,
} from "@/lib/data/wallet-finance";
import { calculateDepositSummary } from "@/lib/mock/payment-deposit";
import { runClientReceiptVerification } from "@/lib/receipt-verification";
import type {
  CustomerPaymentMethod,
  DynamicDepositFormField,
} from "@/lib/types/payment-deposit";

interface DynamicDepositFormProps {
  method: CustomerPaymentMethod;
}

export function DynamicDepositForm({ method }: DynamicDepositFormProps) {
  const router = useRouter();
  const storageKey = `rokn_deposit_draft_${method.slug}`;
  const [conflictDeposit, setConflictDeposit] =
    useState<CustomerDepositRequest | null>(null);

  const [amountValue, setAmountValue] = useState<string>(
    String(method.financialSettings.minAmount)
  );
  const [fieldValues, setFieldValues] = useState<
    Record<string, FormFieldValue>
  >(() => {
    const initial: Record<string, FormFieldValue> = {};
    for (const field of method.formSchema) {
      if (field.type === "checkbox") {
        initial[field.key] = false;
      } else if (field.type === "multi_select") {
        initial[field.key] = [];
      } else if (field.type === "radio" && field.options?.[0]) {
        initial[field.key] = field.options[0].value;
      } else {
        initial[field.key] = "";
      }
    }
    return initial;
  });

  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedRequestId, setSubmittedRequestId] = useState<string | null>(
    null
  );

  // Restore draft values from sessionStorage when navigating back/forth
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (!saved) return;
      const parsed = JSON.parse(saved) as {
        amount?: string;
        fields?: Record<string, string | boolean | string[]>;
      };
      if (parsed.amount) setAmountValue(parsed.amount);
      if (parsed.fields) {
        setFieldValues((prev) => ({ ...prev, ...parsed.fields }));
      }
    } catch {
      // Ignore storage errors
    }
  }, [storageKey]);

  // Persist draft values to sessionStorage
  useEffect(() => {
    try {
      const serializable: Record<string, string | boolean | string[]> = {};
      for (const [k, v] of Object.entries(fieldValues)) {
        if (typeof v === "string" || typeof v === "boolean" || Array.isArray(v)) {
          serializable[k] = v;
        }
      }
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({ amount: amountValue, fields: serializable })
      );
    } catch {
      // Ignore storage errors
    }
  }, [amountValue, fieldValues, storageKey]);

  const isFieldVisible = (field: DynamicDepositFormField): boolean => {
    if (!field.condition) return true;
    const depVal =
      field.condition.dependsOnFieldKey === "amount"
        ? parseFloat(amountValue) || 0
        : fieldValues[field.condition.dependsOnFieldKey];

    switch (field.condition.operator) {
      case "eq":
        return depVal === field.condition.value;
      case "gt":
        return Number(depVal) > Number(field.condition.value ?? 0);
      case "gte":
        return Number(depVal) >= Number(field.condition.value ?? 0);
      case "not_empty":
        return Boolean(depVal);
      default:
        return true;
    }
  };

  const sortedSections = useMemo(
    () =>
      [...method.formSections].sort(
        (a, b) => a.displayOrder - b.displayOrder
      ),
    [method.formSections]
  );

  const sortedFields = useMemo(
    () =>
      [...method.formSchema].sort((a, b) => a.displayOrder - b.displayOrder),
    [method.formSchema]
  );

  const handleFieldChange = (key: string, val: FormFieldValue) => {
    setFieldValues((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const validateForm = (): boolean => {
    const nextErrors: Record<string, string> = {};
    const numAmount = parseFloat(amountValue);
    const { minAmount, maxAmount, paymentCurrencySymbol } =
      method.financialSettings;

    if (!amountValue.trim() || Number.isNaN(numAmount) || numAmount <= 0) {
      nextErrors.amount = "يرجى إدخال مبلغ الإيداع المحول بشكل صحيح";
    } else if (numAmount < minAmount) {
      nextErrors.amount = `الحد الأدنى للإيداع عبر ${method.name} هو ${minAmount} ${paymentCurrencySymbol}`;
    } else if (numAmount > maxAmount) {
      nextErrors.amount = `الحد الأقصى للإيداع في العملية الواحدة هو ${maxAmount.toLocaleString("en-US")} ${paymentCurrencySymbol}`;
    }

    for (const field of sortedFields) {
      if (!isFieldVisible(field)) continue;
      const val = fieldValues[field.key];

      if (field.required) {
        if (field.type === "checkbox" && val !== true) {
          nextErrors[field.key] = "يجب الموافقة على هذا الإقرار للمتابعة";
          continue;
        }
        if (
          field.type === "multi_select" &&
          (!Array.isArray(val) || val.length === 0)
        ) {
          nextErrors[field.key] = `يرجى اختيار خيار واحد على الأقل في "${field.label}"`;
          continue;
        }
        if (
          (field.type === "image_upload" || field.type === "file_upload") &&
          !(val instanceof File)
        ) {
          nextErrors[field.key] = `يرجى إرفاق الملف المطلوب في "${field.label}"`;
          continue;
        }
        if (typeof val === "string" && !val.trim()) {
          nextErrors[field.key] = `حقل "${field.label}" مطلوب ولا يمكن تركه فارغاً`;
          continue;
        }
      }

      if (typeof val === "string" && val.trim()) {
        const clean = val.trim();
        if (
          field.validation?.minLength &&
          clean.length < field.validation.minLength
        ) {
          nextErrors[field.key] = `يجب ألا يقل الحقل عن ${field.validation.minLength} أحرف/أرقام`;
        }
        if (
          field.validation?.maxLength &&
          clean.length > field.validation.maxLength
        ) {
          nextErrors[field.key] = `يجب ألا يتجاوز الحقل ${field.validation.maxLength} حرفاً`;
        }
        if (field.validation?.pattern) {
          const regex = new RegExp(field.validation.pattern);
          if (!regex.test(clean)) {
            nextErrors[field.key] =
              field.validation.patternMessage ||
              `تنسيق القيمة المدخلة في "${field.label}" غير صحيح`;
          }
        }
      }
    }

    if (method.receiptUploadEnabled && !receiptFile) {
      nextErrors.receipt =
        "يرجى إرفاق صورة إيصال التحويل لتأكيد طلب شحن الرصيد";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (method.status === "disabled") return;
    if (!validateForm()) return;

    setSubmitting(true);
    const reqId = `DEP-2026-${Math.floor(100 + Math.random() * 899)}`;
    const numericAmt = parseFloat(amountValue) || 0;
    const calc = calculateDepositSummary(method, numericAmt);

    const refVal =
      String(
        fieldValues.reference_code ||
          fieldValues.tx_hash ||
          fieldValues.instapay_ref ||
          fieldValues.order_id ||
          "—"
      ).trim() || "—";

    const fallbackSenderField = method.formSchema.find(
      (f) =>
        f.type === "phone" ||
        f.key.toLowerCase().includes("sender") ||
        f.label.includes("المحول")
    );
    const senderVal = String(
      fieldValues.sender_phone ||
        fieldValues.sender_number ||
        fieldValues.sender_account ||
        fieldValues.sender_ipa ||
        fieldValues.sender_ipa_or_name ||
        fieldValues.sender_full_name ||
        fieldValues.phone ||
        (fallbackSenderField ? fieldValues[fallbackSenderField.key] : "") ||
        ""
    ).trim();

    let serverDepositId = reqId;
    let serverDepositNumber: string | null = null;
    try {
      let uploadedReceiptUrl: string | undefined;
      if (receiptFile) {
        uploadedReceiptUrl = await uploadDepositReceiptApi(receiptFile);
      }
      const apiRes = await submitCustomerDepositApi({
        amount: calc.creditedStoreBalance,
        paymentMethod: method.name,
        senderNumber: senderVal || undefined,
        transactionReference:
          refVal !== "—" && refVal.trim() ? refVal.trim() : undefined,
        receiptUrl: uploadedReceiptUrl,
        internalNotes:
          typeof fieldValues.client_notes === "string" &&
          fieldValues.client_notes.trim()
            ? fieldValues.client_notes.trim()
            : undefined,
      });
      serverDepositId = apiRes.id;
      serverDepositNumber = apiRes.depositNumber ?? null;
    } catch (err) {
      setSubmitting(false);
      if (err instanceof DepositConflictError && err.activeDeposit) {
        setConflictDeposit(err.activeDeposit);
        return;
      }
      setErrors({
        amount:
          err instanceof Error ? err.message : "تعذر إرسال طلب الإيداع للخادم.",
      });
      return;
    }

    const createdDeposit = submitCustomerDepositRequest({
      id: serverDepositId,
      amount: calc.creditedStoreBalance,
      paymentAmount: calc.validAmount,
      paymentCurrency: method.financialSettings.paymentCurrency,
      paymentMethod: method.name,
      reference: refVal,
      senderAccount: senderVal || undefined,
      recipientAccount: method.transferDetails[0]?.value,
      note:
        typeof fieldValues.client_notes === "string"
          ? fieldValues.client_notes
          : undefined,
    });

    if (receiptFile) {
      try {
        const arrayBuf = await receiptFile.arrayBuffer();
        const bytes = new Uint8Array(arrayBuf);
        const previewDataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => reject(new Error("File read failed"));
          reader.readAsDataURL(receiptFile);
        });
        const ext = receiptFile.name.includes(".")
          ? `.${receiptFile.name.split(".").pop()!.toLowerCase()}`
          : ".png";

        const verification = runClientReceiptVerification({
          bytes,
          mimeType: receiptFile.type || "image/png",
          extension: ext,
          width: 720,
          height: 1280,
          historicalRecords: getHistoricalReceiptRecords(),
          context: {
            depositId: createdDeposit.id,
            expectedAmount: calc.validAmount,
            expectedCurrency: method.financialSettings.paymentCurrency,
            expectedReference: refVal !== "—" ? refVal : undefined,
            paymentMethod: method.name,
          },
        });
        updateDepositVerificationReport(
          createdDeposit.id,
          verification,
          previewDataUrl
        );
      } catch {
        // Fallback if client file reading fails
      }
    }

    setSubmitting(false);
    setSubmittedRequestId(`#${serverDepositNumber || createdDeposit.id}`);
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      // Ignore
    }
    router.push(`/deposit/${serverDepositId}`);
  };

  if (conflictDeposit) {
    return <ActiveDepositBlockerCard deposit={conflictDeposit} />;
  }

  const numericAmount = parseFloat(amountValue) || 0;
  const summary = calculateDepositSummary(method, numericAmount);

  if (method.status === "disabled") {
    return (
      <div className="rounded-3xl bg-surface-container-lowest/95 border border-error/40 p-6 md:p-8 text-center space-y-4 shadow-xl">
        <div className="w-16 h-16 rounded-2xl bg-error-container/30 text-error flex items-center justify-center mx-auto">
          <span className="material-symbols-outlined text-[36px]">
            pause_circle
          </span>
        </div>
        <h2 className="font-headline-lg text-lg md:text-xl font-bold text-on-surface">
          بوابة الدفع ({method.name}) متوقفة مؤقتاً للصيانة
        </h2>
        <p className="text-xs md:text-sm text-on-surface-variant max-w-lg mx-auto leading-relaxed">
          لا يمكن استقبال طلبات إيداع جديدة عبر هذه الوسيلة في الوقت الحالي.
          يرجى العودة واختيار وسيلة دفع أخرى نشطة لإتمام شحن محفظتك فوراً.
        </p>
        <Link
          href={USER_ROUTES.charge}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-surface-container-lowest font-headline-md text-xs font-extrabold"
        >
          <span className="material-symbols-outlined text-[18px]">
            arrow_forward
          </span>
          <span>اختيار وسيلة دفع أخرى</span>
        </Link>
      </div>
    );
  }

  return (
    <>
      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-3xl bg-[#09081b] border border-secondary-container/45 p-5 md:p-7 space-y-6 shadow-2xl"
      >
        {/* Form Title Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-secondary-container/25 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-secondary-container/50 border border-secondary/35 flex items-center justify-center text-secondary">
              <span className="material-symbols-outlined text-[22px]">
                dynamic_form
              </span>
            </div>
            <div>
              <h2 className="font-headline-md text-base md:text-lg font-extrabold text-on-surface">
                نموذج تأكيد الإيداع ({method.name})
              </h2>
              <p className="text-[11px] text-on-surface-variant">
                أدخل المبلغ الذي حولته وبيانات العملية المرجعية ليتم قيد الرصيد
                في حسابك
              </p>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-full bg-surface-container-high text-on-surface-variant text-[10px] font-bold">
            حقول مؤمنة SSL
          </span>
        </div>

        {/* Before-Form Administrator Instructions */}
        <PaymentInstructions
          notes={method.instructions}
          position="before_form"
        />

        {/* Deposit Amount & Live Store Credit Calculator */}
        <DepositAmountCalculator
          method={method}
          amountValue={amountValue}
          onAmountChange={(val) => {
            setAmountValue(val);
            if (errors.amount) {
              setErrors((prev) => {
                const next = { ...prev };
                delete next.amount;
                return next;
              });
            }
          }}
          error={errors.amount}
        />

        {/* Dynamic Grouped Form Sections */}
        {sortedSections.map((section) => {
          const sectionFields = sortedFields.filter(
            (f) => f.sectionId === section.id && isFieldVisible(f)
          );
          if (sectionFields.length === 0) return null;

          return (
            <div
              key={section.id}
              className="space-y-4 pt-2 border-t border-secondary-container/25"
            >
              <div className="flex items-center gap-2">
                {section.icon && (
                  <span className="material-symbols-outlined text-primary-container text-[19px]">
                    {section.icon}
                  </span>
                )}
                <div>
                  <h3 className="font-headline-md text-xs md:text-sm font-bold text-on-surface">
                    {section.title}
                  </h3>
                  {section.description && (
                    <p className="text-[11px] text-on-surface-variant">
                      {section.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {sectionFields.map((field) => (
                  <DynamicFormField
                    key={field.id}
                    field={field}
                    value={fieldValues[field.key]}
                    onChange={(val) => handleFieldChange(field.key, val)}
                    error={errors[field.key]}
                  />
                ))}
              </div>
            </div>
          );
        })}

        {/* Receipt Upload Section */}
        {method.receiptUploadEnabled && (
          <div className="pt-2 border-t border-secondary-container/25">
            <ReceiptUploader
              file={receiptFile}
              onFileChange={(file) => {
                setReceiptFile(file);
                if (errors.receipt) {
                  setErrors((prev) => {
                    const next = { ...prev };
                    delete next.receipt;
                    return next;
                  });
                }
              }}
              error={errors.receipt}
            />
          </div>
        )}

        {/* Prominent Purple Submit Button (matching visual reference direction & Rokn Store identity) */}
        <div className="pt-2 space-y-2.5">
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-4 px-6 rounded-2xl bg-gradient-to-l from-[#7c3aed] via-[#6d28d9] to-[#5b21b6] hover:brightness-110 text-white font-headline-md text-sm md:text-base font-extrabold flex items-center justify-center gap-2.5 shadow-[0_8px_30px_rgba(124,58,237,0.45)] border border-secondary/35 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
          >
            <span
              className={`material-symbols-outlined text-[22px] ${
                submitting ? "animate-spin" : ""
              }`}
            >
              {submitting ? "progress_activity" : "send"}
            </span>
            <span>
              {submitting ? "جاري إرسال طلب الإيداع..." : "إرسال طلب الإيداع"}
            </span>
          </button>

          <p className="text-[11px] text-center text-on-surface-variant">
            بإرسال هذا الطلب، سيتم مراجعة التحويل وإضافة{" "}
            <strong className="text-tertiary" dir="ltr">
              {summary.creditedStoreBalance.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              {method.financialSettings.storeCurrencySymbol}
            </strong>{" "}
            إلى محفظتك في ركن روقان ستور.
          </p>
        </div>
      </form>

      {/* Submission Confirmation Modal */}
      {submittedRequestId && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-surface-container border border-primary-container/40 rounded-3xl max-w-md w-full p-6 text-center space-y-4 shadow-2xl">
            <div className="w-16 h-16 rounded-full bg-tertiary-container/20 border border-tertiary text-tertiary flex items-center justify-center mx-auto shadow-[0_0_25px_rgba(0,201,120,0.3)]">
              <span className="material-symbols-outlined text-[36px]">
                check_circle
              </span>
            </div>
            <h3 className="font-headline-lg text-lg font-extrabold text-on-surface">
              تم إرسال طلب الإيداع بنجاح!
            </h3>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              تم تسجيل طلب الإيداع عبر{" "}
              <strong className="text-on-surface">{method.name}</strong> وسيتم
              إضافة{" "}
              <strong className="text-tertiary" dir="ltr">
                {summary.creditedStoreBalance.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{" "}
                {method.financialSettings.storeCurrencySymbol}
              </strong>{" "}
              إلى محفظتك فور مطابقة الإيصال.
            </p>
            <div className="bg-surface p-3 rounded-xl border border-secondary-container/30 text-xs flex items-center justify-between">
              <span className="text-on-surface-variant">رقم طلب الإيداع:</span>
              <span
                className="font-mono font-bold text-primary-container"
                dir="ltr"
              >
                {submittedRequestId}
              </span>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Link
                href={USER_ROUTES.chargeHistory}
                className="flex-1 py-3 rounded-xl bg-primary-container text-surface-container-lowest font-headline-md font-bold text-xs hover:brightness-110 transition-all"
              >
                متابعة سجل الإيداعات
              </Link>
              <button
                type="button"
                onClick={() => setSubmittedRequestId(null)}
                className="flex-1 py-3 rounded-xl bg-surface-container-high text-on-surface font-headline-md font-bold text-xs hover:bg-surface-bright transition-all cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
