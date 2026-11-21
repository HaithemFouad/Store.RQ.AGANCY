import type {
  CustomerPaymentMethod,
  DynamicDepositFieldType,
  DynamicDepositFormField,
  InstructionDisplayStyle,
  PaymentCategorySlug,
  PaymentInstructionNote,
  PaymentTransferDetailItem,
  SupportedCurrencyCode,
} from "@/lib/types/payment-deposit";
import type {
  PaymentBuilderField,
  PaymentFieldType,
  PaymentMethodCategory,
  PaymentMethodConfig,
  PaymentMethodNoteItem,
  PaymentReceiverWallet,
} from "@/lib/types/admin-payment-methods";

/**
 * Shared Browser Storage Key so Admin Payment Methods Studio (`/admin/payment-methods`)
 * and Customer Add Balance (`/charge` & `/wallet/deposit/[methodSlug]`) read/write the exact same source of truth.
 * TODO(BACKEND): Replace with authenticated NestJS API calls (`GET/POST/PUT/DELETE /api/payment-methods`).
 */
export const PAYMENT_METHODS_STORAGE_KEY = "rokn_shared_payment_methods_v1";

export const INITIAL_CUSTOMER_PAYMENT_METHODS: CustomerPaymentMethod[] = [
  {
    id: "pm-vodafone-cash",
    slug: "vdf_cash_eg",
    name: "فودافون كاش",
    subtitle: "Vodafone Cash EG",
    description: "شحن فوري عبر محفظة فودافون كاش المحلية بدون أي رسوم إضافية",
    category: "local",
    icon: "contactless",
    accentColorClass: "bg-[#E60000]/15 text-[#ff3333] border-[#E60000]/35",
    badgeText: "الأكثر طلباً",
    badgeTone: "gold",
    status: "active",
    statusLabel: "نشط",
    displayOrder: 1,
    receiptUploadEnabled: true,
    financialSettings: {
      paymentCurrency: "EGP",
      paymentCurrencySymbol: "ج.م",
      storeCurrency: "EGP",
      storeCurrencySymbol: "ج.م",
      conversionRateToStore: 1,
      minAmount: 50,
      maxAmount: 10000,
      feePercentage: 0,
      fixedFee: 0,
      processingTimeLabel: "فوري (1 - 5 دقائق)",
      speedOrFeeTag: "0% مجاني بالكامل",
      speedOrFeeTone: "emerald",
    },
    transferDetails: [
      {
        id: "w-vdf-1",
        label: "محفظة فودافون الرسمية (1)",
        value: "010 2345 6789",
        copyable: true,
        isMonospace: true,
        highlightTone: "gold",
        helperText: "تلقي نشط",
      },
      {
        id: "w-vdf-2",
        label: "محفظة فودافون احتياطية (2 - ضغط العمليات)",
        value: "010 9876 5432",
        copyable: true,
        isMonospace: true,
        highlightTone: "default",
        helperText: "احتياطي",
      },
    ],
    instructions: [
      {
        id: "vdf-note-1",
        title: "نص التنبيه الهام للعميل قبل التحويل",
        content:
          "برجاء التأكد من تحويل نفس القيمة المدخلة في خانة (المبلغ) بالظبط بدون زيادة أو نقصان، والتأكد من إرسال رسالة التأكيد الواضحة لتفادي أي تأخير في إضافة الرصيد إلى محفظتك الإلكترونية.",
        icon: "announcement",
        style: "important",
        position: "top",
        visible: true,
      },
    ],
    formSections: [
      {
        id: "section_1",
        title: "القسم الأول: تفاصيل المعاملة المالية",
        icon: "folder_open",
        displayOrder: 1,
      },
      {
        id: "section_2",
        title: "القسم الثاني: إثبات الدفع والمرفقات",
        icon: "attachment",
        displayOrder: 2,
      },
    ],
    formSchema: [
      {
        id: "fld-phone",
        key: "sender_phone",
        sectionId: "section_1",
        type: "phone",
        label: "رقم الهاتف المحول منه (محفظتك)",
        placeholder: "010xxxxxxxx",
        helperText: "تنسيق فودافون مصر (010xxxxxxxx)",
        required: true,
        width: "half",
        displayOrder: 1,
      },
      {
        id: "fld-ref",
        key: "reference_code",
        sectionId: "section_1",
        type: "short_text",
        label: "رقم العملية المرجعي / كود الإشعار",
        placeholder: "مثال: 00192837465",
        helperText: "يساعد على سرعة التأكيد الفوري",
        required: false,
        width: "half",
        displayOrder: 2,
      },
      {
        id: "fld-notes",
        key: "client_notes",
        sectionId: "section_2",
        type: "long_text",
        label: "ملاحظات إضافية لفريق المراجعة",
        placeholder: "اكتب أي ملاحظة إضافية...",
        helperText: "نص طويل بحد أقصى 250 حرف",
        required: false,
        width: "full",
        displayOrder: 3,
      },
    ],
  },
  {
    id: "pm-instapay",
    slug: "instapay_eg",
    name: "انستاباي (InstaPay)",
    subtitle: "InstaPay National Switch",
    description: "تحويل بنكي لحظي على مدار الساعة عبر شبكة المدفوعات اللحظية",
    category: "local",
    icon: "sync_alt",
    accentColorClass: "bg-secondary-container text-secondary border-secondary/35",
    badgeText: "فوري 24/7",
    badgeTone: "emerald",
    status: "active",
    statusLabel: "نشط",
    displayOrder: 2,
    receiptUploadEnabled: true,
    financialSettings: {
      paymentCurrency: "EGP",
      paymentCurrencySymbol: "ج.م",
      storeCurrency: "EGP",
      storeCurrencySymbol: "ج.م",
      conversionRateToStore: 1,
      minAmount: 10,
      maxAmount: 50000,
      feePercentage: 0,
      fixedFee: 0,
      processingTimeLabel: "فوري 24/7",
      speedOrFeeTag: "0% مجاني",
      speedOrFeeTone: "emerald",
    },
    transferDetails: [
      {
        id: "w-ipa-1",
        label: "حساب انستاباي الرئيسي (IPA)",
        value: "rokn.rawaqan@instapay",
        copyable: true,
        isMonospace: true,
        highlightTone: "gold",
        helperText: "تلقي نشط",
      },
    ],
    instructions: [
      {
        id: "ipa-note-1",
        title: "تعليمات التحويل عبر تطبيق انستاباي",
        content:
          "يرجى التحويل إلى عنوان الدفع اللحظي (IPA) المعتمد وإرفاق الرقم المرجعي للعملية وصورة الإيصال.",
        icon: "bolt",
        style: "info",
        position: "top",
        visible: true,
      },
    ],
    formSections: [
      {
        id: "section_1",
        title: "القسم الأول: تفاصيل المعاملة المالية",
        icon: "folder_open",
        displayOrder: 1,
      },
      {
        id: "section_2",
        title: "القسم الثاني: إثبات الدفع والمرفقات",
        icon: "attachment",
        displayOrder: 2,
      },
    ],
    formSchema: [
      {
        id: "f-ipa-handle",
        key: "sender_ipa_or_name",
        sectionId: "section_1",
        type: "short_text",
        label: "عنوان انستاباي المرسل منه أو اسم صاحب الحساب",
        placeholder: "username@instapay",
        helperText: "الاسم أو العنوان الظاهر في إيصال التحويل",
        required: true,
        width: "half",
        displayOrder: 1,
      },
      {
        id: "f-ipa-ref",
        key: "instapay_reference",
        sectionId: "section_1",
        type: "short_text",
        label: "الرقم المرجعي للمعاملة (Reference Number)",
        placeholder: "مثال: 412988371029",
        helperText: "الرقم المرجعي في إيصال انستاباي",
        required: true,
        width: "half",
        displayOrder: 2,
      },
    ],
  },
  {
    id: "pm-usdt-trc20",
    slug: "crypto_usdt_trc20",
    name: "تيذر دولار (USDT TRC20)",
    subtitle: "Crypto Gateway",
    description: "إيداع عملات رقمية فوري وآلي بالكامل عبر شبكة TRON TRC-20",
    category: "crypto",
    icon: "currency_bitcoin",
    accentColorClass: "bg-tertiary-container/15 text-tertiary border-tertiary/35",
    badgeText: "بلوكتشين",
    badgeTone: "purple",
    status: "active",
    statusLabel: "نشط",
    displayOrder: 3,
    receiptUploadEnabled: true,
    financialSettings: {
      paymentCurrency: "USD",
      paymentCurrencySymbol: "USDT",
      storeCurrency: "EGP",
      storeCurrencySymbol: "ج.م",
      conversionRateToStore: 50.0,
      minAmount: 10,
      maxAmount: 5000,
      feePercentage: 0,
      fixedFee: 0,
      processingTimeLabel: "12 Confirmations",
      speedOrFeeTag: "0% مجاني",
      speedOrFeeTone: "emerald",
    },
    transferDetails: [
      {
        id: "w-usdt-1",
        label: "عنوان محفظة USDT (TRC-20)",
        value: "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE",
        copyable: true,
        isMonospace: true,
        highlightTone: "gold",
        helperText: "تلقي نشط",
      },
    ],
    instructions: [
      {
        id: "usdt-note-1",
        title: "تحذير هام بخصوص شبكة البلوكتشين (TRC-20)",
        content:
          "تأكد من اختيار شبكة TRC20 حصراً عند إرسال USDT وإدخال كود الـ TXID الصحيح.",
        icon: "warning",
        style: "warning",
        position: "top",
        visible: true,
      },
    ],
    formSections: [
      {
        id: "section_1",
        title: "القسم الأول: تفاصيل المعاملة المالية",
        icon: "folder_open",
        displayOrder: 1,
      },
      {
        id: "section_2",
        title: "القسم الثاني: إثبات الدفع والمرفقات",
        icon: "attachment",
        displayOrder: 2,
      },
    ],
    formSchema: [
      {
        id: "f-usdt-txid",
        key: "txid_hash",
        sectionId: "section_1",
        type: "short_text",
        label: "هاش العملية (TXID / Transaction Hash)",
        placeholder: "أدخل كود الـ TXID...",
        helperText: "يُستخدم للتحقق الفوري من المعاملة على TronScan",
        required: true,
        width: "full",
        displayOrder: 1,
      },
    ],
  },
  {
    id: "pm-bank-transfer",
    slug: "bank_wire_nbe",
    name: "تحويل بنكي (الأهلي / مصر)",
    subtitle: "Wire Transfer",
    description: "تحويل بنكي رسمي إلى حساب البنك الأهلي المصري أو بنك مصر",
    category: "local",
    icon: "account_balance",
    accentColorClass: "bg-surface-container-high text-primary border-primary/30",
    badgeText: "رسمي",
    badgeTone: "gold",
    status: "active",
    statusLabel: "نشط",
    displayOrder: 4,
    receiptUploadEnabled: true,
    financialSettings: {
      paymentCurrency: "EGP",
      paymentCurrencySymbol: "ج.م",
      storeCurrency: "EGP",
      storeCurrencySymbol: "ج.م",
      conversionRateToStore: 1,
      minAmount: 500,
      maxAmount: 250000,
      feePercentage: 0,
      fixedFee: 0,
      processingTimeLabel: "1 - 2 ساعة",
      speedOrFeeTag: "0 ج.م",
      speedOrFeeTone: "emerald",
    },
    transferDetails: [
      {
        id: "w-nbe-1",
        label: "البنك الأهلي المصري (IBAN)",
        value: "EG380003000012345678901234567",
        copyable: true,
        isMonospace: true,
        highlightTone: "gold",
        helperText: "تلقي نشط",
      },
    ],
    instructions: [
      {
        id: "nbe-note-1",
        title: "تعليمات التحويل البنكي",
        content:
          "يرجى إرفاق إيصال التحويل البنكي واضحاً شاملاً رقم الحساب والمرجع البنكي.",
        icon: "info",
        style: "info",
        position: "top",
        visible: true,
      },
    ],
    formSections: [
      {
        id: "section_1",
        title: "القسم الأول: تفاصيل المعاملة المالية",
        icon: "folder_open",
        displayOrder: 1,
      },
      {
        id: "section_2",
        title: "القسم الثاني: إثبات الدفع والمرفقات",
        icon: "attachment",
        displayOrder: 2,
      },
    ],
    formSchema: [
      {
        id: "f-nbe-sender",
        key: "sender_full_name",
        sectionId: "section_1",
        type: "short_text",
        label: "اسم صاحب الحساب المحول منه",
        placeholder: "الاسم الكامل كما في البنك",
        helperText: "الاسم الثلاثي أو الرباعي",
        required: true,
        width: "half",
        displayOrder: 1,
      },
      {
        id: "f-nbe-ref",
        key: "bank_reference",
        sectionId: "section_1",
        type: "short_text",
        label: "رقم مرجع الحوالة البنكية",
        placeholder: "REF-xxxxxxx",
        helperText: "رقم الإشعار البنكي",
        required: true,
        width: "half",
        displayOrder: 2,
      },
    ],
  },
  {
    id: "pm-cash-plus",
    slug: "cash_plus_ma",
    name: "كاش بلوس (Cash Plus)",
    subtitle: "International Agent",
    description: "إيداع وتحويل عبر وكيل كاش بلوس المعتمد في المغرب العربي",
    category: "intl",
    icon: "language",
    accentColorClass: "bg-primary-container/15 text-primary-container border-primary-container/30",
    badgeText: "المغرب العربي",
    badgeTone: "purple",
    status: "active",
    statusLabel: "نشط",
    displayOrder: 5,
    receiptUploadEnabled: true,
    financialSettings: {
      paymentCurrency: "MAD",
      paymentCurrencySymbol: "MAD",
      storeCurrency: "EGP",
      storeCurrencySymbol: "ج.م",
      conversionRateToStore: 5.0,
      minAmount: 150,
      maxAmount: 10000,
      feePercentage: 3,
      fixedFee: 0,
      processingTimeLabel: "15 - 30 دقيقة",
      speedOrFeeTag: "3% عمولة وكيل",
      speedOrFeeTone: "purple",
    },
    transferDetails: [
      {
        id: "w-cp-1",
        label: "وكيل كاش بلوس المعتمد - الدار البيضاء",
        value: "MA-CASHPLUS-8821",
        copyable: true,
        isMonospace: true,
        highlightTone: "gold",
        helperText: "تلقي نشط",
      },
    ],
    instructions: [
      {
        id: "cp-note-1",
        title: "تعليمات حوالة كاش بلوس",
        content:
          "يرجى كتابة رقم الحوالة المكون من 10 أرقام وإرفاق صورة الوصل المستلم من الوكالة.",
        icon: "info",
        style: "important",
        position: "top",
        visible: true,
      },
    ],
    formSections: [
      {
        id: "section_1",
        title: "القسم الأول: تفاصيل المعاملة المالية",
        icon: "folder_open",
        displayOrder: 1,
      },
      {
        id: "section_2",
        title: "القسم الثاني: إثبات الدفع والمرفقات",
        icon: "attachment",
        displayOrder: 2,
      },
    ],
    formSchema: [
      {
        id: "f-cp-mtcn",
        key: "transfer_code",
        sectionId: "section_1",
        type: "short_text",
        label: "رقم الحوالة (MTCN)",
        placeholder: "أدخل رقم الحوالة...",
        helperText: "رقم الحوالة المكون من 10 أرقام",
        required: true,
        width: "full",
        displayOrder: 1,
      },
    ],
  },
  {
    id: "pm-paypal-direct",
    slug: "paypal_v2_intl",
    name: "بايبال (PayPal Direct)",
    subtitle: "Global Gateway",
    description: "بوابة الدفع الدولية عبر PayPal",
    category: "cards",
    icon: "credit_card",
    accentColorClass: "bg-surface-container-high text-on-surface-variant border-surface-container-highest",
    badgeText: "تحت الصيانة",
    badgeTone: "red",
    status: "disabled",
    statusLabel: "معطل",
    displayOrder: 6,
    receiptUploadEnabled: false,
    financialSettings: {
      paymentCurrency: "USD",
      paymentCurrencySymbol: "USD",
      storeCurrency: "EGP",
      storeCurrencySymbol: "ج.م",
      conversionRateToStore: 50.0,
      minAmount: 5,
      maxAmount: 500,
      feePercentage: 4.5,
      fixedFee: 0.3,
      processingTimeLabel: "تحت الصيانة",
      speedOrFeeTag: "4.5% + $0.30",
      speedOrFeeTone: "purple",
    },
    transferDetails: [
      {
        id: "w-pp-1",
        label: "حساب PayPal التجاري",
        value: "payments@roknrawaqan.com",
        copyable: true,
        isMonospace: true,
        highlightTone: "default",
        helperText: "احتياطي",
      },
    ],
    instructions: [
      {
        id: "pp-note-1",
        title: "تحت مراجعة أمان الـ Webhook",
        content:
          "بوابة PayPal المباشرة في وضع الصيانة الأمنية حالياً لتحديث مفاتيح الـ Webhook.",
        icon: "warning",
        style: "warning",
        position: "top",
        visible: true,
      },
    ],
    formSections: [
      {
        id: "section_1",
        title: "القسم الأول: تفاصيل المعاملة المالية",
        icon: "folder_open",
        displayOrder: 1,
      },
      {
        id: "section_2",
        title: "القسم الثاني: إثبات الدفع والمرفقات",
        icon: "attachment",
        displayOrder: 2,
      },
    ],
    formSchema: [],
  },
];

