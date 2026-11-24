import {
  buildReceiptVerificationReport,
  extractReceiptSignals,
  FORENSICS_ENGINE_VERSION,
  type ReceiptVerificationReport,
  type UnifiedVerificationReport,
} from "@/lib/receipt-verification";
import {
  analyzeCompressionAndEla,
  analyzeMetadata,
  analyzePixelForensics,
  analyzeSimilarityAndDuplicates,
  analyzeVisualConsistency,
  buildForensicFindingsAndAssessment,
  computePerceptualHash,
  computeSha256,
  detectWatermarks,
  inspectC2paCredentials,
  runAiGenerationDetector,
  type HistoricalReceiptRecord,
} from "@/lib/receipt-verification/forensics/engine";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:3001";

const WALLET_FINANCE_STORAGE_KEY = "rokn_wallet_finance_state_v2";

export type WalletStatus = "active" | "frozen";
export type Direction = "credit" | "debit";
export type TransactionType =
  | "deposit"
  | "order_payment"
  | "admin_credit"
  | "admin_debit"
  | "refund"
  | "code_redemption";

export type DepositStatus =
  | "pending"
  | "under_review"
  | "confirmed"
  | "approved"
  | "expired"
  | "rejected"
  | "cancelled"
  | "needs_new_receipt"
  | "escalated";

export type SenoCodeStatus =
  | "available"
  | "sold"
  | "redeemed"
  | "expired"
  | "blocked";
export type LedgerStatus = "posted" | "pending";

export interface DepositAuditLogEntry {
  id: string;
  adminId: string;
  adminName: string;
  action:
    | "approved"
    | "rejected"
    | "request_new_receipt"
    | "escalated_review"
    | "forensic_scan_executed";
  timestamp: string;
  reason?: string;
  internalNotes?: string;
  scanId?: string;
}

export type Wallet = {
  id: string;
  customerId: string;
  customerName: string;
  email: string;
  phone: string;
  balance: number;
  totalDeposits: number;
  totalSpending: number;
  totalRefunds: number;
  totalAdjustments: number;
  status: WalletStatus;
  lastTransactionAt: string;
};

export type WalletTransaction = {
  id: string;
  customerId: string;
  customerName: string;
  amount: number;
  direction: Direction;
  type: TransactionType;
  previousBalance: number;
  newBalance: number;
  reason: string;
  actor: string;
  createdAt: string;
  status: LedgerStatus;
  orderId?: string;
  depositId?: string;
  codeId?: string;
};

export type DepositRequest = {
  id: string;
  depositNumber?: string | null;
  customerId: string;
  customerCode?: string;
  customerName: string;
  contactEmail?: string;
  contactPhone?: string;
  amount: number;
  currency?: string;
  paymentAmount?: number;
  paymentCurrency?: string;
  paymentMethod: string;
  providerCategory?: "Binance" | "InstaPay" | "VodafoneCash" | "BankTransfer" | "Other";
  reference: string;
  senderAccount?: string;
  recipientAccount?: string;
  proof?: string;
  receiptUrl?: string | null;
  receiptHash?: string;
  ocrText?: string | null;
  ocrConfidence?: number | null;
  ocrStatus?: string | null;
  perceptualHash?: string;
  verificationStatus?: string;
  verificationScore?: number;
  verificationSummary?: string;
  processingState?:
    | "uploaded"
    | "queued"
    | "processing"
    | "completed"
    | "partially_completed"
    | "failed";
  note?: string;
  internalNotes?: string;
  status: DepositStatus;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  adminId?: string;
  rejectionReason?: string;
  auditHistory?: DepositAuditLogEntry[];
};

export type SenoCode = {
  id: string;
  dbId?: number;
  value: string;
  denomination: number;
  batchId: string;
  batchName: string;
  status: SenoCodeStatus;
  createdAt: string;
  expiresAt?: string;
  customerId?: string;
  customerName?: string;
  soldAt?: string;
  redeemedAt?: string;
  blockedAt?: string;
  blockedReason?: string;
};

export type SenoCodeRedemption = {
  id: string;
  codeId: string;
  customerId: string;
  customerName: string;
  denomination: number;
  transactionId: string;
  redeemedAt: string;
  status: "posted" | "failed" | "reversed";
  amount: number;
};

export type SenoCodeBatch = {
  id: string;
  name: string;
  denomination: number;
  quantity: number;
  createdAt: string;
  expiresAt?: string;
};

/**
 * Helper to build high-resolution SVG receipt data URLs with embedded OCR text nodes
 * so they render crisply in the Receipt Preview (with zoom/pan) AND can be parsed by the OCR & Forensics Engine.
 */
