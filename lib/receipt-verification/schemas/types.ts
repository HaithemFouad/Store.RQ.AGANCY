/**
 * Unified Receipt Verification & Image Forensics Schemas
 * Roken Rawqan Store (ركن روقان ستور)
 *
 * Engine Version: RRV-Forensics-v2.5.0
 */

export const FORENSICS_ENGINE_VERSION = "RRV-Forensics-v2.5.0";

export type VerificationProcessingState =
  | "uploaded"
  | "queued"
  | "processing"
  | "completed"
  | "partially_completed"
  | "failed";

export type ForensicFindingSeverity =
  | "no_suspicious_indicators"
  | "limited_indicators"
  | "strong_indicators"
  | "inconclusive"
  | "analysis_unavailable";

export interface BoundingBoxRegion {
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
}

export interface ForensicFinding {
  test_id: string;
  test_name: string;
  test_name_ar: string;
  result: "pass" | "notice" | "warning" | "inconclusive" | "unavailable";
  severity: ForensicFindingSeverity;
  confidence: number | null; // Never fabricated; null when statistical confidence is not applicable
  explanation: string;
  explanation_ar: string;
  affected_region: BoundingBoxRegion | null;
  alternative_explanations: string[];
  tool_version: string;
}

export type SupportedProviderId =
  | "Binance"
  | "InstaPay"
  | "VodafoneCash"
  | "OrangeCash"
  | "EtisalatCash"
  | "WEPay"
  | "Fawry"
  | "BankTransfer"
  | "Unknown";

export type BinanceTransactionCategory =
  | "INTERNAL_TRANSFER"
  | "DEPOSIT"
  | "WITHDRAWAL"
  | "P2P"
  | "BINANCE_PAY"
  | "UNKNOWN";

export type GenericTransactionCategory =
  | BinanceTransactionCategory
  | "INSTAPAY_TRANSFER"
  | "WALLET_TRANSFER"
  | "BANK_WIRE";

export interface MetadataForensicsResult {
  status: ForensicFindingSeverity;
  has_exif: boolean;
  has_xmp: boolean;
  has_icc_profile: boolean;
  creation_timestamp: string | null;
  software_detected: string | null;
  editing_software_flag: boolean;
  device_make_model: string | null;
  orientation: number | null;
  raw_tags: Record<string, string>;
  notes: string[];
}

export interface C2paForensicsResult {
  status:
    | "valid_credentials"
    | "invalid_credentials"
    | "missing_credentials"
    | "unsupported_credentials";
  manifest_present: boolean;
  manifest_valid: boolean | null;
  signature_valid: boolean | null;
  claim_generator: string | null;
  provenance_history: string[];
  trust_status: string;
  note: string;
}

export interface WatermarkForensicsResult {
  status: ForensicFindingSeverity;
  visible_watermark_indicators: string[];
  embedded_watermark_indicators: string[];
  ai_watermark_indicators: string[];
  detection_method: string;
  limitations: string;
}

export interface CompressionForensicsResult {
  status: ForensicFindingSeverity;
  format: string;
  estimated_jpeg_quality: number | null;
  quantization_tables_count: number;
  chroma_subsampling: string | null;
  re_encoding_indicators: string[];
  ela_performed: boolean;
  ela_mean_error: number | null;
  ela_max_regional_variance: number | null;
  ela_anomaly_regions: BoundingBoxRegion[];
  ela_heatmap_svg_data_url: string | null;
  forensic_note: string;
}

export interface NoiseForensicsResult {
  status: ForensicFindingSeverity;
  global_noise_variance: number | null;
  local_inconsistency_ratio: number | null;
  splicing_indicators: string[];
  suspicious_regions: BoundingBoxRegion[];
}

export interface CloneDetectionResult {
  status: ForensicFindingSeverity;
  blocks_analyzed: number;
  duplicate_block_clusters: number;
  cloned_regions: BoundingBoxRegion[];
  method: string;
}

export interface AiDetectionForensicsResult {
  status: ForensicFindingSeverity;
  detector_executed: boolean;
  execution_device: "cpu" | "gpu" | "metadata_heuristic_only";
  model_name: string;
  model_version: string;
  confidence: number | null;
  synthetic_signatures_found: string[];
  limitations: string;
}

export interface VisualConsistencyResult {
  status: ForensicFindingSeverity;
  template_matched: string | null;
  aspect_ratio: string;
  is_likely_mobile_screenshot: boolean;
  is_likely_whatsapp_compressed: boolean;
  font_alignment_anomalies: string[];
  amount_region_anomalies: string[];
  logo_or_background_anomalies: string[];
  suspicious_regions: BoundingBoxRegion[];
}

