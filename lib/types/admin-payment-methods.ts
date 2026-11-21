import type { SupportedCurrencyCode } from "@/lib/types/payment-deposit";

export type PaymentMethodCategory =
  | "local_wallet"
  | "bank_instapay"
  | "crypto"
  | "global_gateway";

export type PaymentFieldType =
  | "short_text"
  | "textarea"
  | "amount"
  | "phone"
  | "reference_code"
  | "receipt_image"
  | "pdf_document"
  | "dropdown"
  | "checkbox";

export type PaymentFieldWidth = "100%" | "50%" | "33%";

export interface PaymentBuilderField {
  id: string;
  sectionId: "section_1" | "section_2";
  type: PaymentFieldType;
  variableKey: string;
  label: string;
  helperText: string;
  required: boolean;
  width: PaymentFieldWidth;
  allowedExtensions?: string[];
  maxFileSizeMb?: number;
  conditionalRule?: string;
}

export type ReceiverIdentifierType =
  | "ipa"
  | "binance_uid"
  | "address"
  | "phone";

export interface PaymentReceiverWallet {
  id: string;
  title: string;
  accountValue: string;
  identifierType?: ReceiverIdentifierType;
  status: "active" | "backup";
}

export interface PaymentMethodNoteItem {
  id: string;
  title: string;
  content: string;
  style: "info" | "warning" | "success" | "important";
  position: "top" | "before_transfer" | "before_form" | "bottom";
  visible: boolean;
}

export interface PaymentMethodConfig {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  description?: string;
  category: PaymentMethodCategory;
  currency?: SupportedCurrencyCode;
  conversionRate?: number;
  minAmount?: number;
  maxAmount?: number;
  feePercentage?: number;
  fixedFee?: number;
  processingTimeLabel?: string;
  badgeText?: string;
  badgeTone?: "gold" | "mint" | "purple" | "neutral";
  icon: string;
  imageUrl?: string | null;
  imageKey?: string | null;
  iconWrapperClass: string;
  featuredGradient?: boolean;
  isActive: boolean;
  isArchived?: boolean;
  displayOrder?: number;
  receiptUploadEnabled?: boolean;
  versionLabel: string;
  lastModifiedText: string;
  statsGrid: Array<{
    label: string;
    value: string;
    valueTone?: "default" | "mint" | "gold" | "purple" | "error";
  }>;
  warningText?: string;
  minLimitText: string;
  maxLimitText: string;
  feeText: string;
  alertNotice: string;
  notes?: PaymentMethodNoteItem[];
  smartRotationLimitText: string;
  receiverWallets: PaymentReceiverWallet[];
  fields: PaymentBuilderField[];
  verificationConfig?: {
    providerType: "binance_pay" | "instapay" | "manual";
    timeWindowMinutes: number;
    amountTolerancePct: number;
    autoApproveEnabled: boolean;
  };
}