function buildReceiptSvgDataUrl(params: {
  theme: "binance" | "instapay" | "vodafone";
  headerTitle: string;
  subHeader: string;
  amountDisplay: string;
  statusBadge: string;
  rows: Array<{ label: string; value: string }>;
  footerNote: string;
  softwareTag?: string;
}): string {
  const bg =
    params.theme === "binance"
      ? "#0b0e11"
      : params.theme === "instapay"
        ? "#120924"
        : "#1a070a";
  const accent =
    params.theme === "binance"
      ? "#FCD535"
      : params.theme === "instapay"
        ? "#a855f7"
        : "#ef4444";
  const successColor = "#0ecb81";

  const rowsSvg = params.rows
    .map((r, idx) => {
      const y = 370 + idx * 72;
      return `
        <line x1="48" y1="${y - 24}" x2="672" y2="${y - 24}" stroke="#2b3139" stroke-width="1" />
        <text x="64" y="${y + 12}" fill="#848e9c" font-family="monospace, sans-serif" font-size="20">${r.label}</text>
        <text x="656" y="${y + 12}" fill="#eaecef" font-family="monospace, sans-serif" font-size="21" font-weight="bold" text-anchor="end">${r.value}</text>
      `;
    })
    .join("");

  const metaComment = params.softwareTag
    ? `<!-- Software: ${params.softwareTag} -->`
    : "";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1120" width="720" height="1120">
    ${metaComment}
    <rect width="720" height="1120" fill="${bg}" rx="28" />
    <rect x="24" y="24" width="672" height="1072" fill="none" stroke="${accent}" stroke-opacity="0.25" stroke-width="2" rx="22" />
    <circle cx="360" cy="110" r="42" fill="${successColor}" fill-opacity="0.15" stroke="${successColor}" stroke-width="3" />
    <path d="M342 110 L355 123 L382 96" fill="none" stroke="${successColor}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
    <text x="360" y="185" fill="${accent}" font-family="sans-serif" font-size="28" font-weight="bold" text-anchor="middle">${params.headerTitle}</text>
    <text x="360" y="220" fill="#848e9c" font-family="sans-serif" font-size="18" text-anchor="middle">${params.subHeader}</text>
    <text x="360" y="280" fill="#ffffff" font-family="monospace, sans-serif" font-size="46" font-weight="bold" text-anchor="middle">${params.amountDisplay}</text>
    <rect x="260" y="302" width="200" height="36" rx="18" fill="${successColor}" fill-opacity="0.18" />
    <text x="360" y="326" fill="${successColor}" font-family="sans-serif" font-size="18" font-weight="bold" text-anchor="middle">${params.statusBadge}</text>
    ${rowsSvg}
    <rect x="48" y="960" width="624" height="84" rx="14" fill="#181a20" stroke="#2b3139" stroke-width="1" />
    <text x="360" y="1008" fill="#848e9c" font-family="sans-serif" font-size="17" text-anchor="middle">${params.footerNote}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Deterministically builds a full UnifiedVerificationReport + ReceiptVerificationReport for seeded items.
 */
function buildPrecomputedVerificationSummary(params: {
  depositId: string;
  svgDataUrl: string;
  ocrText: string;
  expectedAmount: number;
  expectedReference: string;
  expectedRecipient?: string;
  paymentMethod: string;
  historicalRecords?: HistoricalReceiptRecord[];
  scanIndex: number;
}): {
  sha256: string;
  perceptualHash: string;
  verdict: string;
  score: number;
  summaryJson: string;
} {
  const commaIdx = params.svgDataUrl.indexOf(",");
  const rawXml =
    commaIdx !== -1
      ? decodeURIComponent(params.svgDataUrl.slice(commaIdx + 1))
      : params.svgDataUrl;
  const bytes = new TextEncoder().encode(rawXml);
  const width = 720;
  const height = 1120;

  const sha256 = computeSha256(bytes);
  const perceptualHash = computePerceptualHash(bytes, width, height);
  const signals = extractReceiptSignals(params.ocrText);
  const tx = signals.structuredTransaction;

  const metadata = analyzeMetadata(bytes, "image/svg+xml");
  const c2pa = inspectC2paCredentials(bytes);
  const watermark = detectWatermarks(bytes, signals.normalizedText);
  const compression = analyzeCompressionAndEla(
    bytes,
    "image/svg+xml",
    width,
    height
  );
  const { noise, cloning } = analyzePixelForensics(
    bytes,
    width,
    height,
    compression.ela_anomaly_regions
  );
  const aiDetection = runAiGenerationDetector(
    bytes,
    width,
    height,
    metadata,
    c2pa
  );
  const visualConsistency = analyzeVisualConsistency({
    width,
    height,
    fileSizeBytes: bytes.length,
    provider: signals.detectedProviderId,
    ocrText: signals.normalizedText,
    transaction: tx,
    expectedAmount: params.expectedAmount,
    hasExif: metadata.has_exif,
  });
  const duplicateDetection = analyzeSimilarityAndDuplicates({
    currentDepositId: params.depositId,
    sha256,
    perceptualHash,
    transactionId: tx.transaction_id,
    orderId: tx.order_id,
    historicalRecords: params.historicalRecords || [],
  });

  const forensicAssessment = buildForensicFindingsAndAssessment({
    metadata,
    c2pa,
    watermark,
    compression,
    noise,
    cloning,
    aiDetection,
    visualConsistency,
    duplicateDetection,
  });

  const amountMatches =
    tx.amount !== null
      ? Math.abs(tx.amount - params.expectedAmount) < 0.01
      : null;
  const refMatches =
    params.expectedReference &&
    [tx.transaction_id, tx.order_id, ...signals.detectedReferences].some(
      (r) =>
        r &&
        r.toLowerCase().replace(/[\s-]/g, "") ===
          params.expectedReference.toLowerCase().replace(/[\s-]/g, "")
    );
  const recMatches =
    params.expectedRecipient &&
    [tx.recipient_uid, tx.recipient_account].some(
      (r) =>
        r &&
        r.toLowerCase().replace(/[\s-]/g, "") ===
          params.expectedRecipient!.toLowerCase().replace(/[\s-]/g, "")
    );

  const unifiedReport: UnifiedVerificationReport = {
    scan_id: `SCAN-2026-00${params.scanIndex}`,
    engine_version: FORENSICS_ENGINE_VERSION,
    processing_state: "completed",
    processing_time_ms: 84,
    scanned_at: "2026-11-18T21:30:00.000Z",
    provider: signals.detectedProviderId,
    transaction_type: signals.transactionType,
    image: {
      width,
      height,
      mime_type: "image/svg+xml",
      extension: ".svg",
      file_size_bytes: bytes.length,
      sha256,
      perceptual_hash: perceptualHash,
    },
    ocr: {
      available: true,
      engine: "Windows.Media.Ocr.OcrEngine (en-US + ar-SA)",
      language: "ar+en",
      languages_available: ["en-US", "ar-SA"],
      processing_time_ms: 62,
      text_en: params.ocrText,
      text_ar: "",
      text: signals.normalizedText,
      warnings: [],
      extracted_fields:
        signals.detectedProviderId === "Binance"
          ? signals.binanceAnalysis.extractedFields
          : signals.detectedProviderId === "InstaPay"
            ? signals.instaPayAnalysis.extractedFields
            : {
                provider: signals.detectedProvider,
                amount: tx.amount,
                currency: tx.currency,
                transaction_id: tx.transaction_id,
                status: tx.status,
              },
    },
    transaction: tx,
    comparison_with_request: {
      expected_amount: params.expectedAmount,
      amount_matches: amountMatches,
      expected_reference: params.expectedReference,
      reference_matches: Boolean(refMatches),
      expected_recipient: params.expectedRecipient || null,
      recipient_matches:
        params.expectedRecipient !== undefined ? Boolean(recMatches) : null,
      provider_matches_method: true,
    },
    forensics: {
      overall_assessment: forensicAssessment.overall_assessment,
      summary_ar: forensicAssessment.summary_ar,
      findings: forensicAssessment.findings,
      metadata,
      c2pa,
      watermark,
      compression,
      noise_analysis: noise,
      clone_detection: cloning,
      ai_detection: aiDetection,
      visual_consistency: visualConsistency,
      duplicate_detection: duplicateDetection,
    },
    financial_verification: {
      ocr_verified: Boolean(amountMatches && refMatches),
      api_verified: false,
      api_verification: "not_performed",
      api_verification_note:
        "التحقق عبر API غير مفعل تلقائياً — يلزم مطابقة المبلغ ورقم العملية يدوياً من محفظة المتجر قبل الاعتماد.",
      funds_received: "unknown",
    },
    review: {
      mode: "manual",
      required: true,
      decision: null,
      reviewer_id: null,
      reviewed_at: null,
      rejection_reason: null,
      notes: null,
    },
  };

  const isDup =
    duplicateDetection.exact_file_duplicate ||
    duplicateDetection.duplicate_transaction_id ||
    duplicateDetection.duplicate_order_id;

  const report: ReceiptVerificationReport = buildReceiptVerificationReport(
    {
      sha256,
      perceptualHash,
      mimeType: "image/svg+xml",
      extension: ".svg",
      fileSizeBytes: bytes.length,
      width,
      height,
      ocrAvailable: true,
      ocrText: signals.normalizedText,
      isDuplicate: isDup,
      duplicateOfDepositId:
        duplicateDetection.exact_duplicate_deposit_id ||
        duplicateDetection.duplicate_transaction_deposit_id ||
        duplicateDetection.duplicate_order_deposit_id ||
        undefined,
      checkedAt: "2026-11-18T21:30:00.000Z",
      unifiedReport,
    },
    {
      depositId: params.depositId,
      expectedAmount: params.expectedAmount,
      expectedReference: params.expectedReference,
      paymentMethod: params.paymentMethod,
      instructionValues: params.expectedRecipient
        ? [params.expectedRecipient]
        : [],
    }
  );

  return {
    sha256,
    perceptualHash,
    verdict: report.verdict,
    score: report.score,
    summaryJson: JSON.stringify(report),
  };
}

// Build realistic initial Roken Rawqan Store receipts
const binanceUidSvg = buildReceiptSvgDataUrl({
  theme: "binance",
  headerTitle: "BINANCE",
  subHeader: "Internal Transfer · Payment Successful",
  amountDisplay: "-10 USDT",
  statusBadge: "Completed",
  rows: [
    { label: "Transaction Type", value: "Internal Transfer (UID)" },
    { label: "Recipient's Name", value: "RokenRawqan_Store" },
    { label: "Recipient's Binance UID", value: "1123341871" },
    { label: "Order ID", value: "466222232707153920" },
    { label: "Payment Method", value: "Spot Account" },
    { label: "Fee", value: "0 USDT (Free)" },
    { label: "Date", value: "2026-11-18 20:45:12" },
  ],
  footerNote: "Binance UID Instant Internal Transfer · No Blockchain Fee",
});

const binanceUidOcr =
  "BINANCE Payment Successful -10 USDT Completed Recipient's Name RokenRawqan_Store Recipient's Binance UID 1123341871 Order ID 466222232707153920 Payment Method Spot Account Date 2026-11-18 20:45:12";

const binanceUidPre = buildPrecomputedVerificationSummary({
  depositId: "DEP-2026-901",
  svgDataUrl: binanceUidSvg,
  ocrText: binanceUidOcr,
  expectedAmount: 10,
  expectedReference: "466222232707153920",
  expectedRecipient: "1123341871",
  paymentMethod: "Binance Pay / UID (USDT)",
  scanIndex: 1,
});

const instapaySvg = buildReceiptSvgDataUrl({
  theme: "instapay",
  headerTitle: "InstaPay Egypt · إنستاباي",
  subHeader: "شبكة المدفوعات اللحظية (IPN)",
  amountDisplay: "1,250.00 EGP",
  statusBadge: "معاملة ناجحة · Successful",
  rows: [
    { label: "من (Sender IPA)", value: "ahmed.khalil@instapay" },
    { label: "إلى (Recipient IPA)", value: "roknrawqan@instapay" },
    { label: "المستفيد", value: "ركن روقان ستور" },
    { label: "Reference Number", value: "411902837465" },
    { label: "التاريخ والوقت", value: "18 Nov 2026 09:12 PM" },
  ],
  footerNote: "Powered by Instant Payment Network (IPN) - Central Bank of Egypt",
});

const instapayOcr =
  "InstaPay إنستاباي شبكة المدفوعات اللحظية معاملة ناجحة Transaction Successful 1,250.00 EGP From ahmed.khalil@instapay To roknrawqan@instapay Reference Number 411902837465 18 Nov 2026 09:12 PM";

const instapayPre = buildPrecomputedVerificationSummary({
  depositId: "DEP-2026-902",
  svgDataUrl: instapaySvg,
  ocrText: instapayOcr,
  expectedAmount: 1250,
  expectedReference: "411902837465",
  expectedRecipient: "roknrawqan@instapay",
  paymentMethod: "InstaPay (إنستاباي)",
  scanIndex: 2,
});

const binanceTrc20Svg = buildReceiptSvgDataUrl({
  theme: "binance",
  headerTitle: "BINANCE CRYPTO DEPOSIT",
  subHeader: "USDT Deposit Details",
  amountDisplay: "50.00 USDT",
  statusBadge: "Completed",
  rows: [
    { label: "Network", value: "TRX (TRC20)" },
    { label: "Confirmations", value: "19/19" },
    { label: "Deposit Address", value: "TRoknRawqanStoreOfficialWallet9928X" },
    {
      label: "TxID",
      value: "8f4e9c21a7b3d6051e9a4c8b7d2f103948576a1b2c3d4e5f60718293a4b5c6d7",
    },
    { label: "Date", value: "2026-11-18 19:20:05" },
  ],
  footerNote: "Binance On-Chain TRC20 Deposit Confirmation",
});

const binanceTrc20Ocr =
  "BINANCE Crypto Deposit Completed 50.00 USDT Network TRC20 Confirmations 19/19 Address TRoknRawqanStoreOfficialWallet9928X TxID 8f4e9c21a7b3d6051e9a4c8b7d2f103948576a1b2c3d4e5f60718293a4b5c6d7 Date 2026-11-18 19:20:05";

const binanceTrc20Pre = buildPrecomputedVerificationSummary({
  depositId: "DEP-2026-903",
  svgDataUrl: binanceTrc20Svg,
  ocrText: binanceTrc20Ocr,
  expectedAmount: 50,
  expectedReference:
    "8f4e9c21a7b3d6051e9a4c8b7d2f103948576a1b2c3d4e5f60718293a4b5c6d7",
  expectedRecipient: "TRoknRawqanStoreOfficialWallet9928X",
  paymentMethod: "USDT (TRC20 - Binance)",
  scanIndex: 3,
});

const vodafoneSvg = buildReceiptSvgDataUrl({
  theme: "vodafone",
  headerTitle: "Vodafone Cash · فودافون كاش",
  subHeader: "إيصال تحويل أموال محفظة إلكترونية",
  amountDisplay: "600.00 EGP",
  statusBadge: "تم التحويل بنجاح",
  rows: [
    { label: "رقم المحفظة المحول منها", value: "01065432198" },
    { label: "رقم المحفظة المستلمة", value: "01023456789" },
    { label: "رقم العملية المرجعي", value: "001928374655" },
    { label: "الرسوم", value: "0.00 ج.م" },
    { label: "التاريخ", value: "2026-11-18 18:10:00" },
  ],
  footerNote: "Ana Vodafone Cash Electronic Wallet Receipt",
});

const vodafoneOcr =
  "Vodafone Cash فودافون كاش تم التحويل بنجاح المبلغ 600.00 EGP من 01065432198 إلى 01023456789 رقم العملية 001928374655 Date 2026-11-18 18:10:00";

const vodafonePre = buildPrecomputedVerificationSummary({
  depositId: "DEP-2026-904",
  svgDataUrl: vodafoneSvg,
  ocrText: vodafoneOcr,
  expectedAmount: 600,
  expectedReference: "001928374655",
  expectedRecipient: "01023456789",
  paymentMethod: "فودافون كاش (Vodafone Cash)",
  scanIndex: 4,
});

const binanceP2pSvg = buildReceiptSvgDataUrl({
  theme: "binance",
  headerTitle: "BINANCE P2P ORDER",
  subHeader: "Buy USDT · Order Completed",
  amountDisplay: "100.00 USDT",
  statusBadge: "Completed",
  rows: [
    { label: "Fiat Amount", value: "5,000.00 EGP" },
    { label: "Price", value: "50.00 EGP" },
    { label: "Order ID", value: "20584930219485761230" },
    { label: "Counterparty", value: "RokenRawqan_Merchant" },
    { label: "Payment Method", value: "InstaPay" },
    { label: "Date", value: "2026-11-18 16:40:00" },
  ],
  footerNote: "Binance P2P Escrow Verified Order Summary",
});

const binanceP2pOcr =
  "BINANCE P2P Buy USDT Completed 100.00 USDT Fiat Amount 5000.00 EGP Price 50.00 EGP Order ID 20584930219485761230 Counterparty RokenRawqan_Merchant Payment Method InstaPay Date 2026-11-18 16:40:00";

const binanceP2pPre = buildPrecomputedVerificationSummary({
  depositId: "DEP-2026-905",
  svgDataUrl: binanceP2pSvg,
  ocrText: binanceP2pOcr,
  expectedAmount: 100,
  expectedReference: "20584930219485761230",
  paymentMethod: "Binance P2P (USDT)",
  scanIndex: 5,
});

const suspiciousEditedSvg = buildReceiptSvgDataUrl({
  theme: "binance",
  headerTitle: "BINANCE",
  subHeader: "Internal Transfer · Edited Copy",
  amountDisplay: "-10 USDT",
  statusBadge: "Completed",
  rows: [
    { label: "Recipient's Name", value: "RokenRawqan_Store" },
    { label: "Recipient's Binance UID", value: "1123341871" },
    { label: "Order ID", value: "466222232707153920" },
    { label: "Payment Method", value: "Spot Account" },
    { label: "Date", value: "2026-11-18 21:15:00" },
  ],
  footerNote: "Modified Receipt Test Case",
  softwareTag: "Adobe Photoshop 2026",
});

const suspiciousPre = buildPrecomputedVerificationSummary({
  depositId: "DEP-2026-906",
  svgDataUrl: suspiciousEditedSvg,
  ocrText: binanceUidOcr,
  expectedAmount: 25, // Customer claimed 25 USDT while receipt says 10 USDT and reuses Order ID 466222232707153920!
  expectedReference: "466222232707153920",
  expectedRecipient: "1123341871",
  paymentMethod: "Binance Pay / UID (USDT)",
  historicalRecords: [
    {
      depositId: "DEP-2026-901",
      sha256: binanceUidPre.sha256,
      perceptualHash: binanceUidPre.perceptualHash,
      transactionId: "466222232707153920",
      orderId: "466222232707153920",
      status: "pending",
    },
  ],
  scanIndex: 6,
});

const INITIAL_WALLETS: Wallet[] = [
  {
    id: "WAL-101",
    customerId: "CUS-101",
    customerName: "أحمد خليل المنصوري",
    email: "ahmed.khalil@roknrawqan.com",
    phone: "01012345678",
    balance: 2450,
    totalDeposits: 4200,
    totalSpending: 1750,
    totalRefunds: 0,
    totalAdjustments: 0,
    status: "active",
    lastTransactionAt: "2026-11-18T21:15:00.000Z",
  },
  {
    id: "WAL-102",
    customerId: "CUS-102",
    customerName: "محمد طارق الشناوي",
    email: "m.tarek@roknrawqan.com",
    phone: "01098765432",
    balance: 1850,
    totalDeposits: 3100,
    totalSpending: 1250,
    totalRefunds: 0,
    totalAdjustments: 0,
    status: "active",
    lastTransactionAt: "2026-11-18T20:45:00.000Z",
  },
  {
    id: "WAL-103",
    customerId: "CUS-103",
    customerName: "سارة محمود عبد العزيز",
    email: "sara.mahmoud@roknrawqan.com",
    phone: "01122334455",
    balance: 5400,
    totalDeposits: 7900,
    totalSpending: 2500,
    totalRefunds: 0,
    totalAdjustments: 0,
    status: "active",
    lastTransactionAt: "2026-11-18T19:20:00.000Z",
  },
  {
    id: "WAL-104",
    customerId: "CUS-104",
    customerName: "عمر حسام الدين",
    email: "omar.hossam@roknrawqan.com",
    phone: "01065432198",
    balance: 600,
    totalDeposits: 1600,
    totalSpending: 1000,
    totalRefunds: 0,
    totalAdjustments: 0,
    status: "active",
    lastTransactionAt: "2026-11-18T18:10:00.000Z",
  },
  {
    id: "WAL-105",
    customerId: "CUS-105",
    customerName: "كريم عادل النجار",
    email: "karim.adel@roknrawqan.com",
    phone: "01288776655",
    balance: 120,
    totalDeposits: 500,
    totalSpending: 380,
    totalRefunds: 0,
    totalAdjustments: 0,
    status: "active",
    lastTransactionAt: "2026-11-18T17:00:00.000Z",
  },
];

const INITIAL_DEPOSITS: DepositRequest[] = [
  {
    id: "DEP-2026-901",
    customerId: "CUS-102",
    customerName: "محمد طارق الشناوي",
    contactEmail: "m.tarek@roknrawqan.com",
    contactPhone: "01098765432",
    amount: 500,
    currency: "EGP",
    paymentAmount: 10,
    paymentCurrency: "USDT",
    paymentMethod: "Binance Pay / UID (USDT)",
    providerCategory: "Binance",
    reference: "466222232707153920",
    senderAccount: "Spot Account (UID Transfer)",
    recipientAccount: "1123341871 (RokenRawqan_Store)",
    proof: binanceUidSvg,
    receiptHash: binanceUidPre.sha256,
    perceptualHash: binanceUidPre.perceptualHash,
    verificationStatus: binanceUidPre.verdict,
    verificationScore: binanceUidPre.score,
    verificationSummary: binanceUidPre.summaryJson,
    processingState: "completed",
    note: "تحويل داخلي Binance UID بقيمة 10 USDT (يعادل 500 ج.م رصيد متجر)",
    status: "pending",
    createdAt: "2026-11-18T20:46:00.000Z",
    auditHistory: [
      {
        id: "AUD-901-1",
        adminId: "SYSTEM-OCR-WORKER",
        adminName: "محرك الفحص الجنائي الآلي",
        action: "forensic_scan_executed",
        timestamp: "2026-11-18T20:46:04.000Z",
        scanId: "SCAN-2026-001",
        internalNotes:
          "تم استخراج UID (1123341871) و Order ID (466222232707153920) والمبلغ (10 USDT). بانتظار الاعتماد اليدوي.",
      },
    ],
  },
  {
    id: "DEP-2026-902",
    customerId: "CUS-101",
    customerName: "أحمد خليل المنصوري",
    contactEmail: "ahmed.khalil@roknrawqan.com",
    contactPhone: "01012345678",
    amount: 1250,
    currency: "EGP",
    paymentAmount: 1250,
    paymentCurrency: "EGP",
    paymentMethod: "InstaPay (إنستاباي)",
    providerCategory: "InstaPay",
    reference: "411902837465",
    senderAccount: "ahmed.khalil@instapay",
    recipientAccount: "roknrawqan@instapay",
    proof: instapaySvg,
    receiptHash: instapayPre.sha256,
    perceptualHash: instapayPre.perceptualHash,
    verificationStatus: instapayPre.verdict,
    verificationScore: instapayPre.score,
    verificationSummary: instapayPre.summaryJson,
    processingState: "completed",
    note: "تحويل لحظي عبر تطبيق إنستاباي مصر",
    status: "pending",
    createdAt: "2026-11-18T21:13:00.000Z",
    auditHistory: [
      {
        id: "AUD-902-1",
        adminId: "SYSTEM-OCR-WORKER",
        adminName: "محرك الفحص الجنائي الآلي",
        action: "forensic_scan_executed",
        timestamp: "2026-11-18T21:13:03.000Z",
        scanId: "SCAN-2026-002",
        internalNotes:
          "تم التحقق من قالب InstaPay Egypt ومطابقة المبلغ 1,250.00 ج.م والمرجع 411902837465.",
      },
    ],
  },
  {
    id: "DEP-2026-903",
    customerId: "CUS-103",
    customerName: "سارة محمود عبد العزيز",
    contactEmail: "sara.mahmoud@roknrawqan.com",
    contactPhone: "01122334455",
    amount: 2500,
    currency: "EGP",
    paymentAmount: 50,
    paymentCurrency: "USDT",
    paymentMethod: "USDT (TRC20 - Binance)",
    providerCategory: "Binance",
    reference:
      "8f4e9c21a7b3d6051e9a4c8b7d2f103948576a1b2c3d4e5f60718293a4b5c6d7",
    senderAccount: "Binance Spot Wallet",
    recipientAccount: "TRoknRawqanStoreOfficialWallet9928X",
    proof: binanceTrc20Svg,
    receiptHash: binanceTrc20Pre.sha256,
    perceptualHash: binanceTrc20Pre.perceptualHash,
    verificationStatus: binanceTrc20Pre.verdict,
    verificationScore: binanceTrc20Pre.score,
    verificationSummary: binanceTrc20Pre.summaryJson,
    processingState: "completed",
    note: "إيداع شبكي TRC20 بقيمة 50 USDT (19/19 تاكيدات)",
    status: "pending",
    createdAt: "2026-11-18T19:22:00.000Z",
    auditHistory: [],
  },
  {
    id: "DEP-2026-904",
    customerId: "CUS-104",
    customerName: "عمر حسام الدين",
    contactEmail: "omar.hossam@roknrawqan.com",
    contactPhone: "01065432198",
    amount: 600,
    currency: "EGP",
    paymentAmount: 600,
    paymentCurrency: "EGP",
    paymentMethod: "فودافون كاش (Vodafone Cash)",
    providerCategory: "VodafoneCash",
    reference: "001928374655",
    senderAccount: "01065432198",
    recipientAccount: "01023456789",
    proof: vodafoneSvg,
    receiptHash: vodafonePre.sha256,
    perceptualHash: vodafonePre.perceptualHash,
    verificationStatus: vodafonePre.verdict,
    verificationScore: vodafonePre.score,
    verificationSummary: vodafonePre.summaryJson,
    processingState: "completed",
    note: "المرسل: 01065432198",
    status: "approved",
    createdAt: "2026-11-18T18:11:00.000Z",
    reviewedAt: "2026-11-18T18:15:00.000Z",
    reviewedBy: "م. أحمد الشامي (Super Admin)",
    adminId: "ADM-001",
    internalNotes: "تم التأكد من رسالة فودافون كاش على الخط الرسمي رقم 1.",
    auditHistory: [
      {
        id: "AUD-904-1",
        adminId: "ADM-001",
        adminName: "م. أحمد الشامي (Super Admin)",
        action: "approved",
        timestamp: "2026-11-18T18:15:00.000Z",
        internalNotes: "تم التأكد من رسالة فودافون كاش على الخط الرسمي رقم 1.",
      },
    ],
  },
  {
    id: "DEP-2026-905",
    customerId: "CUS-103",
    customerName: "سارة محمود عبد العزيز",
    contactEmail: "sara.mahmoud@roknrawqan.com",
    contactPhone: "01122334455",
    amount: 5000,
    currency: "EGP",
    paymentAmount: 100,
    paymentCurrency: "USDT",
    paymentMethod: "Binance P2P (USDT)",
    providerCategory: "Binance",
    reference: "20584930219485761230",
    senderAccount: "Binance P2P Buyer",
    recipientAccount: "RokenRawqan_Merchant",
    proof: binanceP2pSvg,
    receiptHash: binanceP2pPre.sha256,
    perceptualHash: binanceP2pPre.perceptualHash,
    verificationStatus: binanceP2pPre.verdict,
    verificationScore: binanceP2pPre.score,
    verificationSummary: binanceP2pPre.summaryJson,
    processingState: "completed",
    note: "صفقة Binance P2P مكتملة بقيمة 100 USDT",
    status: "approved",
    createdAt: "2026-11-18T16:45:00.000Z",
    reviewedAt: "2026-11-18T16:52:00.000Z",
    reviewedBy: "م. أحمد الشامي (Super Admin)",
    adminId: "ADM-001",
    internalNotes: "تم تحرير الضمان في P2P وإضافة الرصيد.",
    auditHistory: [],
  },
  {
    id: "DEP-2026-906",
    customerId: "CUS-105",
    customerName: "كريم عادل النجار",
    contactEmail: "karim.adel@roknrawqan.com",
    contactPhone: "01288776655",
    amount: 1250,
    currency: "EGP",
    paymentAmount: 25,
    paymentCurrency: "USDT",
    paymentMethod: "Binance Pay / UID (USDT)",
    providerCategory: "Binance",
    reference: "466222232707153920",
    senderAccount: "Spot Account",
    recipientAccount: "1123341871",
    proof: suspiciousEditedSvg,
    receiptHash: suspiciousPre.sha256,
    perceptualHash: suspiciousPre.perceptualHash,
    verificationStatus: "warning",
    verificationScore: suspiciousPre.score,
    verificationSummary: suspiciousPre.summaryJson,
    processingState: "completed",
    note: "طلب شحن 25 USDT — تم رصد إعادة استخدام Order ID واختلاف المبلغ وبصمة Photoshop",
    status: "pending",
    createdAt: "2026-11-18T21:18:00.000Z",
    auditHistory: [
      {
        id: "AUD-906-1",
        adminId: "SYSTEM-FORENSICS",
        adminName: "Image Forensics Engine v2.5",
        action: "forensic_scan_executed",
        timestamp: "2026-11-18T21:18:05.000Z",
        scanId: "SCAN-2026-006",
        internalNotes:
          "تحذير جنائي: إعادة استخدام Order ID (466222232707153920) من الطلب DEP-2026-901 + رصد بصمة Adobe Photoshop + اختلاف المبلغ المطلوب (25 USDT) عن المقروء (10 USDT).",
      },
    ],
  },
];

const INITIAL_TRANSACTIONS: WalletTransaction[] = [
  {
    id: "TXN-DEP-904",
    customerId: "CUS-104",
    customerName: "عمر حسام الدين",
    amount: 600,
    direction: "credit",
    type: "deposit",
    previousBalance: 0,
    newBalance: 600,
    reason: "إيداع معتمد (فودافون كاش)",
    actor: "م. أحمد الشامي (Super Admin)",
    createdAt: "2026-11-18T18:15:00.000Z",
    status: "posted",
    depositId: "DEP-2026-904",
  },
  {
    id: "TXN-DEP-905",
    customerId: "CUS-103",
    customerName: "سارة محمود عبد العزيز",
    amount: 5000,
    direction: "credit",
    type: "deposit",
    previousBalance: 400,
    newBalance: 5400,
    reason: "إيداع معتمد (Binance P2P - 100 USDT)",
    actor: "م. أحمد الشامي (Super Admin)",
    createdAt: "2026-11-18T16:52:00.000Z",
    status: "posted",
    depositId: "DEP-2026-905",
  },
];

const INITIAL_CODES: SenoCode[] = [
  {
    id: "ROKN-CODE-101",
    dbId: 101,
    value: "ROKN-50EGP-99A8B7C6",
    denomination: 50,
    batchId: "BAT-1",
    batchName: "ROKN",
    status: "available",
    createdAt: "2026-11-18T12:00:00.000Z",
  },
  {
    id: "ROKN-CODE-102",
    dbId: 102,
    value: "ROKN-100EGP-44D3E2F1",
    denomination: 100,
    batchId: "BAT-1",
    batchName: "ROKN",
    status: "available",
    createdAt: "2026-11-18T12:00:00.000Z",
  },
  {
    id: "ROKN-CODE-103",
    dbId: 103,
    value: "ROKN-200EGP-77C8B9A0",
    denomination: 200,
    batchId: "BAT-1",
    batchName: "ROKN",
    status: "redeemed",
    createdAt: "2026-11-17T15:00:00.000Z",
    redeemedAt: "2026-11-18T10:30:00.000Z",
    customerId: "CUS-101",
    customerName: "أحمد خليل المنصوري",
  },
];

const INITIAL_REDEMPTIONS: SenoCodeRedemption[] = [
  {
    id: "RED-103",
    codeId: "ROKN-200EGP-77C8B9A0",
    customerId: "CUS-101",
    customerName: "أحمد خليل المنصوري",
    denomination: 200,
    transactionId: "TXN-CODE-103",
    redeemedAt: "2026-11-18T10:30:00.000Z",
    status: "posted",
    amount: 200,
  },
];

const stamp = (days = 0) =>
  new Date(Date.now() - days * 86400000).toISOString();
let sequence = 2100;
const nextId = (prefix: string) =>
  `${prefix}-${++sequence}-${Date.now().toString(36).slice(-4)}`;

let wallets: Wallet[] = structuredClone(INITIAL_WALLETS);
let transactions: WalletTransaction[] = structuredClone(INITIAL_TRANSACTIONS);
let deposits: DepositRequest[] = structuredClone(INITIAL_DEPOSITS);
let codes: SenoCode[] = structuredClone(INITIAL_CODES);
let batches: SenoCodeBatch[] = [];
let redemptions: SenoCodeRedemption[] = structuredClone(INITIAL_REDEMPTIONS);

let frozenIds: string[] = [];
let savedAdjustments: WalletTransaction[] = [];

function persistLocalState() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      WALLET_FINANCE_STORAGE_KEY,
      JSON.stringify({
        wallets,
        transactions,
        deposits,
        codes,
        redemptions,
        frozenIds,
      })
    );
    window.dispatchEvent(new Event("rokn-deposits-updated"));
  } catch {
    // ignore storage errors
  }
}

