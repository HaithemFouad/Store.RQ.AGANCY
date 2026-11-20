import type { ExtractedTransactionDetails } from "../../schemas/types";

export interface InstaPayAnalysisOutput {
  isInstaPay: boolean;
  confidenceIndicators: string[];
  transaction: ExtractedTransactionDetails;
  extractedFields: Record<string, string | number | null>;
}

const INSTAPAY_TOKENS = [
  "instapay",
  "@instapay",
  "انستاباي",
  "إنستاباي",
  "انستا باي",
  "المدفوعات اللحظية",
  "شبكة المدفوعات اللحظية",
  "ipn",
  "instant payment network",
];

const INSTAPAY_SUCCESS_MARKERS = [
  "معاملة ناجحة",
  "تحويل ناجح",
  "تم التحويل بنجاح",
  "العملية تمت",
  "تمت العملية بنجاح",
  "transaction successful",
  "transfer successful",
  "successful transaction",
  "payment successful",
  "completed",
];

export function analyzeInstaPayReceipt(
  normalizedText: string
): InstaPayAnalysisOutput {
  const lower = normalizedText.toLowerCase();
  const matchedTokens = INSTAPAY_TOKENS.filter((tok) => lower.includes(tok));
  const isInstaPay = matchedTokens.length > 0;

  // Extract amount in EGP
  let amount: number | null = null;
  const amountRegex =
    /(?:EGP|LE|ج\.?م|جنيه(?:\s*مصري)?)\s*([0-9]{1,6}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)|([0-9]{1,6}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)\s*(?:EGP|LE|ج\.?م|جنيه(?:\s*مصري)?)/gi;
  const amountMatch = amountRegex.exec(normalizedText);
  if (amountMatch) {
    const raw = (amountMatch[1] || amountMatch[2] || "").replace(/,/g, "");
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 500000) {
      amount = Number(parsed.toFixed(2));
    }
  }

  // Extract IPA handles (e.g. name@instapay)
  const ipaMatches: string[] =
    normalizedText.match(/\b[a-z0-9._-]{2,40}@instapay\b/gi) ?? [];

  // Extract Egyptian mobile numbers (010/011/012/015xxxxxxxx)
  const phoneMatches: string[] =
    normalizedText.match(/\b(?:\+?20)?0?1[0125][0-9]{8}\b/g) ?? [];

  // Extract IPN reference number (typically 10-16 digits)
  let referenceNumber: string | null = null;
  const labeledRefMatch = normalizedText.match(
    /(?:Reference(?:\s*Number|\s*No\.?)?|IPN\s*Ref|المرجع|رقم المرجع|الرقم المرجعي|رقم العملية)\s*[:#-]?\s*([A-Z0-9-]{8,24})/i
  );
  if (labeledRefMatch && labeledRefMatch[1]) {
    referenceNumber = labeledRefMatch[1].trim();
  } else {
    const numericRefs: string[] = (
      normalizedText.match(/\b[0-9]{10,16}\b/g) ?? []
    ).filter((num) => !phoneMatches.includes(num));
    if (numericRefs.length > 0) {
      referenceNumber = numericRefs[0] ?? null;
    }
  }

  // Extract Sender & Recipient names/accounts
  let senderAccount: string | null = null;
  let recipientAccount: string | null = null;
  let senderName: string | null = null;
  let recipientName: string | null = null;

  const fromLabelMatch = normalizedText.match(
    /(?:From|Sender|من|المرسل|حساب المرسل)\s*[:#-]?\s*([^\n\r|]{3,45})/i
  );
  if (fromLabelMatch?.[1]) {
    senderName = fromLabelMatch[1].trim();
  }

  const toLabelMatch = normalizedText.match(
    /(?:To|Beneficiary|Recipient|إلى|الى|المستفيد|المستلم)\s*[:#-]?\s*([^\n\r|]{3,45})/i
  );
  if (toLabelMatch?.[1]) {
    recipientName = toLabelMatch[1].trim();
  }

  if (ipaMatches.length >= 2) {
    senderAccount = ipaMatches[0] ?? null;
    recipientAccount = ipaMatches[1] ?? null;
  } else if (ipaMatches.length === 1) {
    recipientAccount = ipaMatches[0] ?? null;
    if (phoneMatches.length > 0) {
      senderAccount = phoneMatches[0] ?? null;
    }
  } else if (phoneMatches.length >= 2) {
    senderAccount = phoneMatches[0] ?? null;
    recipientAccount = phoneMatches[1] ?? null;
  } else if (phoneMatches.length === 1) {
    recipientAccount = phoneMatches[0] ?? null;
  }

  // Extract Transaction Date
  let transactionDate: string | null = null;
  const dateMatch = normalizedText.match(
    /\b(?:\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}(?:\s+\d{1,2}:\d{2}(?:\s*(?:AM|PM))?)?|\d{4}[-/]\d{2}[-/]\d{2}(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?|\d{2}[-/]\d{2}[-/]\d{4}(?:\s+\d{1,2}:\d{2})?)\b/i
  );
  if (dateMatch) {
    transactionDate = dateMatch[0].trim();
  }

  // Determine Status
  const hasSuccess = INSTAPAY_SUCCESS_MARKERS.some((m) =>
    lower.includes(m.toLowerCase())
  );
  const status = hasSuccess
    ? "Successful"
    : lower.includes("failed") || lower.includes("فشلت")
      ? "Failed"
      : lower.includes("pending") || lower.includes("قيد التنفيذ")
        ? "Pending"
        : isInstaPay && amount !== null
          ? "Completed"
          : null;

  const transaction: ExtractedTransactionDetails = {
    amount,
    currency: isInstaPay || amount !== null ? "EGP" : null,
    transaction_id: referenceNumber,
    order_id: null,
    recipient_uid: null,
    recipient_name: recipientName,
    recipient_account: recipientAccount,
    sender_name: senderName,
    sender_account: senderAccount,
    payment_account: "InstaPay / IPN",
    network: "IPN Egypt",
    tx_hash: null,
    p2p_side: null,
    p2p_fiat_currency: null,
    p2p_price: null,
    binance_pay_id: null,
    confirmations: null,
    status,
    transaction_date: transactionDate,
    transfer_method: ipaMatches.length > 0 ? "IPA (@instapay)" : "IPN / Mobile",
  };

  return {
    isInstaPay,
    confidenceIndicators: matchedTokens,
    transaction,
    extractedFields: {
      provider: "InstaPay",
      amount: transaction.amount,
      currency: transaction.currency,
      reference_number: transaction.transaction_id,
      sender_name: transaction.sender_name,
      sender_account: transaction.sender_account,
      recipient_name: transaction.recipient_name,
      recipient_account: transaction.recipient_account,
      status: transaction.status,
      transaction_date: transaction.transaction_date,
    },
  };
}
