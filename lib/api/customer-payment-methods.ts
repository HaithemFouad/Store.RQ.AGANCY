import { customerFetch } from "@/lib/api/customer-client";
import type {
  CustomerPaymentMethod,
  DynamicDepositFieldType,
  DynamicDepositFormField,
  PaymentCategorySlug,
  PaymentInstructionNote,
  SupportedCurrencyCode,
} from "@/lib/types/payment-deposit";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/, "");

interface ApiCustomerPaymentMethod {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  category: string;
  icon: string;
  imageUrl?: string | null;
  accentColorClass?: string;
  badgeText?: string;
  badgeTone?: string;
  displayOrder: number;
  receiptUploadEnabled: boolean;
  financialSettings: {
    paymentCurrency: string;
    conversionRateToStore: number;
    minAmount: number;
    maxAmount: number;
    feePercentage: number;
    fixedFee: number;
    processingTimeLabel: string;
    speedOrFeeTag: string;
  };
  receiverWallets: Array<{
    id: string;
    title: string;
    accountValue: string;
    identifierType?: string;
  }>;
  notes: PaymentInstructionNote[];
  fields: Array<{
    id: string;
    label: string;
    type: string;
    placeholder?: string;
    required?: boolean;
    options?: string[];
  }>;
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  EGP: "ج.م",
  USD: "$",
  EUR: "€",
  MAD: "د.م",
  SYP: "ل.س",
};

function mapCategory(raw: string): PaymentCategorySlug {
  if (raw === "local" || raw === "intl" || raw === "crypto" || raw === "cards") {
    return raw;
  }
  return "local";
}

function mapBadgeTone(
  raw?: string
): CustomerPaymentMethod["badgeTone"] {
  if (raw === "tertiary" || raw === "emerald") return "emerald";
  if (raw === "secondary" || raw === "purple") return "purple";
  if (raw === "error" || raw === "red") return "red";
  return "gold";
}

function mapFieldType(raw: string): DynamicDepositFieldType {
  if (raw === "textarea") return "long_text";
  if (raw === "number") return "number";
  if (raw === "select") return "dropdown";
  if (raw === "file") return "image_upload";
  return "short_text";
}

function mapToCustomerPaymentMethod(
  item: ApiCustomerPaymentMethod
): CustomerPaymentMethod {
  const currency = (item.financialSettings?.paymentCurrency ||
    "EGP") as SupportedCurrencyCode;
  const resolvedImageUrl = item.imageUrl
    ? item.imageUrl.startsWith("http")
      ? item.imageUrl
      : `${API_ORIGIN}${item.imageUrl}`
    : null;

  const formSchema: DynamicDepositFormField[] = (item.fields ?? []).map(
    (f, idx) => ({
      id: f.id,
      key: f.id,
      sectionId: "default",
      type: mapFieldType(f.type),
      label: f.label,
      placeholder: f.placeholder,
      required: Boolean(f.required),
      width: "full",
      displayOrder: idx + 1,
      ...(Array.isArray(f.options) && f.options.length > 0
        ? {
            options: f.options.map((opt) => ({ label: opt, value: opt })),
          }
        : {}),
    })
  );

  return {
    id: item.id,
    slug: item.slug,
    name: item.name,
    subtitle: item.subtitle || "",
    description: item.description || "",
    category: mapCategory(item.category),
    icon: item.icon || "payments",
    imageUrl: resolvedImageUrl,
    accentColorClass: item.accentColorClass || "",
    badgeText: item.badgeText || "متاح",
    badgeTone: mapBadgeTone(item.badgeTone),
    status: "active",
    statusLabel: "نشط",
    displayOrder: item.displayOrder ?? 0,
    receiptUploadEnabled: item.receiptUploadEnabled ?? true,
    financialSettings: {
      paymentCurrency: currency,
      paymentCurrencySymbol: CURRENCY_SYMBOLS[currency] || currency,
      storeCurrency: "EGP",
      storeCurrencySymbol: "ج.م",
      conversionRateToStore: item.financialSettings?.conversionRateToStore ?? 1,
      minAmount: item.financialSettings?.minAmount ?? 0,
      maxAmount: item.financialSettings?.maxAmount ?? 0,
      feePercentage: item.financialSettings?.feePercentage ?? 0,
      fixedFee: item.financialSettings?.fixedFee ?? 0,
      processingTimeLabel:
        item.financialSettings?.processingTimeLabel || "فوري (1 - 5 دقائق)",
      speedOrFeeTag: item.financialSettings?.speedOrFeeTag || "0% مجاني",
      speedOrFeeTone: "emerald",
    },
    transferDetails: (item.receiverWallets ?? []).map((w) => ({
      id: w.id,
      label: w.title,
      value: w.accountValue,
      copyable: true,
      isMonospace: true,
      highlightTone: "gold",
    })),
    instructions: Array.isArray(item.notes) ? item.notes : [],
    formSections: [
      {
        id: "default",
        title: "بيانات التحويل والتأكيد",
        displayOrder: 1,
      },
    ],
    formSchema,
  };
}