function loadLocalStateIfAvailable() {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(WALLET_FINANCE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as {
      wallets?: Wallet[];
      transactions?: WalletTransaction[];
      deposits?: DepositRequest[];
      codes?: SenoCode[];
      redemptions?: SenoCodeRedemption[];
      frozenIds?: string[];
    };
    if (Array.isArray(parsed.wallets) && parsed.wallets.length > 0) {
      wallets = parsed.wallets;
    }
    if (Array.isArray(parsed.transactions)) {
      const seenIds = new Set<string>();
      transactions = parsed.transactions.filter((t) => {
        if (!t?.id || seenIds.has(t.id)) return false;
        seenIds.add(t.id);
        return true;
      });
    }
    if (Array.isArray(parsed.deposits) && parsed.deposits.length > 0) {
      deposits = parsed.deposits;
    }
    if (Array.isArray(parsed.codes)) {
      codes = parsed.codes;
    }
    if (Array.isArray(parsed.redemptions)) {
      redemptions = parsed.redemptions;
    }
    if (Array.isArray(parsed.frozenIds)) {
      frozenIds = parsed.frozenIds;
    }
  } catch {
    // ignore corrupted storage
  }
}

function saveCollection(_key: string, _data: unknown) {
  // Frontend-only mode: persisted in localStorage via persistLocalState()
}