export interface DuplicateDetectionResult {
  status: ForensicFindingSeverity;
  exact_file_duplicate: boolean;
  exact_duplicate_deposit_id: string | null;
  visually_similar_detected: boolean;
  similar_deposit_id: string | null;
  perceptual_hamming_distance: number | null;
  duplicate_transaction_id: boolean;
  duplicate_transaction_deposit_id: string | null;
  duplicate_order_id: boolean;
  duplicate_order_deposit_id: string | null;
  classification:
    | "unique"
    | "identical_image_file"
    | "visually_similar_image"
    | "reused_transaction_identifier";
}

export interface ExtractedTransactionDetails {
  amount: number | null;
  currency: string | null;
  transaction_id: string | null;
  order_id: string | null;
  recipient_uid: string | null;
  recipient_name: string | null;
  recipient_account: string | null;
  sender_name: string | null;
  sender_account: string | null;
  payment_account: string | null; // e.g., Spot Account, Funding Account
  network: string | null; // e.g., TRC20, BEP20, ERC20
  tx_hash: string | null;
  p2p_side: "BUY" | "SELL" | null;
  p2p_fiat_currency: string | null;
  p2p_price: number | null;
  binance_pay_id: string | null;
  confirmations: string | null;
  status: string | null;
  transaction_date: string | null;
  transfer_method: string | null;
}

export type ManualReviewDecisionType =
  | "approved"
  | "rejected"
  | "request_new_receipt"
  | "escalated_review"
  | null;

export interface UnifiedVerificationReport {
  scan_id: string;
  engine_version: string;
  processing_state: VerificationProcessingState;
  processing_time_ms: number;
  scanned_at: string;
  provider: SupportedProviderId;
  transaction_type: GenericTransactionCategory;
  image: {
    width: number;
    height: number;
    mime_type: string;
    extension: string;
    file_size_bytes: number;
    sha256: string;
    perceptual_hash: string;
  };
  ocr: {
    available: boolean;
    engine: string;
    language: string;
    languages_available: string[];
    processing_time_ms: number;
    text_en: string;
    text_ar: string;
    text: string;
    warnings: string[];
    extracted_fields: Record<string, string | number | null>;
  };
  transaction: ExtractedTransactionDetails;
  comparison_with_request: {
    expected_amount: number | null;
    amount_matches: boolean | null;
    expected_reference: string | null;
    reference_matches: boolean | null;
    expected_recipient: string | null;
    recipient_matches: boolean | null;
    provider_matches_method: boolean | null;
  };
  forensics: {
    overall_assessment: ForensicFindingSeverity;
    summary_ar: string;
    findings: ForensicFinding[];
    metadata: MetadataForensicsResult;
    c2pa: C2paForensicsResult;
    watermark: WatermarkForensicsResult;
    compression: CompressionForensicsResult;
    noise_analysis: NoiseForensicsResult;
    clone_detection: CloneDetectionResult;
    ai_detection: AiDetectionForensicsResult;
    visual_consistency: VisualConsistencyResult;
    duplicate_detection: DuplicateDetectionResult;
  };
  financial_verification: {
    ocr_verified: boolean;
    api_verified: boolean;
    api_verification: "verified" | "mismatch" | "not_performed" | "unavailable";
    api_verification_note: string;
    funds_received: "confirmed_by_api" | "confirmed_by_admin" | "unknown";
  };
  review: {
    mode: "manual";
    required: true;
    decision: ManualReviewDecisionType;
    reviewer_id: string | null;
    reviewed_at: string | null;
    rejection_reason: string | null;
    notes: string | null;
  };
}

export function isValidUnifiedVerificationReport(
  val: unknown
): val is UnifiedVerificationReport {
  if (!val || typeof val !== "object") return false;
  const obj = val as Record<string, unknown>;
  return (
    typeof obj.scan_id === "string" &&
    typeof obj.provider === "string" &&
    typeof obj.image === "object" &&
    obj.image !== null &&
    typeof obj.ocr === "object" &&
    obj.ocr !== null &&
    typeof obj.transaction === "object" &&
    obj.transaction !== null &&
    typeof obj.forensics === "object" &&
    obj.forensics !== null &&
    typeof obj.financial_verification === "object" &&
    obj.financial_verification !== null &&
    typeof obj.review === "object" &&
    obj.review !== null
  );
}
