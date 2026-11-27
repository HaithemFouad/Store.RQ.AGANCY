import type { DepositRequest, PaymentMethodItem } from "@/types/deposit";
import type {
  CustomerWalletSummary,
  CustomerWalletTransaction,
} from "@/types/wallet";

export const DEPOSIT_EXPIRY_MINUTES = 20;
export const DEPOSIT_EXPIRY_MS = DEPOSIT_EXPIRY_MINUTES * 60 * 1000;

export const MOCK_PAYMENT_METHODS: PaymentMethodItem[] = [
  {
    id: "pm_vodafone",
    slug: "vodafone-cash",
    name: "فودافون كاش",
    subtitle: "تحويل محلي فوري بالجنيه المصري",
    minAmount: 50,
    maxAmount: 10000,
    receiverTitle: "رقم محفظة الاستلام (فودافون كاش)",
    receiverAccount: "01098765432",
    instructions: [
      "حوّل المبلغ المطلوب بالضبط إلى رقم المحفظة الموضح.",
      "احتفظ بصورة إيصال التحويل أو لقطة الشاشة.",
      "ارفع صورة الإيصال قبل انتهاء مهلة الـ 20 دقيقة.",
    ],
    requiresEgyptianMobile: true,
  },
  {
    id: "pm_instapay",
    slug: "instapay",
    name: "إنستا باي (InstaPay)",
    subtitle: "تحويل بنكي لحظي عبر InstaPay",
    minAmount: 100,
    maxAmount: 25000,
    receiverTitle: "عنوان الدفع (IPA)",
    receiverAccount: "rqagency@instapay",
    instructions: [
      "افتح تطبيق InstaPay وحوّل إلى العنوان الموضح.",
      "تأكد من مطابقة المبلغ المحوّل للمبلغ المسجل في الطلب.",
      "ارفع صورة إيصال التحويل فور إتمام العملية.",
    ],
    requiresEgyptianMobile: false,
  },
  {
    id: "pm_etisalat",
    slug: "etisalat-cash",
    name: "اتصالات كاش",
    subtitle: "تحويل عبر محفظة اتصالات كاش",
    minAmount: 50,
    maxAmount: 10000,
    receiverTitle: "رقم محفظة الاستلام (اتصالات كاش)",
    receiverAccount: "01123456789",
    instructions: [
      "حوّل المبلغ المطلوب إلى رقم اتصالات كاش الموضح.",
      "ارفع صورة إيصال التحويل خلال 20 دقيقة من إنشاء الطلب.",
    ],
    requiresEgyptianMobile: true,
  },
];

export const MOCK_WALLET_SUMMARY: CustomerWalletSummary = {
  balance: 425.5,
  totalDeposits: 1200,
  totalWithdrawals: 0,
  totalSpending: 774.5,
  status: "active",
  currency: "EGP",
  lastTransactionAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
};

export const MOCK_WALLET_TRANSACTIONS: CustomerWalletTransaction[] = [
  {
    id: "tx_01",
    direction: "debit",
    type: "purchase",
    amount: 245,
    balanceBefore: 670.5,
    balanceAfter: 425.5,
    referenceId: "RQ-2026-1001",
    description: "شراء ببجي موبايل - 325 شدة",
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: "tx_02",
    direction: "credit",
    type: "deposit",
    amount: 500,
    balanceBefore: 170.5,
    balanceAfter: 670.5,
    referenceId: "DEP-2026-0912",
    description: "إيداع رصيد عبر إنستا باي",
    createdAt: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: "tx_03",
    direction: "credit",
    type: "refund",
    amount: 105,
    balanceBefore: 65.5,
    balanceAfter: 170.5,
    referenceId: "RQ-2026-1007",
    description: "استرداد قيمة طلب بطاقة جوجل بلاي",
    createdAt: new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString(),
  },
];