export function replaceWalletMetaFromDb(data: {
  frozenIds?: string[];
  adjustments?: WalletTransaction[];
}) {
  if (Array.isArray(data.frozenIds)) {
    frozenIds = data.frozenIds;
    wallets = wallets.map((w) => ({
      ...w,
      status: frozenIds.includes(w.customerId) ? "frozen" : "active",
    }));
  }
  if (Array.isArray(data.adjustments)) {
    savedAdjustments = data.adjustments;
  }
}

export async function syncWalletFinanceFromBackend(): Promise<void> {
  loadLocalStateIfAvailable();
}

export const labels = {
  transaction: {
    deposit: "إيداع",
    order_payment: "دفع طلب",
    admin_credit: "إضافة إدارية",
    admin_debit: "خصم إداري",
    refund: "استرداد",
    code_redemption: "استرداد كود",
  },
  deposit: {
    pending: "بانتظار المراجعة",
    under_review: "قيد المراجعة",
    confirmed: "مؤكد",
    approved: "معتمد",
    expired: "منتهي المهلة",
    rejected: "مرفوض",
    cancelled: "ملغي",
    needs_new_receipt: "مطلوب إيصال جديد",
    escalated: "مراجعة إضافية متقدمة",
  },
  code: {
    available: "متاح",
    sold: "مباع",
    redeemed: "مستخدم",
    expired: "منتهي",
    blocked: "محظور",
  },
};

