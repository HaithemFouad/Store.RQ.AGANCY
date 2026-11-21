import { adminFetch, parseApiErrorMessage } from "@/lib/api/admin-client";
import type { PaymentMethodConfig } from "@/lib/types/admin-payment-methods";

export interface UploadPaymentMethodImageResult {
  imageUrl: string;
  imageKey: string;
}

export class AdminPaymentMethodsApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AdminPaymentMethodsApiError";
    this.statusCode = statusCode;
  }
}

export const PAYMENT_METHOD_IMAGE_ALLOWED_MIMES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export const PAYMENT_METHOD_IMAGE_ALLOWED_EXTS = [
  "png",
  "jpg",
  "jpeg",
  "webp",
] as const;

export const PAYMENT_METHOD_IMAGE_MAX_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

export function validatePaymentMethodImageFile(file: File): string | null {
  const ext = file.name.includes(".")
    ? file.name.split(".").pop()!.toLowerCase()
    : "";

  if (
    !PAYMENT_METHOD_IMAGE_ALLOWED_EXTS.includes(
      ext as (typeof PAYMENT_METHOD_IMAGE_ALLOWED_EXTS)[number]
    )
  ) {
    return "صيغة الملف غير مدعومة. الصيغ المسموحة هي: PNG, JPG, JPEG, WEBP.";
  }

  if (
    !PAYMENT_METHOD_IMAGE_ALLOWED_MIMES.includes(
      file.type as (typeof PAYMENT_METHOD_IMAGE_ALLOWED_MIMES)[number]
    )
  ) {
    return "نوع الملف (MIME) غير مسموح به. يرجى اختيار صورة صالحة.";
  }

  if (file.size <= 0 || file.size > PAYMENT_METHOD_IMAGE_MAX_SIZE_BYTES) {
    return "حجم الصورة يجب أن لا يتجاوز 2 ميجابايت.";
  }

  return null;
}

/**
 * Uploads a payment method image to NestJS via multipart/form-data.
 * The backend is responsible for MIME/magic-bytes validation, storing the file
 * in object/disk storage (never Base64 in MongoDB), and deleting `previousImageKey` on replace.
 */
export async function uploadPaymentMethodImageApi(
  file: File,
  options?: { previousImageKey?: string | null }
): Promise<UploadPaymentMethodImageResult> {
  const validationError = validatePaymentMethodImageFile(file);
  if (validationError) {
    throw new AdminPaymentMethodsApiError(validationError, 400);
  }

  const formData = new FormData();
  formData.append("file", file);
  if (options?.previousImageKey) {
    formData.append("previousImageKey", options.previousImageKey);
  }

  const response = await adminFetch("/admin/payment-methods/upload-image", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const message = await parseApiErrorMessage(response);
    throw new AdminPaymentMethodsApiError(message, response.status);
  }

  return (await response.json()) as UploadPaymentMethodImageResult;
}

export async function deletePaymentMethodImageApi(
  imageKey: string
): Promise<void> {
  const response = await adminFetch("/admin/payment-methods/image", {
    method: "DELETE",
    body: JSON.stringify({ imageKey }),
  });

  if (!response.ok && response.status !== 404) {
    const message = await parseApiErrorMessage(response);
    throw new AdminPaymentMethodsApiError(message, response.status);
  }
}