let memoryCustomerMethods: CustomerPaymentMethod[] = structuredClone(
  INITIAL_CUSTOMER_PAYMENT_METHODS
);

function readStoredCustomerMethods(): CustomerPaymentMethod[] {
  if (typeof window === "undefined") {
    return structuredClone(INITIAL_CUSTOMER_PAYMENT_METHODS);
  }
  try {
    const raw = window.localStorage.getItem(PAYMENT_METHODS_STORAGE_KEY);
    if (!raw) return structuredClone(memoryCustomerMethods);
    const parsed = JSON.parse(raw) as CustomerPaymentMethod[];
    if (Array.isArray(parsed)) {
      memoryCustomerMethods = parsed;
      return structuredClone(parsed);
    }
  } catch {
    // Fallback to memory
  }
  return structuredClone(memoryCustomerMethods);
}

/**
 * Hydration-safe deterministic initial list (never reads `window.localStorage`).
 * Use this for `useState` initialization so SSR HTML and initial client hydration match 100%.
 */
export function getInitialCustomerPaymentMethods(): CustomerPaymentMethod[] {
  return structuredClone(INITIAL_CUSTOMER_PAYMENT_METHODS).sort(
    (a, b) => a.displayOrder - b.displayOrder
  );
}

export function saveSharedCustomerPaymentMethods(
  next: CustomerPaymentMethod[]
): void {
  memoryCustomerMethods = structuredClone(next);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        PAYMENT_METHODS_STORAGE_KEY,
        JSON.stringify(next)
      );
      window.dispatchEvent(new Event("rokn-payment-methods-updated"));
    } catch {
      // Ignore storage errors
    }
  }
}