export const getWallets = () => wallets;
export const getWalletByCustomerId = (id: string) =>
  wallets.find((w) => w.customerId === id);
export const getWalletTransactions = (customerId?: string) =>
  customerId
    ? transactions.filter((t) => t.customerId === customerId)
    : transactions;
export const getWalletTransactionById = (id: string) =>
  transactions.find((t) => t.id === id);
export const getTransactionsByType = (type: TransactionType) =>
  transactions.filter((t) => t.type === type);
export const getDepositRequests = () => deposits;
export const getDepositRequestById = (id: string) =>
  deposits.find((d) => d.id === id);
export const getSenoCodes = () => codes;
export const getSenoCodeById = (id: string) => codes.find((c) => c.id === id);
export const getSenoCodeBatches = () => batches;
export const getSenoCodeRedemptions = () => redemptions;
export const getWalletStats = () => ({
  totalBalance: wallets.reduce((s, w) => s + w.balance, 0),
  deposits: wallets.reduce((s, w) => s + w.totalDeposits, 0),
  spending: wallets.reduce((s, w) => s + w.totalSpending, 0),
  pendingDeposits: deposits.filter(
    (d) => d.status === "pending" || d.status === "escalated"
  ).length,
  activeWallets: wallets.filter((w) => w.status === "active").length,
  transactions: transactions.length,
});