function toPaymentMethodPayload(method: Partial<PaymentMethodConfig>) {
  return {
    ...(method.code !== undefined ? { code: method.code } : {}),
    ...(method.nameAr !== undefined ? { nameAr: method.nameAr } : {}),
    ...(method.nameEn !== undefined ? { nameEn: method.nameEn } : {}),
    ...(method.description !== undefined
      ? { description: method.description }
      : {}),
    ...(method.category !== undefined ? { category: method.category } : {}),
    ...(method.currency !== undefined ? { currency: method.currency } : {}),
    ...(method.conversionRate !== undefined
      ? { conversionRate: method.conversionRate }
      : {}),
    ...(method.minAmount !== undefined ? { minAmount: method.minAmount } : {}),
    ...(method.maxAmount !== undefined ? { maxAmount: method.maxAmount } : {}),
    ...(method.feePercentage !== undefined
      ? { feePercentage: method.feePercentage }
      : {}),
    ...(method.fixedFee !== undefined ? { fixedFee: method.fixedFee } : {}),
    ...(method.feeText !== undefined ? { feeText: method.feeText } : {}),
    ...(method.processingTimeLabel !== undefined
      ? { processingTimeLabel: method.processingTimeLabel }
      : {}),
    ...(method.badgeText !== undefined ? { badgeText: method.badgeText } : {}),
    ...(method.badgeTone !== undefined ? { badgeTone: method.badgeTone } : {}),
    ...(method.icon !== undefined ? { icon: method.icon } : {}),
    ...(method.imageUrl !== undefined ? { imageUrl: method.imageUrl } : {}),
    ...(method.imageKey !== undefined ? { imageKey: method.imageKey } : {}),
    ...(method.iconWrapperClass !== undefined
      ? { iconWrapperClass: method.iconWrapperClass }
      : {}),
    ...(method.featuredGradient !== undefined
      ? { featuredGradient: method.featuredGradient }
      : {}),
    ...(method.isActive !== undefined ? { isActive: method.isActive } : {}),
    ...(method.displayOrder !== undefined
      ? { displayOrder: method.displayOrder }
      : {}),
    ...(method.receiptUploadEnabled !== undefined
      ? { receiptUploadEnabled: method.receiptUploadEnabled }
      : {}),
    ...(method.versionLabel !== undefined
      ? { versionLabel: method.versionLabel }
      : {}),
    ...(method.warningText !== undefined
      ? { warningText: method.warningText }
      : {}),
    ...(method.alertNotice !== undefined
      ? { alertNotice: method.alertNotice }
      : {}),
    ...(method.smartRotationLimitText !== undefined
      ? { smartRotationLimitText: method.smartRotationLimitText }
      : {}),
    ...(method.statsGrid !== undefined ? { statsGrid: method.statsGrid } : {}),
    ...(method.notes !== undefined ? { notes: method.notes } : {}),
    ...(method.receiverWallets !== undefined
      ? { receiverWallets: method.receiverWallets }
      : {}),
    ...(method.fields !== undefined ? { fields: method.fields } : {}),
    ...(method.verificationConfig !== undefined
      ? { verificationConfig: method.verificationConfig }
      : {}),
  };
}

export async function fetchAdminPaymentMethodsApi(): Promise<
  PaymentMethodConfig[]
> {
  const response = await adminFetch("/admin/payment-methods", {
    method: "GET",
  });
  if (!response.ok) {
    const message = await parseApiErrorMessage(response);
    throw new AdminPaymentMethodsApiError(message, response.status);
  }
  const data = (await response.json()) as { methods?: PaymentMethodConfig[] };
  return data.methods ?? [];
}

export async function createAdminPaymentMethodApi(
  input: Partial<PaymentMethodConfig> & {
    code: string;
    nameAr: string;
    category: PaymentMethodConfig["category"];
  }
): Promise<PaymentMethodConfig> {
  const response = await adminFetch("/admin/payment-methods", {
    method: "POST",
    body: JSON.stringify(toPaymentMethodPayload(input)),
  });
  if (!response.ok) {
    const message = await parseApiErrorMessage(response);
    throw new AdminPaymentMethodsApiError(message, response.status);
  }
  const data = (await response.json()) as { method: PaymentMethodConfig };
  return data.method;
}

export async function updateAdminPaymentMethodApi(
  id: string,
  input: Partial<PaymentMethodConfig>
): Promise<PaymentMethodConfig> {
  const response = await adminFetch(
    `/admin/payment-methods/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(toPaymentMethodPayload(input)),
    }
  );
  if (!response.ok) {
    const message = await parseApiErrorMessage(response);
    throw new AdminPaymentMethodsApiError(message, response.status);
  }
  const data = (await response.json()) as { method: PaymentMethodConfig };
  return data.method;
}

export async function toggleAdminPaymentMethodStatusApi(
  id: string,
  isActive: boolean
): Promise<PaymentMethodConfig> {
  const response = await adminFetch(
    `/admin/payment-methods/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
    }
  );
  if (!response.ok) {
    const message = await parseApiErrorMessage(response);
    throw new AdminPaymentMethodsApiError(message, response.status);
  }
  const data = (await response.json()) as { method: PaymentMethodConfig };
  return data.method;
}

export async function archiveAdminPaymentMethodApi(
  id: string
): Promise<{ archived: boolean }> {
  const response = await adminFetch(
    `/admin/payment-methods/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );
  if (!response.ok) {
    const message = await parseApiErrorMessage(response);
    throw new AdminPaymentMethodsApiError(message, response.status);
  }
  return (await response.json()) as { archived: boolean };
}