export function listCustomerPaymentMethods(): CustomerPaymentMethod[] {
  return readStoredCustomerMethods().sort(
    (a, b) => a.displayOrder - b.displayOrder
  );
}

export function getCustomerPaymentMethodBySlug(
  slug: string
): CustomerPaymentMethod | undefined {
  const clean = decodeURIComponent(slug).trim().toLowerCase();
  const aliasMap: Record<string, string> = {
    "vodafone-cash": "vdf_cash_eg",
    instapay: "instapay_eg",
    usdt: "crypto_usdt_trc20",
    "bank-transfer": "bank_wire_nbe",
    "cash-plus": "cash_plus_ma",
    "paypal-direct": "paypal_v2_intl",
  };
  const resolved = aliasMap[clean] || clean;
  const all = readStoredCustomerMethods();
  return all.find(
    (m) =>
      m.slug.toLowerCase() === resolved ||
      m.slug.toLowerCase() === clean ||
      m.id.toLowerCase() === clean
  );
}

export function calculateDepositSummary(
  method: CustomerPaymentMethod,
  rawAmount: number
): {
  validAmount: number;
  feeInPaymentCurrency: number;
  netInPaymentCurrency: number;
  creditedStoreBalance: number;
} {
  const validAmount = Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : 0;
  const { feePercentage, fixedFee, conversionRateToStore } =
    method.financialSettings;

  const percentFee = validAmount * (feePercentage / 100);
  const feeInPaymentCurrency =
    validAmount > 0 ? Number((percentFee + fixedFee).toFixed(2)) : 0;
  const netInPaymentCurrency = Math.max(0, validAmount - feeInPaymentCurrency);
  const creditedStoreBalance = Number(
    (netInPaymentCurrency * conversionRateToStore).toFixed(2)
  );

  return {
    validAmount,
    feeInPaymentCurrency,
    netInPaymentCurrency,
    creditedStoreBalance,
  };
}

