export type PaymentCategorySlug =
  | "local"
  | "intl"
  | "crypto"
  | "cards";

export type SupportedCurrencyCode = "EGP" | "USD" | "EUR" | "MAD" | "SYP";

export type PaymentMethodStatus = "active" | "maintenance" | "disabled";

export type InstructionDisplayStyle =
  | "info"
  | "warning"
  | "success"
  | "important";

export type InstructionDisplayPosition =
  | "top"
  | "before_transfer"
  | "before_form"
  | "bottom";

export interface PaymentTransferDetailItem {
  id: string;
  label: string;
  value: string;
  copyable: boolean;
  helperText?: string;
  isMonospace?: boolean;
  highlightTone?: "default" | "gold" | "mint" | "purple";
}

export interface PaymentInstructionNote {
  id: string;
  title: string;
  content: string;
  icon?: string;
  style: InstructionDisplayStyle;
  position: InstructionDisplayPosition;
  visible: boolean;
}

export type DynamicDepositFieldType =
  | "short_text"
  | "long_text"
  | "number"
  | "amount"
  | "phone"
  | "email"
  | "url"
  | "date"
  | "dropdown"
  | "multi_select"
  | "radio"
  | "checkbox"
  | "image_upload"
  | "file_upload";

export interface DynamicFieldOption {
  label: string;
  value: string;
}

export interface DynamicFieldValidation {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
  patternMessage?: string;
  allowedExtensions?: string[];
  maxFileSizeMb?: number;
}

export interface DynamicFieldCondition {
  dependsOnFieldKey: string;
  operator: "eq" | "gt" | "gte" | "not_empty";
  value?: string | number;
}

export interface DynamicDepositFormField {
  id: string;
  key: string;
  sectionId: string;
  type: DynamicDepositFieldType;
  label: string;
  placeholder?: string;
  helperText?: string;
  required: boolean;
  width: "full" | "half";
  displayOrder: number;
  options?: DynamicFieldOption[];
  validation?: DynamicFieldValidation;
  condition?: DynamicFieldCondition;
}

export interface DynamicDepositFormSection {
  id: string;
  title: string;
  description?: string;
  icon?: string;
  displayOrder: number;
}

export interface PaymentFinancialSettings {
  paymentCurrency: SupportedCurrencyCode;
  paymentCurrencySymbol: string;
  storeCurrency: "EGP";
  storeCurrencySymbol: string;
  conversionRateToStore: number;
  minAmount: number;
  maxAmount: number;
  feePercentage: number;
  fixedFee: number;
  processingTimeLabel: string;
  speedOrFeeTag: string;
  speedOrFeeTone: "emerald" | "gold" | "purple";
}

export interface CustomerPaymentMethod {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  category: PaymentCategorySlug;
  icon: string;
  imageUrl?: string | null;
  imageKey?: string | null;
  accentColorClass?: string;
  badgeText: string;
  badgeTone: "emerald" | "gold" | "purple" | "red";
  status: PaymentMethodStatus;
  statusLabel: string;
  displayOrder: number;
  financialSettings: PaymentFinancialSettings;
  transferDetails: PaymentTransferDetailItem[];
  instructions: PaymentInstructionNote[];
  formSections: DynamicDepositFormSection[];
  formSchema: DynamicDepositFormField[];
  receiptUploadEnabled: boolean;
}