function buildInitialMockDeposits(): DepositRequest[] {
  const now = Date.now();
  return [
    {
      id: "dep_active_pending",
      depositNumber: "DEP-2026-1042",
      amount: 300,
      paymentMethod: "فودافون كاش",
      senderNumber: "01012345678",
      status: "pending",
      createdAt: new Date(now - 5 * 60 * 1000).toISOString(),
      expiresAt: new Date(now + 15 * 60 * 1000).toISOString(),
      receiptUrl: null,
      receiptUploadedAt: null,
      receiverTitle: "رقم محفظة الاستلام (فودافون كاش)",
      receiverAccount: "01098765432",
    },
    {
      id: "dep_under_review",
      depositNumber: "DEP-2026-1039",
      amount: 250,
      paymentMethod: "إنستا باي (InstaPay)",
      senderNumber: "ahmed@instapay",
      status: "under_review",
      createdAt: new Date(now - 40 * 60 * 1000).toISOString(),
      expiresAt: new Date(now - 20 * 60 * 1000).toISOString(),
      receiptUrl: "mock://receipt-preview",
      receiptUploadedAt: new Date(now - 35 * 60 * 1000).toISOString(),
      receiverTitle: "عنوان الدفع (IPA)",
      receiverAccount: "rqagency@instapay",
    },
    {
      id: "dep_confirmed",
      depositNumber: "DEP-2026-0912",
      amount: 500,
      paymentMethod: "إنستا باي (InstaPay)",
      senderNumber: "ahmed@instapay",
      status: "confirmed",
      createdAt: new Date(now - 26 * 60 * 60 * 1000).toISOString(),
      expiresAt: new Date(now - 25.6 * 60 * 60 * 1000).toISOString(),
      receiptUrl: "mock://receipt-confirmed",
      receiptUploadedAt: new Date(now - 25.9 * 60 * 60 * 1000).toISOString(),
      receiverTitle: "عنوان الدفع (IPA)",
      receiverAccount: "rqagency@instapay",
    },
    {
      id: "dep_rejected",
      depositNumber: "DEP-2026-0880",
      amount: 150,
      paymentMethod: "فودافون كاش",
      senderNumber: "01012345678",
      status: "rejected",
      createdAt: new Date(now - 50 * 60 * 60 * 1000).toISOString(),
      expiresAt: new Date(now - 49.6 * 60 * 60 * 1000).toISOString(),
      receiptUrl: "mock://receipt-rejected",
      receiptUploadedAt: new Date(now - 49.9 * 60 * 60 * 1000).toISOString(),
      rejectionReason: "صورة الإيصال غير واضحة ولا يظهر بها رقم العملية.",
      receiverTitle: "رقم محفظة الاستلام (فودافون كاش)",
      receiverAccount: "01098765432",
    },
    {
      id: "dep_expired",
      depositNumber: "DEP-2026-0850",
      amount: 100,
      paymentMethod: "اتصالات كاش",
      senderNumber: "01112345678",
      status: "expired",
      createdAt: new Date(now - 75 * 60 * 60 * 1000).toISOString(),
      expiresAt: new Date(now - 74.6 * 60 * 60 * 1000).toISOString(),
      receiptUrl: null,
      receiptUploadedAt: null,
      receiverTitle: "رقم محفظة الاستلام (اتصالات كاش)",
      receiverAccount: "01123456789",
    },
  ];
}

let mockDepositsStore: DepositRequest[] = buildInitialMockDeposits();

function applyLazyExpiry(deposit: DepositRequest): DepositRequest {
  if (deposit.status !== "pending" || !deposit.expiresAt) return deposit;
  const expiryMs = new Date(deposit.expiresAt).getTime();
  if (!Number.isNaN(expiryMs) && Date.now() >= expiryMs) {
    return { ...deposit, status: "expired" };
  }
  return deposit;
}

export function syncMockDepositsExpiry(): DepositRequest[] {
  mockDepositsStore = mockDepositsStore.map(applyLazyExpiry);
  return mockDepositsStore;
}

export function getActiveMockDeposit(): DepositRequest | null {
  const list = syncMockDepositsExpiry();
  // Active means pending (and not expired) OR under_review
  return (
    list.find(
      (d) => d.status === "pending" || d.status === "under_review"
    ) ?? null
  );
}

export function getMockDepositById(id: string): DepositRequest | null {
  const list = syncMockDepositsExpiry();
  return list.find((d) => d.id === id) ?? null;
}

export function createMockDeposit(params: {
  paymentMethodId: string;
  amount: number;
  senderNumber: string;
}): DepositRequest {
  const existingActive = getActiveMockDeposit();
  if (existingActive) {
    throw new Error("لديك طلب إيداع نشط بالفعل. يرجى إتمامه أولاً.");
  }

  const method = MOCK_PAYMENT_METHODS.find(
    (m) => m.id === params.paymentMethodId
  );
  if (!method) {
    throw new Error("وسيلة الدفع المختارة غير متاحة.");
  }

  const now = Date.now();
  const created: DepositRequest = {
    id: `dep_${now}`,
    depositNumber: `DEP-2026-${String(now).slice(-4)}`,
    amount: params.amount,
    paymentMethod: method.name,
    senderNumber: params.senderNumber,
    status: "pending",
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + DEPOSIT_EXPIRY_MS).toISOString(),
    receiptUrl: null,
    receiptUploadedAt: null,
    receiverTitle: method.receiverTitle,
    receiverAccount: method.receiverAccount,
  };

  mockDepositsStore = [created, ...mockDepositsStore];
  return created;
}

export function uploadMockDepositReceipt(params: {
  depositId: string;
  receiptUri: string;
}): DepositRequest {
  syncMockDepositsExpiry();
  const target = mockDepositsStore.find((d) => d.id === params.depositId);
  if (!target) {
    throw new Error("طلب الإيداع غير موجود.");
  }
  if (target.status === "expired") {
    throw new Error("انتهت مهلة الطلب، يرجى إنشاء طلب جديد.");
  }
  if (target.status !== "pending") {
    throw new Error("لا يمكن رفع إيصال لهذا الطلب في حالته الحالية.");
  }

  const updated: DepositRequest = {
    ...target,
    status: "under_review",
    receiptUrl: params.receiptUri,
    receiptUploadedAt: new Date().toISOString(),
  };
  mockDepositsStore = mockDepositsStore.map((d) =>
    d.id === params.depositId ? updated : d
  );
  return updated;
}
