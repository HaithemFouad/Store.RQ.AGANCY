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

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const parts = document.cookie.split(";").map((part) => part.trim());
  for (const part of parts) {
    if (part.startsWith(`${name}=`)) {
      return decodeURIComponent(part.slice(name.length + 1));
    }
  }
  return null;
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      message?: string | string[];
    };
    if (Array.isArray(body.message) && body.message.length > 0) {
      return body.message[0];
    }
    if (typeof body.message === "string" && body.message.trim()) {
      return body.message;
    }
  } catch {
    // ignore JSON parse errors
  }
  return "تعذر إتمام الطلب. يرجى المحاولة مرة أخرى.";
}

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

  const headers = new Headers();
  const csrfToken = readCookie("rq_admin_csrf");
  if (csrfToken) {
    headers.set("X-CSRF-Token", csrfToken);
  }

  const response = await fetch(
    `${API_BASE_URL}/admin/payment-methods/upload-image`,
    {
      method: "POST",
      headers,
      body: formData,
      credentials: "include",
      cache: "no-store",
    }
  );

  if (!response.ok) {
    const message = await parseErrorMessage(response);
    throw new AdminPaymentMethodsApiError(message, response.status);
  }

  return (await response.json()) as UploadPaymentMethodImageResult;
}

export async function deletePaymentMethodImageApi(
  imageKey: string
): Promise<void> {
  const headers = new Headers({ "Content-Type": "application/json" });
  const csrfToken = readCookie("rq_admin_csrf");
  if (csrfToken) {
    headers.set("X-CSRF-Token", csrfToken);
  }

  const response = await fetch(`${API_BASE_URL}/admin/payment-methods/image`, {
    method: "DELETE",
    headers,
    body: JSON.stringify({ imageKey }),
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok && response.status !== 404) {
    const message = await parseErrorMessage(response);
    throw new AdminPaymentMethodsApiError(message, response.status);
  }
}