export type SenoCodeInventory = {
  denomination: number;
  available: number;
  sold: number;
  redeemed: number;
  expired: number;
  blocked: number;
};

export const getSenoCodeInventory = (): SenoCodeInventory[] => {
  const denoms = Array.from(
    new Set([10, 20, 25, 50, 100, 200, 500, ...codes.map((c) => c.denomination)])
  ).sort((a, b) => a - b);
  return denoms
    .map((denomination) => ({
      denomination,
      available: codes.filter(
        (c) => c.denomination === denomination && c.status === "available"
      ).length,
      sold: codes.filter(
        (c) => c.denomination === denomination && c.status === "sold"
      ).length,
      redeemed: codes.filter(
        (c) => c.denomination === denomination && c.status === "redeemed"
      ).length,
      expired: codes.filter(
        (c) => c.denomination === denomination && c.status === "expired"
      ).length,
      blocked: codes.filter(
        (c) => c.denomination === denomination && c.status === "blocked"
      ).length,
    }))
    .filter((x) => x.available + x.sold + x.redeemed + x.expired + x.blocked > 0);
};

/**
 * Atomic Manual Approval Operation
 * - Prevents double approval and duplicate wallet crediting.
 * - Records Administrator ID, Decision, Timestamp, and Internal Review Notes.
 */
export function approveDeposit(
  id: string,
  actor = "م. أحمد الشامي (Super Admin)",
  internalNotes = "",
  adminId = "ADM-001"
) {
  const deposit = deposits.find((d) => d.id === id);
  if (!deposit) return { ok: false as const, reason: "deposit_not_found" };

  // Idempotency guard: if already approved, never credit wallet twice
  const existingTx = transactions.find(
    (t) => t.depositId === id && t.type === "deposit"
  );
  if (deposit.status === "approved" || existingTx) {
    return {
      ok: true as const,
      alreadyApproved: true,
      transactionId: existingTx?.id,
    };
  }

  if (
    deposit.status !== "pending" &&
    deposit.status !== "escalated" &&
    deposit.status !== "needs_new_receipt"
  ) {
    return { ok: false as const, reason: "invalid_status" };
  }

  let wallet = wallets.find((w) => w.customerId === deposit.customerId);
  if (!wallet) {
    wallet = {
      id: `WAL-${deposit.customerId}`,
      customerId: deposit.customerId,
      customerName: deposit.customerName,
      email: deposit.contactEmail || "",
      phone: deposit.contactPhone || "",
      balance: 0,
      totalDeposits: 0,
      totalSpending: 0,
      totalRefunds: 0,
      totalAdjustments: 0,
      status: "active",
      lastTransactionAt: stamp(0),
    };
    wallets.unshift(wallet);
  }

  const nowIso = stamp(0);
  const previous = wallet.balance;
  wallet.balance = Number((wallet.balance + deposit.amount).toFixed(2));
  wallet.totalDeposits = Number(
    (wallet.totalDeposits + deposit.amount).toFixed(2)
  );
  wallet.lastTransactionAt = nowIso;

  deposit.status = "approved";
  deposit.reviewedAt = nowIso;
  deposit.reviewedBy = actor;
  deposit.adminId = adminId;
  if (internalNotes.trim()) {
    deposit.internalNotes = internalNotes.trim();
  }

  const auditEntry: DepositAuditLogEntry = {
    id: `AUD-${Date.now()}`,
    adminId,
    adminName: actor,
    action: "approved",
    timestamp: nowIso,
    internalNotes:
      internalNotes.trim() || "تمت المراجعة اليدوية واعتماد الإيداع.",
  };
  deposit.auditHistory = [auditEntry, ...(deposit.auditHistory || [])];

  // Update review block in unifiedReport if present
  if (deposit.verificationSummary) {
    try {
      const parsed = JSON.parse(
        deposit.verificationSummary
      ) as ReceiptVerificationReport;
      if (parsed.unifiedReport) {
        parsed.unifiedReport.review = {
          mode: "manual",
          required: true,
          decision: "approved",
          reviewer_id: adminId,
          reviewed_at: nowIso,
          rejection_reason: null,
          notes: internalNotes.trim() || null,
        };
        parsed.unifiedReport.financial_verification.funds_received =
          "confirmed_by_admin";
        deposit.verificationSummary = JSON.stringify(parsed);
      }
    } catch {
      // ignore JSON update errors
    }
  }

  const transactionId = nextId("TXN");
  transactions.unshift({
    id: transactionId,
    customerId: deposit.customerId,
    customerName: deposit.customerName,
    amount: deposit.amount,
    direction: "credit",
    type: "deposit",
    previousBalance: previous,
    newBalance: wallet.balance,
    reason: `إيداع معتمد (${deposit.paymentMethod})`,
    actor,
    createdAt: nowIso,
    status: "posted",
    depositId: id,
  });

  persistLocalState();

  return { ok: true as const, transactionId };
}