export async function fetchCustomerPaymentMethodsApi(): Promise<
  CustomerPaymentMethod[]
> {
  const response = await fetch(`${API_BASE_URL}/payment-methods`, {
    method: "GET",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("تعذر تحميل وسائل الدفع المتاحة حالياً.");
  }

  const data = (await response.json()) as {
    methods?: ApiCustomerPaymentMethod[];
  };

  return Array.isArray(data.methods)
    ? data.methods.map(mapToCustomerPaymentMethod)
    : [];
}

export type DepositRequestStatus =
  | "pending"
  | "under_review"
  | "confirmed"
  | "expired"
  | "cancelled"
  | "rejected";

export interface CustomerDepositRequest {
  id: string;
  depositNumber?: string | null;
  requestNumber?: string | null;
  amount: number;
  paymentMethod: string;
  senderNumber?: string;
  status: DepositRequestStatus;
  expiresAt?: string | null;
  confirmedAt?: string | null;
  transactionReference: string;
  receiptUrl?: string | null;
  receiptUploadedAt?: string | null;
  rejectionReason: string | null;
  internalNotes?: string;
  ocrStatus?: string;
  reviewedAt?: string | null;
  createdAt: string;
}

export class DepositConflictError extends Error {
  activeDeposit: CustomerDepositRequest | null;

  constructor(message: string, activeDeposit: CustomerDepositRequest | null) {
    super(message);
    this.name = "DepositConflictError";
    this.activeDeposit = activeDeposit;
  }
}

export function resolveBackendApiOrigin(): string {
  return API_BASE_URL.replace(/\/api\/v1\/?$/, "");
}

export async function uploadDepositReceiptApi(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await customerFetch(`/deposits/receipt`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    let msg = "تعذر رفع صورة الإيصال.";
    try {
      const err = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(err.message) && err.message[0]) {
        msg = err.message[0];
      } else if (typeof err.message === "string" && err.message.trim()) {
        msg = err.message;
      }
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  const data = (await response.json()) as { receiptUrl?: string };
  if (!data.receiptUrl) {
    throw new Error("لم يتم استلام رابط الإيصال من الخادم.");
  }
  return data.receiptUrl;
}

export async function submitCustomerDepositApi(payload: {
  amount: number;
  paymentMethod: string;
  senderNumber?: string;
  transactionReference?: string;
  receiptUrl?: string;
  internalNotes?: string;
}): Promise<{
  id: string;
  depositNumber?: string | null;
  status: DepositRequestStatus;
  deposit: CustomerDepositRequest;
  serverTime: string;
}> {
  const response = await customerFetch(`/deposits`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (response.status === 409) {
    const body = (await response.json().catch(() => ({}))) as {
      message?: string;
      activeDeposit?: CustomerDepositRequest | null;
    };
    throw new DepositConflictError(
      body.message || "لديك طلب إيداع نشط بالفعل.",
      body.activeDeposit ?? null
    );
  }

  if (!response.ok) {
    let msg = "تعذر إرسال طلب الإيداع.";
    try {
      const err = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(err.message) && err.message[0]) {
        msg = err.message[0];
      } else if (typeof err.message === "string" && err.message.trim()) {
        msg = err.message;
      }
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  const data = (await response.json()) as {
    deposit: CustomerDepositRequest;
    serverTime: string;
  };
  return {
    id: data.deposit.id,
    depositNumber: data.deposit.depositNumber,
    status: data.deposit.status,
    deposit: data.deposit,
    serverTime: data.serverTime,
  };
}

export async function getActiveDepositApi(): Promise<{
  deposit: CustomerDepositRequest | null;
  serverTime: string;
}> {
  const response = await customerFetch(
    `/deposits/active`,
    { method: "GET" },
    { skipAuthRedirect: true },
  );

  if (response.status === 401 || response.status === 403) {
    return { deposit: null, serverTime: new Date().toISOString() };
  }

  if (!response.ok) {
    throw new Error("تعذر التحقق من طلبات الإيداع النشطة.");
  }

  return (await response.json()) as {
    deposit: CustomerDepositRequest | null;
    serverTime: string;
  };
}

export async function getDepositByIdApi(id: string): Promise<{
  deposit: CustomerDepositRequest;
  serverTime: string;
}> {
  const response = await customerFetch(
    `/deposits/${encodeURIComponent(id)}`,
    { method: "GET" },
  );

  if (!response.ok) {
    let msg = "تعذر تحميل بيانات طلب الإيداع.";
    try {
      const err = (await response.json()) as { message?: string };
      if (err.message) msg = err.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  return (await response.json()) as {
    deposit: CustomerDepositRequest;
    serverTime: string;
  };
}

export async function uploadDepositReceiptToRequestApi(
  id: string,
  file: File
): Promise<{
  deposit: CustomerDepositRequest;
  serverTime: string;
}> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await customerFetch(
    `/deposits/${encodeURIComponent(id)}/receipt`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (response.status === 409) {
    const body = (await response.json().catch(() => ({}))) as {
      message?: string;
      activeDeposit?: CustomerDepositRequest | null;
    };
    throw new DepositConflictError(
      body.message ||
        "لديك طلب إيداع نشط بالفعل حاليًا، يرجى التواصل مع الدعم الفني.",
      body.activeDeposit ?? null
    );
  }

  if (!response.ok) {
    let msg = "تعذر رفع إيصال التحويل.";
    try {
      const err = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(err.message) && err.message[0]) {
        msg = err.message[0];
      } else if (typeof err.message === "string" && err.message.trim()) {
        msg = err.message;
      }
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  return (await response.json()) as {
    deposit: CustomerDepositRequest;
    serverTime: string;
  };
}

export async function cancelDepositRequestApi(id: string): Promise<{
  deposit: CustomerDepositRequest;
  serverTime: string;
}> {
  const response = await customerFetch(
    `/deposits/${encodeURIComponent(id)}/cancel`,
    {
      method: "POST",
    }
  );

  if (!response.ok) {
    let msg = "تعذر إلغاء طلب الإيداع.";
    try {
      const err = (await response.json()) as { message?: string };
      if (err.message) msg = err.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  return (await response.json()) as {
    deposit: CustomerDepositRequest;
    serverTime: string;
  };
}

export interface MyCustomerDeposit {
  id: string;
  depositNumber?: string | null;
  amount: number;
  paymentMethod: string;
  status: DepositRequestStatus;
  transactionReference: string;
  receiptUrl?: string | null;
  rejectionReason: string | null;
  internalNotes?: string;
  reviewedAt?: string | null;
  createdAt: string;
}

export async function fetchMyDepositsApi(): Promise<MyCustomerDeposit[]> {
  const response = await customerFetch(`/deposits/my`, {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error("تعذر تحميل سجل الإيداعات.");
  }

  const data = (await response.json()) as { deposits?: MyCustomerDeposit[] };
  return Array.isArray(data.deposits) ? data.deposits : [];
}