/**
 * Bidirectional Adapter between Admin Studio (`PaymentMethodConfig`)
 * and Customer Dynamic Deposit Schema (`CustomerPaymentMethod`).
 */
export function customerMethodToAdminConfig(
  cm: CustomerPaymentMethod
): PaymentMethodConfig {
  const adminCat: PaymentMethodCategory =
    cm.category === "crypto"
      ? "crypto"
      : cm.category === "cards"
        ? "global_gateway"
        : cm.slug.includes("instapay") || cm.slug.includes("bank")
          ? "bank_instapay"
          : "local_wallet";

  const wallets: PaymentReceiverWallet[] = cm.transferDetails.map((td) => ({
    id: td.id,
    title: td.label,
    accountValue: td.value,
    status: td.helperText === "احتياطي" ? "backup" : "active",
  }));

  const notes: PaymentMethodNoteItem[] = cm.instructions.map((ins) => ({
    id: ins.id,
    title: ins.title,
    content: ins.content,
    style: ins.style,
    position: ins.position,
    visible: ins.visible,
  }));

  const builderFields: PaymentBuilderField[] = cm.formSchema.map((f) => {
    const mappedType: PaymentFieldType =
      f.type === "long_text"
        ? "textarea"
        : f.type === "phone"
          ? "phone"
          : f.type === "amount"
            ? "amount"
            : f.type === "dropdown"
              ? "dropdown"
              : f.type === "checkbox"
                ? "checkbox"
                : f.type === "image_upload"
                  ? "receipt_image"
                  : f.type === "file_upload"
                    ? "pdf_document"
                    : "short_text";

    return {
      id: f.id,
      sectionId: f.sectionId === "section_2" ? "section_2" : "section_1",
      type: mappedType,
      variableKey: f.key,
      label: f.label,
      helperText: f.helperText || "",
      required: f.required,
      width: f.width === "half" ? "50%" : "100%",
      allowedExtensions: f.validation?.allowedExtensions,
      maxFileSizeMb: f.validation?.maxFileSizeMb,
    };
  });

  if (cm.receiptUploadEnabled && !builderFields.some((f) => f.type === "receipt_image")) {
    builderFields.push({
      id: "fld-receipt",
      sectionId: "section_2",
      type: "receipt_image",
      variableKey: "receipt_screenshot",
      label: "صورة إيصال التحويل (Screenshot)",
      helperText: "يرجى إرفاق لقطة شاشة واضحة لرسالة نجاح التحويل",
      required: true,
      width: "100%",
      allowedExtensions: ["JPG", "PNG", "WEBP"],
      maxFileSizeMb: 5,
    });
  }

  return {
    id: cm.id,
    code: cm.slug,
    nameAr: cm.name,
    nameEn: cm.subtitle,
    description: cm.description,
    category: adminCat,
    currency: cm.financialSettings.paymentCurrency,
    conversionRate: cm.financialSettings.conversionRateToStore,
    minAmount: cm.financialSettings.minAmount,
    maxAmount: cm.financialSettings.maxAmount,
    feePercentage: cm.financialSettings.feePercentage,
    badgeText: cm.badgeText,
    badgeTone:
      cm.badgeTone === "gold"
        ? "gold"
        : cm.badgeTone === "emerald"
          ? "mint"
          : cm.badgeTone === "purple"
            ? "purple"
            : "neutral",
    icon: cm.icon,
    imageUrl: cm.imageUrl ?? null,
    imageKey: cm.imageKey ?? null,
    iconWrapperClass:
      cm.accentColorClass || "bg-primary-container/15 text-primary-container",
    featuredGradient: cm.displayOrder === 1,
    isActive: cm.status === "active",
    versionLabel: cm.status === "active" ? "النسخة v2.4 منشورة" : "تحت الصيانة",
    lastModifiedText: "الآن",
    statsGrid: [
      {
        label: "الحدود المالية",
        value: `${cm.financialSettings.minAmount} - ${cm.financialSettings.maxAmount.toLocaleString("en-US")} ${cm.financialSettings.paymentCurrency}`,
        valueTone: "default",
      },
      {
        label: "الرسوم الإضافية",
        value: cm.financialSettings.speedOrFeeTag,
        valueTone: cm.financialSettings.feePercentage === 0 ? "mint" : "error",
      },
      {
        label: "سرعة المعالجة",
        value: cm.financialSettings.processingTimeLabel,
        valueTone: "gold",
      },
      {
        label: "الملاحظات والحقول",
        value: `${notes.length} ملاحظة • ${builderFields.length} حقول`,
        valueTone: "purple",
      },
    ],
    warningText:
      cm.status === "disabled" ? "البوابة معطلة أو تحت الصيانة" : undefined,
    minLimitText: `${cm.financialSettings.minAmount} ${cm.financialSettings.paymentCurrencySymbol}`,
    maxLimitText: `${cm.financialSettings.maxAmount.toLocaleString("en-US")} ${cm.financialSettings.paymentCurrencySymbol}`,
    feeText: cm.financialSettings.speedOrFeeTag,
    alertNotice:
      notes[0]?.content ||
      "يرجى التأكد من تحويل نفس القيمة المدخلة وإرفاق صورة الإيصال.",
    notes,
    smartRotationLimitText: "مفعلة تلقائياً",
    receiverWallets: wallets,
    fields: builderFields,
  };
}