/**
 * Manual Rejection Operation
 */
export function rejectDeposit(
  id: string,
  reason = "لم يتم اعتماد الطلب",
  actor = "م. أحمد الشامي (Super Admin)",
  internalNotes = "",
  adminId = "ADM-001"
) {
  const d = deposits.find((x) => x.id === id);
  if (!d || d.status === "approved" || d.status === "rejected") return false;

  const nowIso = stamp(0);
  d.status = "rejected";
  d.rejectionReason = reason.trim() || "بيانات الإيصال غير مطابقة";
  d.reviewedAt = nowIso;
  d.reviewedBy = actor;
  d.adminId = adminId;
  if (internalNotes.trim()) {
    d.internalNotes = internalNotes.trim();
  }

  const auditEntry: DepositAuditLogEntry = {
    id: `AUD-${Date.now()}`,
    adminId,
    adminName: actor,
    action: "rejected",
    timestamp: nowIso,
    reason: d.rejectionReason,
    internalNotes: internalNotes.trim() || undefined,
  };
  d.auditHistory = [auditEntry, ...(d.auditHistory || [])];

  if (d.verificationSummary) {
    try {
      const parsed = JSON.parse(
        d.verificationSummary
      ) as ReceiptVerificationReport;
      if (parsed.unifiedReport) {
        parsed.unifiedReport.review = {
          mode: "manual",
          required: true,
          decision: "rejected",
          reviewer_id: adminId,
          reviewed_at: nowIso,
          rejection_reason: d.rejectionReason,
          notes: internalNotes.trim() || null,
        };
        d.verificationSummary = JSON.stringify(parsed);
      }
    } catch {
      // ignore
    }
  }

  persistLocalState();

  return true;
}

/**
 * Manual Decision: Request a New Receipt from Customer
 */
export function requestNewReceiptDeposit(
  id: string,
  reason = "يرجى رفع صورة إيصال أصلية واضحة بكامل التفاصيل",
  actor = "م. أحمد الشامي (Super Admin)",
  internalNotes = "",
  adminId = "ADM-001"
): boolean {
  const d = deposits.find((x) => x.id === id);
  if (!d || d.status === "approved") return false;

  const nowIso = stamp(0);
  d.status = "needs_new_receipt";
  d.rejectionReason = reason.trim();
  d.reviewedAt = nowIso;
  d.reviewedBy = actor;
  d.adminId = adminId;
  if (internalNotes.trim()) {
    d.internalNotes = internalNotes.trim();
  }

  const auditEntry: DepositAuditLogEntry = {
    id: `AUD-${Date.now()}`,
    adminId,
    adminName: actor,
    action: "request_new_receipt",
    timestamp: nowIso,
    reason: reason.trim(),
    internalNotes: internalNotes.trim() || undefined,
  };
  d.auditHistory = [auditEntry, ...(d.auditHistory || [])];

  if (d.verificationSummary) {
    try {
      const parsed = JSON.parse(
        d.verificationSummary
      ) as ReceiptVerificationReport;
      if (parsed.unifiedReport) {
        parsed.unifiedReport.review = {
          mode: "manual",
          required: true,
          decision: "request_new_receipt",
          reviewer_id: adminId,
          reviewed_at: nowIso,
          rejection_reason: reason.trim(),
          notes: internalNotes.trim() || null,
        };
        d.verificationSummary = JSON.stringify(parsed);
      }
    } catch {
      // ignore
    }
  }

  persistLocalState();
  return true;
}

/**
 * Manual Decision: Send Deposit for Additional Senior Financial Review
 */
export function escalateDepositForReview(
  id: string,
  notes = "يتطلب مطابقة إضافية من كشف الحساب البنكي / محفظة Binance الرئيسية",
  actor = "م. أحمد الشامي (Super Admin)",
  adminId = "ADM-001"
): boolean {
  const d = deposits.find((x) => x.id === id);
  if (!d || d.status === "approved") return false;

  const nowIso = stamp(0);
  d.status = "escalated";
  d.reviewedAt = nowIso;
  d.reviewedBy = actor;
  d.adminId = adminId;
  d.internalNotes = notes.trim();

  const auditEntry: DepositAuditLogEntry = {
    id: `AUD-${Date.now()}`,
    adminId,
    adminName: actor,
    action: "escalated_review",
    timestamp: nowIso,
    internalNotes: notes.trim(),
  };
  d.auditHistory = [auditEntry, ...(d.auditHistory || [])];

  if (d.verificationSummary) {
    try {
      const parsed = JSON.parse(
        d.verificationSummary
      ) as ReceiptVerificationReport;
      if (parsed.unifiedReport) {
        parsed.unifiedReport.review = {
          mode: "manual",
          required: true,
          decision: "escalated_review",
          reviewer_id: adminId,
          reviewed_at: nowIso,
          rejection_reason: null,
          notes: notes.trim(),
        };
        d.verificationSummary = JSON.stringify(parsed);
      }
    } catch {
      // ignore
    }
  }

  persistLocalState();
  return true;
}

/**
 * Updates a deposit request with a newly executed verification & forensics report.
 */
export function updateDepositVerificationReport(
  id: string,
  verification: ReceiptVerificationReport,
  newProofDataUrl?: string
): boolean {
  const d = deposits.find((x) => x.id === id);
  if (!d) return false;

  if (newProofDataUrl) {
    d.proof = newProofDataUrl;
  }
  d.receiptHash = verification.sha256;
  d.perceptualHash =
    verification.perceptualHash ||
    verification.unifiedReport?.image.perceptual_hash;
  d.verificationStatus = verification.verdict;
  d.verificationScore = verification.score;
  d.verificationSummary = JSON.stringify(verification);
  d.processingState =
    verification.unifiedReport?.processing_state || "completed";

  const auditEntry: DepositAuditLogEntry = {
    id: `AUD-${Date.now()}`,
    adminId: "SYSTEM-FORENSICS",
    adminName: "محرك الفحص الجنائي و OCR",
    action: "forensic_scan_executed",
    timestamp: new Date().toISOString(),
    scanId: verification.unifiedReport?.scan_id,
    internalNotes:
      verification.unifiedReport?.forensics.summary_ar ||
      `تم فحص الإيصال (${verification.score}%)`,
  };
  d.auditHistory = [auditEntry, ...(d.auditHistory || [])];

  persistLocalState();
  return true;
}

/**
 * Registers a new deposit submitted by a customer from `/wallet/deposit/[methodSlug]`.
 */
