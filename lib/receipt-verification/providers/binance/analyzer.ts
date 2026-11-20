import type {
  BinanceTransactionCategory,
  ExtractedTransactionDetails,
} from "../../schemas/types";

export interface BinanceAnalysisOutput {
  isBinance: boolean;
  category: BinanceTransactionCategory;
  confidenceIndicators: string[];
  transaction: ExtractedTransactionDetails;
  extractedFields: Record<string, string | number | null>;
}

const BINANCE_BRAND_TOKENS = [
  "binance",
  "بينانس",
  "باينانس",
  "binance pay",
  "binance uid",
  "recipient's binance uid",
  "recipient binance uid",
  "spot account",
  "funding account",
  "p2p",
  "trc20",
  "bep20",
  "erc20",
  "txid",
];

const CRYPTO_CURRENCIES = [
  "USDT",
  "USDC",
  "BTC",
  "ETH",
  "BNB",
  "FDUSD",
  "TRX",
  "SOL",
  "TON",
];

const FIAT_CURRENCIES = ["EGP", "USD", "SAR", "AED", "EUR", "MAD", "GBP"];

export function analyzeBinanceReceipt(
  normalizedText: string
): BinanceAnalysisOutput {
  const lower = normalizedText.toLowerCase();

  // Detect Recipient UID (7 to 12 digits)
  let recipientUid: string | null = null;
  const uidRegex =
    /(?:Recipient(?:'s)?\s*Binance\s*UID|Binance\s*UID|UID|معرف بينانس|معرف المستلم)\s*[:#-]?\s*([0-9]{7,12})/i;
  const uidMatch = uidRegex.exec(normalizedText);
  if (uidMatch?.[1]) {
    recipientUid = uidMatch[1].trim();
  }

  // Detect Order ID (typically 15 to 22 digits in Binance Internal Transfer / P2P / Pay)
  let orderId: string | null = null;
  const orderIdRegex =
    /(?:Order\s*ID|Order\s*No\.?|Order\s*Number|رقم الطلب|معرف الطلب)\s*[:#-]?\s*([0-9A-Za-z-]{10,26})/i;
  const orderIdMatch = orderIdRegex.exec(normalizedText);
  if (orderIdMatch?.[1]) {
    orderId = orderIdMatch[1].trim();
  } else {
    const longNumbers: string[] =
      normalizedText.match(/\b[0-9]{16,20}\b/g) ?? [];
    const candidate = longNumbers.find((n) => n !== recipientUid);
    if (candidate) {
      orderId = candidate;
    }
  }

  // Detect Crypto Amount & Currency (handle "-10 USDT", "+10 USDT", "10.00 USDT")
  let amount: number | null = null;
  let currency: string | null = null;

  const cryptoPattern = CRYPTO_CURRENCIES.join("|");
  const amountBeforeCrypto = new RegExp(
    `[+-]?\\s*([0-9]{1,7}(?:,[0-9]{3})*(?:\\.[0-9]{1,8})?)\\s*(${cryptoPattern})\\b`,
    "i"
  );
  const amountAfterCrypto = new RegExp(
    `\\b(${cryptoPattern})\\s*[+-]?\\s*([0-9]{1,7}(?:,[0-9]{3})*(?:\\.[0-9]{1,8})?)`,
    "i"
  );

  const m1 = amountBeforeCrypto.exec(normalizedText);
  const m2 = amountAfterCrypto.exec(normalizedText);
  if (m1) {
    const val = Number(m1[1].replace(/,/g, ""));
    if (Number.isFinite(val) && val > 0) {
      amount = val;
      currency = m1[2].toUpperCase();
    }
  } else if (m2) {
    const val = Number(m2[2].replace(/,/g, ""));
    if (Number.isFinite(val) && val > 0) {
      amount = val;
      currency = m2[1].toUpperCase();
    }
  }

  // Extract Recipient Name
  let recipientName: string | null = null;
  const recipientNameRegex =
    /(?:Recipient(?:'s)?\s*Name|Recipient|To|المستلم|اسم المستلم)\s*[:#-]?\s*([A-Za-z0-9_\u0600-\u06FF\s.-]{2,40}?)(?=\s+(?:Recipient|Binance|UID|Order|Payment|Amount|Status|Date|Completed|$))/i;
  const recNameMatch = recipientNameRegex.exec(normalizedText);
  if (recNameMatch?.[1]) {
    const candidate = recNameMatch[1].trim();
    if (
      !candidate.toLowerCase().includes("uid") &&
      !/^[0-9]+$/.test(candidate)
    ) {
      recipientName = candidate;
    }
  }

  // Extract Sender info
  let senderName: string | null = null;
  const senderRegex =
    /(?:Sender|From|Counterparty|Seller|Buyer|المرسل|الطرف الآخر)\s*[:#-]?\s*([A-Za-z0-9_\u0600-\u06FF\s.-]{2,35}?)(?=\s+(?:Order|Amount|Price|Status|Date|$))/i;
  const senderMatch = senderRegex.exec(normalizedText);
  if (senderMatch?.[1]) {
    senderName = senderMatch[1].trim();
  }

  // Extract Payment Account (Spot Account, Funding Account)
  let paymentAccount: string | null = null;
  if (lower.includes("spot account") || lower.includes("محفظة فورية")) {
    paymentAccount = "Spot Account";
  } else if (
    lower.includes("funding account") ||
    lower.includes("funding wallet") ||
    lower.includes("محفظة التمويل")
  ) {
    paymentAccount = "Funding Account";
  } else {
    const payMethodMatch = normalizedText.match(
      /(?:Payment\s*Method|Paid\s*With|Account|طريقة الدفع|الحساب)\s*[:#-]?\s*([A-Za-z\u0600-\u06FF\s]{3,30}?)(?=\s+(?:Order|Status|Date|Amount|$))/i
    );
    if (payMethodMatch?.[1]) {
      paymentAccount = payMethodMatch[1].trim();
    }
  }

  // Detect Network (TRC20, BEP20, ERC20, etc.)
  let network: string | null = null;
  const networkMatch = normalizedText.match(
    /\b(TRC20|TRX|BEP20|BSC|ERC20|ETH|SOL|Polygon|MATIC|Arbitrum|Optimism|TON)\b/i
  );
  if (networkMatch?.[1]) {
    network = networkMatch[1].toUpperCase();
  } else if (
    lower.includes("internal transfer") ||
    lower.includes("تحويل داخلي") ||
    recipientUid !== null
  ) {
    network = "Binance Internal (Off-chain)";
  }

  // Detect TxID / Transaction Hash
  let txHash: string | null = null;
  const txHashLabeled = normalizedText.match(
    /(?:TxID|Transaction\s*Hash|TxHash|Hash|هاش المعاملة)\s*[:#-]?\s*([0-9a-fA-Fx]{16,66})/i
  );
  if (txHashLabeled?.[1]) {
    txHash = txHashLabeled[1].trim();
  } else {
    const hex64 = normalizedText.match(/\b(?:0x)?[a-fA-F0-9]{64}\b/);
    if (hex64) {
      txHash = hex64[0] ?? null;
    }
  }

  // Detect Wallet Address
  let walletAddress: string | null = null;
  const tronAddr = normalizedText.match(/\bT[1-9A-HJ-NP-Za-km-z]{33}\b/);
  const evmAddr = normalizedText.match(/\b0x[a-fA-F0-9]{40}\b/);
  if (tronAddr) {
    walletAddress = tronAddr[0] ?? null;
  } else if (evmAddr) {
    walletAddress = evmAddr[0] ?? null;
  }

  // Detect Confirmations
  let confirmations: string | null = null;
  const confMatch = normalizedText.match(
    /\b(\d{1,3}\s*\/\s*\d{1,3}|\d{1,3}\s*Confirmations)\b/i
  );
  if (confMatch?.[1]) {
    confirmations = confMatch[1].trim();
  }

  // Detect P2P fields
  let p2pSide: "BUY" | "SELL" | null = null;
  let p2pFiatCurrency: string | null = null;
  let p2pPrice: number | null = null;

  if (
    lower.includes("p2p") ||
    lower.includes("fiat amount") ||
    lower.includes("unit price")
  ) {
    if (lower.includes("buy") || lower.includes("شراء")) {
      p2pSide = "BUY";
    } else if (lower.includes("sell") || lower.includes("بيع")) {
      p2pSide = "SELL";
    }

    const fiatPattern = FIAT_CURRENCIES.join("|");
    const priceMatch = new RegExp(
      `(?:Price|Unit\\s*Price|السعر)\\s*[:#-]?\\s*([0-9]+(?:\\.[0-9]{1,2})?)\\s*(${fiatPattern})?`,
      "i"
    ).exec(normalizedText);
    if (priceMatch?.[1]) {
      p2pPrice = Number(priceMatch[1]);
      if (priceMatch[2]) {
        p2pFiatCurrency = priceMatch[2].toUpperCase();
      }
    }
    if (!p2pFiatCurrency) {
      const foundFiat = FIAT_CURRENCIES.find((f) =>
        new RegExp(`\\b${f}\\b`, "i").test(normalizedText)
      );
      if (foundFiat) p2pFiatCurrency = foundFiat;
    }
  }

  // Detect Binance Pay ID
  let binancePayId: string | null = null;
  const payIdMatch = normalizedText.match(
    /(?:Pay\s*ID|Binance\s*Pay\s*ID|Merchant\s*ID|Transaction\s*ID)\s*[:#-]?\s*([A-Z0-9-]{8,26})/i
  );
  if (payIdMatch?.[1]) {
    binancePayId = payIdMatch[1].trim();
  }

  // Detect Transaction Status
  let status: string | null = null;
  if (
    lower.includes("payment successful") ||
    lower.includes("completed") ||
    lower.includes("successful") ||
    lower.includes("مكتمل") ||
    lower.includes("تم الدفع بنجاح")
  ) {
    status = "Completed";
  } else if (
    lower.includes("processing") ||
    lower.includes("pending") ||
    lower.includes("قيد المعالجة")
  ) {
    status = "Processing";
  } else if (
    lower.includes("failed") ||
    lower.includes("cancelled") ||
    lower.includes("فشل")
  ) {
    status = "Failed";
  }

  // Detect Transaction Date & Time
  let transactionDate: string | null = null;
  const dateMatch = normalizedText.match(
    /\b(?:\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}(?::\d{2})?|\d{4}\/\d{2}\/\d{2}\s+\d{2}:\d{2}(?::\d{2})?|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?)\b/i
  );
  if (dateMatch) {
    transactionDate = dateMatch[0].trim();
  }

  // Classify Binance Transaction Category
  let category: BinanceTransactionCategory = "UNKNOWN";
  if (
    recipientUid !== null ||
    lower.includes("recipient's binance uid") ||
    lower.includes("internal transfer") ||
    (orderId !== null &&
      (paymentAccount === "Spot Account" ||
        paymentAccount === "Funding Account"))
  ) {
    category = "INTERNAL_TRANSFER";
  } else if (
    lower.includes("p2p") ||
    p2pSide !== null ||
    p2pPrice !== null
  ) {
    category = "P2P";
  } else if (
    lower.includes("binance pay") ||
    (binancePayId !== null && !txHash)
  ) {
    category = "BINANCE_PAY";
  } else if (
    lower.includes("withdrawal") ||
    lower.includes("withdraw") ||
    lower.includes("سحب")
  ) {
    category = "WITHDRAWAL";
  } else if (
    lower.includes("deposit") ||
    lower.includes("crypto deposit") ||
    lower.includes("إيداع") ||
    txHash !== null
  ) {
    category = "DEPOSIT";
  }

  const matchedTokens = BINANCE_BRAND_TOKENS.filter((tok) =>
    lower.includes(tok)
  );
  const isBinance =
    matchedTokens.length > 0 ||
    recipientUid !== null ||
    (currency === "USDT" && orderId !== null);

  const transferMethod =
    category === "INTERNAL_TRANSFER"
      ? "UID"
      : category === "P2P"
        ? "P2P Escrow"
        : category === "BINANCE_PAY"
          ? "Binance Pay"
          : network || "On-Chain";

  const transaction: ExtractedTransactionDetails = {
    amount,
    currency,
    transaction_id: txHash || binancePayId || orderId,
    order_id: orderId,
    recipient_uid: recipientUid,
    recipient_name: recipientName,
    recipient_account: recipientUid || walletAddress,
    sender_name: senderName,
    sender_account: null,
    payment_account: paymentAccount,
    network,
    tx_hash: txHash,
    p2p_side: p2pSide,
    p2p_fiat_currency: p2pFiatCurrency,
    p2p_price: p2pPrice,
    binance_pay_id: binancePayId,
    confirmations,
    status,
    transaction_date: transactionDate,
    transfer_method: transferMethod,
  };

  return {
    isBinance,
    category,
    confidenceIndicators: matchedTokens,
    transaction,
    extractedFields: {
      provider: "Binance",
      transaction_type: category,
      transfer_method: transferMethod,
      amount: transaction.amount,
      currency: transaction.currency,
      recipient_name: transaction.recipient_name,
      recipient_uid: transaction.recipient_uid,
      order_id: transaction.order_id,
      payment_account: transaction.payment_account,
      network: transaction.network,
      tx_hash: transaction.tx_hash,
      wallet_address: walletAddress,
      confirmations: transaction.confirmations,
      p2p_side: transaction.p2p_side,
      p2p_fiat_currency: transaction.p2p_fiat_currency,
      p2p_price: transaction.p2p_price,
      binance_pay_id: transaction.binance_pay_id,
      status: transaction.status,
      transaction_date: transaction.transaction_date,
    },
  };
}