export function adminConfigToCustomerMethod(
  cfg: PaymentMethodConfig,
  index: number
): CustomerPaymentMethod {
  const cat: PaymentCategorySlug =
    cfg.category === "crypto"
      ? "crypto"
      : cfg.category === "global_gateway"
        ? "cards"
        : "local";

  const currency: SupportedCurrencyCode = cfg.currency || "EGP";
  const currencySymbol =
    currency === "EGP" ? "ج.م" : currency === "USD" ? "$" : currency;

  const transferDetails: PaymentTransferDetailItem[] = cfg.receiverWallets.map(
    (w, i) => ({
      id: w.id,
      label: w.title,
      value: w.accountValue,
      copyable: true,
      isMonospace: true,
      highlightTone: i === 0 ? "gold" : "default",
      helperText: w.status === "active" ? "تلقي نشط" : "احتياطي",
    })
  );

  const instructions: PaymentInstructionNote[] = (cfg.notes || []).map((n) => ({
    id: n.id,
    title: n.title,
    content: n.content,
    icon:
      n.style === "warning"
        ? "warning"
        : n.style === "success"
          ? "verified"
          : n.style === "important"
            ? "campaign"
            : "info",
    style: n.style as InstructionDisplayStyle,
    position: n.position,
    visible: n.visible,
  }));

  const hasReceiptField = cfg.fields.some(
    (f) => f.type === "receipt_image" || f.type === "pdf_document"
  );

  const formSchema: DynamicDepositFormField[] = cfg.fields
    .filter(
      (f) =>
        f.type !== "receipt_image" &&
        f.type !== "amount" &&
        f.variableKey !== "transfer_amount"
    )
    .map((f, idx) => {
      const mappedType: DynamicDepositFieldType =
        f.type === "textarea"
          ? "long_text"
          : f.type === "phone"
            ? "phone"
            : f.type === "dropdown"
              ? "dropdown"
              : f.type === "checkbox"
                ? "checkbox"
                : f.type === "pdf_document"
                  ? "file_upload"
                  : "short_text";

      return {
        id: f.id,
        key: f.variableKey,
        sectionId: f.sectionId,
        type: mappedType,
        label: f.label,
        placeholder: f.helperText,
        helperText: f.helperText,
        required: f.required,
        width: f.width === "50%" ? "half" : "full",
        displayOrder: idx + 1,
        validation: {
          allowedExtensions: f.allowedExtensions,
          maxFileSizeMb: f.maxFileSizeMb,
        },
      };
    });

  return {
    id: cfg.id,
    slug: cfg.code,
    name: cfg.nameAr,
    subtitle: cfg.nameEn,
    description:
      cfg.description || `إيداع وشحن الرصيد عبر ${cfg.nameAr}`,
    category: cat,
    icon: cfg.icon || "payments",
    imageUrl: cfg.imageUrl ?? null,
    imageKey: cfg.imageKey ?? null,
    accentColorClass: cfg.iconWrapperClass,
    badgeText: cfg.badgeText || (cfg.isActive ? "متاح فوري" : "معطل"),
    badgeTone: !cfg.isActive
      ? "red"
      : cfg.badgeTone === "gold"
        ? "gold"
        : cfg.badgeTone === "mint"
          ? "emerald"
          : "purple",
    status: cfg.isActive ? "active" : "disabled",
    statusLabel: cfg.isActive ? "نشط" : "معطل",
    displayOrder: index + 1,
    receiptUploadEnabled: hasReceiptField,
    financialSettings: {
      paymentCurrency: currency,
      paymentCurrencySymbol: currencySymbol,
      storeCurrency: "EGP",
      storeCurrencySymbol: "ج.م",
      conversionRateToStore: cfg.conversionRate || (currency === "USD" ? 50 : 1),
      minAmount: cfg.minAmount || 50,
      maxAmount: cfg.maxAmount || 10000,
      feePercentage: cfg.feePercentage ?? 0,
      fixedFee: 0,
      processingTimeLabel: "فوري (1 - 5 دقائق)",
      speedOrFeeTag: cfg.feeText || "0% مجاني",
      speedOrFeeTone: (cfg.feePercentage ?? 0) === 0 ? "emerald" : "purple",
    },
    transferDetails,
    instructions,
    formSections: [
      {
        id: "section_1",
        title: "القسم الأول: تفاصيل المعاملة المالية",
        icon: "folder_open",
        displayOrder: 1,
      },
      {
        id: "section_2",
        title: "القسم الثاني: إثبات الدفع والمرفقات",
        icon: "attachment",
        displayOrder: 2,
      },
    ],
    formSchema,
  };
}