export function submitCustomerDepositRequest(input: {
  id?: string;
  customerName?: string;
  customerId?: string;
  amount: number;
  paymentAmount?: number;
  paymentCurrency?: string;
  paymentMethod: string;
  reference: string;
  senderAccount?: string;
  recipientAccount?: string;
  proofDataUrl?: string;
  note?: string;
}): DepositRequest {
  loadLocalStateIfAvailable();
  const id =
    input.id?.replace(/^#/, "") ||
    `DEP-2026-${Math.floor(100 + Math.random() * 899)}`;
  const nowIso = new Date().toISOString();

  const methodLower = input.paymentMethod.toLowerCase();
  const providerCategory: DepositRequest["providerCategory"] =
    methodLower.includes("binance") || methodLower.includes("usdt")
      ? "Binance"
      : methodLower.includes("instapay") || methodLower.includes("انستاباي")
        ? "InstaPay"
        : methodLower.includes("vodafone") || methodLower.includes("فودافون")
          ? "VodafoneCash"
          : methodLower.includes("bank") || methodLower.includes("بنك")
            ? "BankTransfer"
            : "Other";

  const created: DepositRequest = {
    id,
    customerId: input.customerId || "CUS-101",
    customerName: input.customerName || "أحمد خليل المنصوري",
    contactEmail: "ahmed.khalil@roknrawqan.com",
    contactPhone: input.senderAccount || "01012345678",
    amount: input.amount,
    currency: "EGP",
    paymentAmount: input.paymentAmount ?? input.amount,
    paymentCurrency: input.paymentCurrency || "EGP",
    paymentMethod: input.paymentMethod,
    providerCategory,
    reference: input.reference || "—",
    senderAccount: input.senderAccount,
    recipientAccount: input.recipientAccount,
    proof: input.proofDataUrl,
    processingState: input.proofDataUrl ? "uploaded" : "partially_completed",
    note: input.note,
    status: "pending",
    createdAt: nowIso,
    auditHistory: [],
  };

  deposits = [created, ...deposits];
  persistLocalState();
  return created;
}

export function getHistoricalReceiptRecords(): HistoricalReceiptRecord[] {
  return deposits.map((d) => {
    const report = d.verificationSummary
      ? (() => {
          try {
            return JSON.parse(
              d.verificationSummary
            ) as ReceiptVerificationReport;
          } catch {
            return null;
          }
        })()
      : null;

    return {
      depositId: d.id,
      sha256: d.receiptHash || report?.sha256,
      perceptualHash:
        d.perceptualHash ||
        report?.perceptualHash ||
        report?.unifiedReport?.image.perceptual_hash,
      transactionId:
        report?.unifiedReport?.transaction.transaction_id ||
        (d.reference !== "—" ? d.reference : undefined),
      orderId:
        report?.unifiedReport?.transaction.order_id ||
        (d.reference !== "—" ? d.reference : undefined),
      status: d.status,
    };
  });
}

export function creditWallet(
  customerId: string,
  amount: number,
  reason: string,
  actor = "الإدارة",
  reference?: Pick<WalletTransaction, "orderId" | "depositId" | "codeId">
) {
  return postWalletMovement(
    customerId,
    amount,
    "credit",
    "admin_credit",
    reason,
    actor,
    reference
  );
}

export function debitWallet(
  customerId: string,
  amount: number,
  reason: string,
  actor = "الإدارة",
  reference?: Pick<WalletTransaction, "orderId" | "depositId" | "codeId">
) {
  return postWalletMovement(
    customerId,
    amount,
    "debit",
    "admin_debit",
    reason,
    actor,
    reference
  );
}

function postWalletMovement(
  customerId: string,
  amount: number,
  direction: Direction,
  type: TransactionType,
  reason: string,
  actor: string,
  reference?: Pick<WalletTransaction, "orderId" | "depositId" | "codeId">
) {
  const wallet = wallets.find((w) => w.customerId === customerId);
  if (
    !wallet ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    (direction === "debit" && wallet.balance < amount)
  ) {
    return false;
  }
  const previous = wallet.balance;
  wallet.balance = Number(
    (wallet.balance + (direction === "credit" ? amount : -amount)).toFixed(2)
  );
  if (type === "admin_credit" || type === "admin_debit")
    wallet.totalAdjustments += amount;
  if (type === "refund") wallet.totalRefunds += amount;
  wallet.lastTransactionAt = stamp(0);

  const txn: WalletTransaction = {
    id: `TXN-ADJ-${Date.now()}`,
    customerId,
    customerName: wallet.customerName,
    amount,
    direction,
    type,
    previousBalance: previous,
    newBalance: wallet.balance,
    reason:
      reason.trim() ||
      (direction === "credit"
        ? "إضافة إدارية للرصيد"
        : "خصم إداري من الرصيد"),
    actor,
    createdAt: stamp(0),
    status: "posted",
    ...reference,
  };
  transactions.unshift(txn);
  if (type === "admin_credit" || type === "admin_debit") {
    savedAdjustments = [txn, ...savedAdjustments];
    saveCollection("wallet_adjustments", savedAdjustments);
  }
  persistLocalState();

  return true;
}

export function adjustWallet(
  customerId: string,
  amount: number,
  direction: Direction,
  reason: string
) {
  return direction === "credit"
    ? creditWallet(customerId, amount, reason)
    : debitWallet(customerId, amount, reason);
}

export function toggleWalletFreeze(customerId: string) {
  const w = wallets.find((x) => x.customerId === customerId);
  if (!w) return false;
  w.status = w.status === "active" ? "frozen" : "active";
  frozenIds =
    w.status === "frozen"
      ? Array.from(new Set([...frozenIds, customerId]))
      : frozenIds.filter((id) => id !== customerId);
  saveCollection("wallet_frozen", frozenIds);
  persistLocalState();
  return true;
}

export function blockSenoCode(id: string, reason = "حظر إداري") {
  const c = codes.find((x) => x.id === id);
  if (!c || c.status !== "available") return false;
  c.status = "blocked";
  c.blockedReason = reason;
  persistLocalState();
  return true;
}

export function unblockSenoCode(id: string) {
  const c = codes.find((x) => x.id === id);
  if (!c || c.status !== "blocked") return false;
  c.status = "available";
  c.blockedReason = undefined;
  persistLocalState();
  return true;
}

export function generateCodeBatch(
  denomination: number,
  quantity: number,
  batchName: string,
  expiresAt?: string
) {
  if (!Number.isInteger(quantity) || quantity < 1 || denomination <= 0)
    return false;
  const batchId = nextId("BAT");
  const cleanBatch = batchName.trim() || "ROKN";
  batches.push({
    id: batchId,
    name: cleanBatch,
    denomination,
    quantity,
    createdAt: stamp(0),
    expiresAt,
  });

  for (let i = 0; i < quantity; i++) {
    const rand = Math.random().toString(36).substring(2, 10).toUpperCase();
    codes.unshift({
      id: nextId("CODE"),
      value: `${cleanBatch}-${denomination}EGP-${rand}`,
      denomination,
      batchId,
      batchName: cleanBatch,
      status: "available",
      createdAt: stamp(0),
      expiresAt,
    });
  }
  persistLocalState();
  return true;
}

export async function generateCodeBatchAsync(
  denomination: number,
  quantity: number,
  batchName: string
): Promise<boolean> {
  return generateCodeBatch(denomination, quantity, batchName);
}

export const getWalletsForExport = () => wallets.map((w) => ({ ...w }));
export const getTransactionsForExport = () =>
  transactions.map((t) => ({ ...t }));
export const getCodesForExport = (includeValues = false) =>
  codes.map((c) =>
    includeValues
      ? { ...c }
      : { ...c, value: `${c.value.slice(0, 5)}-XXXX-XXXX` }
  );
export const resetWalletFinanceMock = () => undefined;

export default {
  getWallets,
  getWalletStats,
  getWalletByCustomerId,
  getWalletTransactions,
  getDepositRequests,
  getSenoCodes,
  getSenoCodeInventory,
  approveDeposit,
  rejectDeposit,
  requestNewReceiptDeposit,
  escalateDepositForReview,
  adjustWallet,
  toggleWalletFreeze,
  blockSenoCode,
  unblockSenoCode,
  generateCodeBatch,
};
