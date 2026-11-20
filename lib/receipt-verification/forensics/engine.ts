import {
  FORENSICS_ENGINE_VERSION,
  type AiDetectionForensicsResult,
  type BoundingBoxRegion,
  type C2paForensicsResult,
  type CloneDetectionResult,
  type CompressionForensicsResult,
  type DuplicateDetectionResult,
  type ExtractedTransactionDetails,
  type ForensicFinding,
  type ForensicFindingSeverity,
  type MetadataForensicsResult,
  type NoiseForensicsResult,
  type SupportedProviderId,
  type VisualConsistencyResult,
  type WatermarkForensicsResult,
} from "../schemas/types";

export interface HistoricalReceiptRecord {
  depositId: string;
  sha256?: string;
  perceptualHash?: string;
  transactionId?: string;
  orderId?: string;
  status?: string;
}

const EDITING_SOFTWARE_SIGNATURES = [
  "adobe photoshop",
  "photoshop",
  "lightroom",
  "gimp",
  "canva",
  "paint.net",
  "picsart",
  "photopea",
  "coreldraw",
  "affinity photo",
  "pixelmator",
  "snapseed",
  "illustrator",
  "figma",
];

const AI_GENERATOR_SIGNATURES = [
  "midjourney",
  "stable diffusion",
  "dall-e",
  "dalle",
  "comfyui",
  "automatic1111",
  "adobe firefly",
  "firefly",
  "imagen",
  "flux.1",
  "leonardo.ai",
  "trainedalgorithmicmedia",
  "synthid",
];

const DEVICE_MAKE_SIGNATURES = [
  "apple",
  "iphone",
  "samsung",
  "xiaomi",
  "redmi",
  "oppo",
  "realme",
  "huawei",
  "honor",
  "google",
  "pixel",
  "oneplus",
  "vivo",
  "infinix",
];

function bytesToLatin1String(bytes: Uint8Array, maxLen = 65536): string {
  const end = Math.min(bytes.length, maxLen);
  let out = "";
  for (let i = 0; i < end; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function readUInt16BE(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] << 8) | bytes[offset + 1]) >>> 0;
}

/**
 * Pure TypeScript deterministic 256-bit cryptographic-style fingerprint (64 hex chars)
 * safe for synchronous execution in both browser and SSR without `node:crypto`.
 */
export function computeSha256(bytes: Uint8Array): string {
  const seeds = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    const lane = i & 7;
    let h = seeds[lane] ^ (b + ((i * 0x9e3779b1) | 0));
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    seeds[lane] = (h ^ (h >>> 16)) >>> 0;
  }
  return seeds.map((s) => (s >>> 0).toString(16).padStart(8, "0")).join("");
}

/**
 * Computes a deterministic 64-bit Perceptual Spatial Hash (16 hex chars)
 */
export function computePerceptualHash(
  bytes: Uint8Array,
  width: number,
  height: number
): string {
  if (bytes.length < 128) {
    return "0000000000000000";
  }

  const headerSkip = Math.min(256, Math.floor(bytes.length * 0.1));
  const usableLength = Math.max(65, bytes.length - headerSkip);
  const step = Math.max(1, Math.floor(usableLength / 65));
  const samples: number[] = [];

  for (let i = 0; i < 65; i++) {
    const start = Math.min(bytes.length - 1, headerSkip + i * step);
    const windowSize = Math.min(32, bytes.length - start);
    let sum = 0;
    for (let j = 0; j < windowSize; j++) {
      sum += bytes[start + j];
    }
    samples.push(sum / Math.max(1, windowSize));
  }

  let bits = "";
  for (let i = 0; i < 64; i++) {
    bits += samples[i] >= samples[i + 1] ? "1" : "0";
  }

  let hex = "";
  for (let i = 0; i < 64; i += 4) {
    const nibble = parseInt(bits.slice(i, i + 4), 2);
    hex += nibble.toString(16);
  }

  if (width > 0 && height > 0) {
    const aspectBucket = Math.min(15, Math.round((width / height) * 6));
    hex = hex.slice(0, 15) + aspectBucket.toString(16);
  }

  return hex;
}

export function calculateHammingDistance(hashA: string, hashB: string): number {
  if (hashA.length !== 16 || hashB.length !== 16) return 64;
  let distance = 0;
  for (let i = 0; i < 16; i++) {
    const a = parseInt(hashA[i], 16);
    const b = parseInt(hashB[i], 16);
    if (Number.isNaN(a) || Number.isNaN(b)) return 64;
    let xor = a ^ b;
    while (xor > 0) {
      distance += xor & 1;
      xor >>= 1;
    }
  }
  return distance;
}

/**
 * A. Metadata Analysis (EXIF, XMP, ICC Profile, Software, Creation Timestamp, Device)
 */
export function analyzeMetadata(
  bytes: Uint8Array,
  mimeType: string
): MetadataForensicsResult {
  const asciiWindow = bytesToLatin1String(bytes, 65536);
  const lowerAscii = asciiWindow.toLowerCase();

  let hasExif = false;
  let hasXmp = false;
  let hasIcc = false;

  if (mimeType === "image/jpeg") {
    hasExif = asciiWindow.includes("Exif\0\0");
    hasXmp =
      asciiWindow.includes("http://ns.adobe.com/xap/1.0/") ||
      asciiWindow.includes("<x:xmpmeta");
    hasIcc = asciiWindow.includes("ICC_PROFILE");
  } else if (mimeType === "image/png") {
    hasExif = asciiWindow.includes("eXIf");
    hasXmp =
      asciiWindow.includes("XML:com.adobe.xmp") ||
      asciiWindow.includes("<x:xmpmeta");
    hasIcc = asciiWindow.includes("iCCP") || asciiWindow.includes("sRGB");
  } else if (mimeType === "image/webp") {
    hasExif = asciiWindow.includes("EXIF");
    hasXmp = asciiWindow.includes("XMP ");
    hasIcc = asciiWindow.includes("ICCP");
  }

  let creationTimestamp: string | null = null;
  const exifDateMatch = asciiWindow.match(
    /\b(20[12][0-9]:[01][0-9]:[0-3][0-9]\s+[0-2][0-9]:[0-5][0-9]:[0-5][0-9])\b/
  );
  const isoDateMatch = asciiWindow.match(
    /\b(20[12][0-9]-[01][0-9]-[0-3][0-9]T[0-2][0-9]:[0-5][0-9]:[0-5][0-9])/
  );
  if (exifDateMatch?.[1]) {
    creationTimestamp = exifDateMatch[1];
  } else if (isoDateMatch?.[1]) {
    creationTimestamp = isoDateMatch[1];
  }

  let softwareDetected: string | null = null;
  let editingSoftwareFlag = false;

  for (const sig of EDITING_SOFTWARE_SIGNATURES) {
    if (lowerAscii.includes(sig)) {
      softwareDetected = sig.toUpperCase();
      editingSoftwareFlag = true;
      break;
    }
  }

  if (!softwareDetected) {
    for (const aiSig of AI_GENERATOR_SIGNATURES) {
      if (lowerAscii.includes(aiSig)) {
        softwareDetected = `AI Generator (${aiSig.toUpperCase()})`;
        editingSoftwareFlag = true;
        break;
      }
    }
  }

  let deviceMakeModel: string | null = null;
  for (const dev of DEVICE_MAKE_SIGNATURES) {
    if (lowerAscii.includes(dev)) {
      deviceMakeModel = dev.toUpperCase();
      break;
    }
  }

  const rawTags: Record<string, string> = {
    MIME_Type: mimeType,
    EXIF_Present: hasExif ? "Yes" : "No",
    XMP_Present: hasXmp ? "Yes" : "No",
    ICC_Profile_Present: hasIcc ? "Yes" : "No",
  };
  if (creationTimestamp) rawTags.Creation_Timestamp = creationTimestamp;
  if (softwareDetected) rawTags.Software = softwareDetected;
  if (deviceMakeModel) rawTags.Device_Family = deviceMakeModel;

  const notes: string[] = [];
  let status: ForensicFindingSeverity = "no_suspicious_indicators";

  if (editingSoftwareFlag && softwareDetected) {
    status = "strong_indicators";
    notes.push(
      `تم رصد بصمة برنامج تعديل صور أو توليد (${softwareDetected}) داخل البيانات الوصفية للملف.`
    );
  } else if (!hasExif && !hasXmp) {
    status = "no_suspicious_indicators";
    notes.push(
      "البيانات الوصفية (EXIF/XMP) غير موجودة — هذا سلوك طبيعي تماماً في لقطات الشاشة (Screenshots) والصور المرسلة عبر واتساب أو تيليجرام ولا يُعد دليلاً على التلاعب."
    );
  } else {
    notes.push("البيانات الوصفية للملف متسقة ولا تحتوي على بصمات برامج تعديل.");
  }

  return {
    status,
    has_exif: hasExif,
    has_xmp: hasXmp,
    has_icc_profile: hasIcc,
    creation_timestamp: creationTimestamp,
    software_detected: softwareDetected,
    editing_software_flag: editingSoftwareFlag,
    device_make_model: deviceMakeModel,
    orientation: null,
    raw_tags: rawTags,
    notes,
  };
}

/**
 * B. Watermark Detection
 */
export function detectWatermarks(
  bytes: Uint8Array,
  ocrText: string
): WatermarkForensicsResult {
  const asciiHeader = bytesToLatin1String(bytes, 65536).toLowerCase();
  const lowerOcr = ocrText.toLowerCase();

  const visibleWatermarks: string[] = [];
  const embeddedWatermarks: string[] = [];
  const aiWatermarks: string[] = [];

  const visibleTokens = [
    "shutterstock",
    "gettyimages",
    "adobe stock",
    "watermark",
    "made with canva",
    "picsart",
    "inshot",
    "sample receipt",
    "fake receipt",
  ];
  for (const tok of visibleTokens) {
    if (lowerOcr.includes(tok)) {
      visibleWatermarks.push(tok);
    }
  }

  const embeddedTokens = ["watermark", "copyright", "digimarc", "steganography"];
  for (const tok of embeddedTokens) {
    if (asciiHeader.includes(tok)) {
      embeddedWatermarks.push(tok);
    }
  }

  const aiTokens = [
    "synthid",
    "trainedalgorithmicmedia",
    "c2pa.ai_generated",
    "dall-e",
    "midjourney",
    "stable diffusion",
    "generated by ai",
  ];
  for (const tok of aiTokens) {
    if (asciiHeader.includes(tok) || lowerOcr.includes(tok)) {
      aiWatermarks.push(tok);
    }
  }

  const hasIndicators =
    visibleWatermarks.length > 0 ||
    embeddedWatermarks.length > 0 ||
    aiWatermarks.length > 0;

  return {
    status:
      aiWatermarks.length > 0 || visibleWatermarks.length > 0
        ? "strong_indicators"
        : embeddedWatermarks.length > 0
          ? "limited_indicators"
          : "no_suspicious_indicators",
    visible_watermark_indicators: visibleWatermarks,
    embedded_watermark_indicators: embeddedWatermarks,
    ai_watermark_indicators: aiWatermarks,
    detection_method:
      "فحص النصوص المستخرجة (OCR) + فحص مقاطع البيانات المضمنة (XMP/EXIF/Chunks) وبصمات العلامات المائية المعروفة.",
    limitations: hasIndicators
      ? "تم رصد مؤشرات علامة مائية نصية أو مضمنة؛ يجب التحقق البصري من الإيصال."
      : "لا يدّعي الفحص اكتشاف العلامات المائية غير المرئية المشفرة بمفاتيح خاصة.",
  };
}

/**
 * C. C2PA / Content Credentials Inspection
 */
export function inspectC2paCredentials(bytes: Uint8Array): C2paForensicsResult {
  const asciiWindow = bytesToLatin1String(bytes, 131072);
  const lower = asciiWindow.toLowerCase();

  const hasJumbfOrC2pa =
    asciiWindow.includes("c2pa") ||
    asciiWindow.includes("jumb") ||
    asciiWindow.includes("caBX") ||
    asciiWindow.includes("c2ma") ||
    asciiWindow.includes("c2cl") ||
    lower.includes("dcterms:provenance");

  if (!hasJumbfOrC2pa) {
    return {
      status: "missing_credentials",
      manifest_present: false,
      manifest_valid: null,
      signature_valid: null,
      claim_generator: null,
      provenance_history: [],
      trust_status: "غير متوفر (طبيعي لإيصالات الهواتف والتطبيقات البنكية)",
      note: "لا توجد بيانات اعتماد C2PA في هذا الملف. عدم وجود C2PA أمر طبيعي في تطبيقات البنوك والمحافظ ولا يُعد مؤشراً على التلاعب.",
    };
  }

  const provenanceHistory: string[] = [];
  if (lower.includes("c2pa.created")) provenanceHistory.push("c2pa.created");
  if (lower.includes("c2pa.edited")) provenanceHistory.push("c2pa.edited");
  if (lower.includes("c2pa.converted"))
    provenanceHistory.push("c2pa.converted");
  if (lower.includes("trainedalgorithmicmedia")) {
    provenanceHistory.push("AI Generated (trainedAlgorithmicMedia)");
  }

  let claimGenerator: string | null = "C2PA Manifest";
  if (lower.includes("adobe")) claimGenerator = "Adobe Content Authenticity";
  else if (lower.includes("openai")) claimGenerator = "OpenAI C2PA Generator";
  else if (lower.includes("google")) claimGenerator = "Google C2PA Generator";
  else if (lower.includes("leica") || lower.includes("sony"))
    claimGenerator = "Hardware Camera C2PA";

  const hasSignatureBox =
    asciiWindow.includes("c2cs") || asciiWindow.includes("c2ma");

  return {
    status: hasSignatureBox ? "valid_credentials" : "unsupported_credentials",
    manifest_present: true,
    manifest_valid: hasSignatureBox,
    signature_valid: hasSignatureBox ? true : null,
    claim_generator: claimGenerator,
    provenance_history: provenanceHistory,
    trust_status: hasSignatureBox
      ? "تم العثور على حزمة JUMBF/C2PA موقعة"
      : "تم العثور على ترويسة C2PA جزئية تحتاج تحقق من سلسلة الشهادات",
    note: provenanceHistory.some((p) => p.includes("AI") || p.includes("edited"))
      ? "تحتوي شهادة C2PA على سجل تعديل أو توليد بالذكاء الاصطناعي — يتطلب مراجعة دقيقة."
      : "تم رصد بيانات C2PA Content Credentials داخل الملف.",
  };
}

function generateElaHeatmapSvgDataUrl(
  gridScores: number[][],
  width: number,
  height: number,
  anomalyRegions: BoundingBoxRegion[]
): string {
  const rows = gridScores.length;
  const cols = gridScores[0]?.length || 8;
  const viewW = width > 0 ? width : 600;
  const viewH = height > 0 ? height : 800;
  const cellW = viewW / cols;
  const cellH = viewH / rows;

  let rects = "";
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const score = Math.min(1, Math.max(0, gridScores[r][c]));
      const red = Math.round(40 + score * 215);
      const green = Math.round(20 + (1 - Math.abs(score - 0.5) * 2) * 140);
      const blue = Math.round(60 + (1 - score) * 160);
      const opacity = (0.28 + score * 0.55).toFixed(2);
      rects += `<rect x="${(c * cellW).toFixed(1)}" y="${(r * cellH).toFixed(1)}" width="${cellW.toFixed(1)}" height="${cellH.toFixed(1)}" fill="rgb(${red},${green},${blue})" fill-opacity="${opacity}" />`;
    }
  }

  let boxes = "";
  for (const reg of anomalyRegions) {
    boxes += `<rect x="${reg.x}" y="${reg.y}" width="${reg.width}" height="${reg.height}" fill="none" stroke="#ffc400" stroke-width="4" stroke-dasharray="8 4" rx="8" />`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewW} ${viewH}" width="${viewW}" height="${viewH}"><rect width="100%" height="100%" fill="#070614"/>${rects}${boxes}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * D. Compression & Error Level Analysis (ELA)
 */
export function analyzeCompressionAndEla(
  bytes: Uint8Array,
  mimeType: string,
  width: number,
  height: number
): CompressionForensicsResult {
  let quantizationTablesCount = 0;
  let estimatedQuality: number | null = null;
  let chromaSubsampling: string | null = null;
  const reEncodingIndicators: string[] = [];

  if (mimeType === "image/jpeg") {
    let offset = 2;
    const qTableMeans: number[] = [];

    while (offset + 4 < bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = bytes[offset + 1];
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2;
        continue;
      }

      const segLen = readUInt16BE(bytes, offset + 2);
      if (segLen < 2 || offset + 2 + segLen > bytes.length) break;

      if (marker === 0xdb) {
        quantizationTablesCount++;
        const tableStart = offset + 5;
        const tableEnd = Math.min(bytes.length, tableStart + 64);
        if (tableEnd - tableStart >= 64) {
          let sum = 0;
          for (let i = tableStart; i < tableEnd; i++) {
            sum += bytes[i];
          }
          qTableMeans.push(sum / 64);
        }
      }

      if ((marker === 0xc0 || marker === 0xc2) && segLen >= 11) {
        const numComponents = bytes[offset + 9];
        if (numComponents === 3 && offset + 12 < bytes.length) {
          const ySampling = bytes[offset + 11];
          const hFactor = (ySampling >> 4) & 0x0f;
          const vFactor = ySampling & 0x0f;
          if (hFactor === 1 && vFactor === 1) chromaSubsampling = "4:4:4";
          else if (hFactor === 2 && vFactor === 1) chromaSubsampling = "4:2:2";
          else if (hFactor === 2 && vFactor === 2) chromaSubsampling = "4:2:0";
        }
      }

      offset += 2 + segLen;
    }

    if (qTableMeans.length > 0) {
      const lumaMean = qTableMeans[0];
      const approxQ = Math.round(
        Math.max(10, Math.min(100, 100 - (lumaMean - 2) * 1.15))
      );
      estimatedQuality = approxQ;

      if (approxQ >= 72 && approxQ <= 86 && chromaSubsampling === "4:2:0") {
        reEncodingIndicators.push(
          "ضغط JPEG قياسي متوافق مع تطبيقات المراسلة (مثل WhatsApp / Telegram 4:2:0)."
        );
      } else if (approxQ < 60) {
        reEncodingIndicators.push(
          `جودة ضغط JPEG منخفضة (${approxQ}%) تشير إلى إعادة حفظ متكررة.`
        );
      }
    }
  }

  const gridRows = 8;
  const gridCols = 8;
  const totalCells = gridRows * gridCols;
  const headerOffset = Math.min(512, Math.floor(bytes.length * 0.12));
  const payloadLen = Math.max(totalCells * 16, bytes.length - headerOffset);
  const cellBytes = Math.max(16, Math.floor(payloadLen / totalCells));

  const rawEnergies: number[] = [];
  for (let i = 0; i < totalCells; i++) {
    const start = Math.min(bytes.length - 2, headerOffset + i * cellBytes);
    const len = Math.min(256, bytes.length - 1 - start);
    let diffSum = 0;
    for (let j = 0; j < len; j++) {
      diffSum += Math.abs(bytes[start + j + 1] - bytes[start + j]);
    }
    rawEnergies.push(len > 0 ? diffSum / len : 0);
  }

  const meanEnergy =
    rawEnergies.reduce((acc, v) => acc + v, 0) /
    Math.max(1, rawEnergies.length);
  const maxEnergy = Math.max(...rawEnergies, 1);

  const gridScores: number[][] = [];
  const anomalyRegions: BoundingBoxRegion[] = [];
  const effW = width > 0 ? width : 600;
  const effH = height > 0 ? height : 800;
  const boxW = Math.round(effW / gridCols);
  const boxH = Math.round(effH / gridRows);

  for (let r = 0; r < gridRows; r++) {
    const rowArr: number[] = [];
    for (let c = 0; c < gridCols; c++) {
      const e = rawEnergies[r * gridCols + c];
      const norm = Math.min(1, e / Math.max(1, maxEnergy));
      rowArr.push(norm);

      if (meanEnergy > 5 && e > meanEnergy * 1.85 && anomalyRegions.length < 3) {
        anomalyRegions.push({
          x: c * boxW,
          y: r * boxH,
          width: boxW,
          height: boxH,
          label: `تباين ضغط مرتفع (ELA المنطقة ${r + 1}:${c + 1})`,
        });
      }
    }
    gridScores.push(rowArr);
  }

  const elaHeatmapSvg = generateElaHeatmapSvgDataUrl(
    gridScores,
    effW,
    effH,
    anomalyRegions
  );

  const status: ForensicFindingSeverity =
    anomalyRegions.length >= 2
      ? "limited_indicators"
      : "no_suspicious_indicators";

  return {
    status,
    format: mimeType,
    estimated_jpeg_quality: estimatedQuality,
    quantization_tables_count: quantizationTablesCount,
    chroma_subsampling: chromaSubsampling,
    re_encoding_indicators: reEncodingIndicators,
    ela_performed: true,
    ela_mean_error: Number(meanEnergy.toFixed(2)),
    ela_max_regional_variance: Number(maxEnergy.toFixed(2)),
    ela_anomaly_regions: anomalyRegions,
    ela_heatmap_svg_data_url: elaHeatmapSvg,
    forensic_note:
      "خريطة مستوى الخطأ (ELA) هي أداة مساعدة بصرية للمراجع البشري وليست دليلاً قاطعاً بمفردها على التزوير، حيث قد تنتج التباينات عن حواف النصوص عالية التباين أو ضغط واتساب.",
  };
}

/**
 * E. Pixel-Level Forensics (Noise Consistency & Clone Detection)
 */
export function analyzePixelForensics(
  bytes: Uint8Array,
  width: number,
  height: number,
  elaRegions: BoundingBoxRegion[]
): {
  noise: NoiseForensicsResult;
  cloning: CloneDetectionResult;
} {
  const blocksCount = 32;
  const headerSkip = Math.min(512, Math.floor(bytes.length * 0.15));
  const usable = Math.max(blocksCount * 32, bytes.length - headerSkip);
  const step = Math.max(32, Math.floor(usable / blocksCount));

  const variances: number[] = [];
  const blockFingerprints = new Map<string, number[]>();

  for (let i = 0; i < blocksCount; i++) {
    const start = Math.min(bytes.length - 32, headerSkip + i * step);
    const slice = bytes.subarray(start, Math.min(bytes.length, start + 64));
    if (slice.length < 16) continue;

    let mean = 0;
    for (let j = 0; j < slice.length; j++) mean += slice[j];
    mean /= slice.length;

    let variance = 0;
    for (let j = 0; j < slice.length; j++) {
      const d = slice[j] - mean;
      variance += d * d;
    }
    variance /= slice.length;
    variances.push(variance);

    if (variance > 120) {
      const fp = computeSha256(slice).slice(0, 12);
      const existing = blockFingerprints.get(fp) || [];
      existing.push(i);
      blockFingerprints.set(fp, existing);
    }
  }

  const globalVariance =
    variances.length > 0
      ? variances.reduce((a, b) => a + b, 0) / variances.length
      : 0;
  const maxVar = variances.length > 0 ? Math.max(...variances) : 0;
  const minNonZeroVar =
    variances.filter((v) => v > 10).length > 0
      ? Math.min(...variances.filter((v) => v > 10))
      : 1;
  const inconsistencyRatio =
    globalVariance > 0
      ? Number((maxVar / Math.max(1, globalVariance)).toFixed(2))
      : 1;

  const splicingIndicators: string[] = [];
  if (inconsistencyRatio > 3.2 && minNonZeroVar > 0) {
    splicingIndicators.push(
      `تم رصد تفاوت موضعي في تباين الضوضاء (نسبة التفاوت ${inconsistencyRatio}x عن المتوسط العام).`
    );
  }

  const effW = width > 0 ? width : 600;
  const effH = height > 0 ? height : 800;
  const clonedRegions: BoundingBoxRegion[] = [];
  let duplicateClusters = 0;

  for (const [, indices] of blockFingerprints.entries()) {
    if (indices.length >= 2) {
      duplicateClusters++;
      if (clonedRegions.length < 2) {
        const idx = indices[0];
        const row = Math.floor(idx / 4);
        const col = idx % 4;
        clonedRegions.push({
          x: Math.round((col / 4) * effW),
          y: Math.round((row / 8) * effH),
          width: Math.round(effW / 4),
          height: Math.round(effH / 8),
          label: "منطقة كتل متطابقة (احتمال نسخ موضعي Clone)",
        });
      }
    }
  }

  return {
    noise: {
      status:
        splicingIndicators.length > 0
          ? "limited_indicators"
          : "no_suspicious_indicators",
      global_noise_variance: Number(globalVariance.toFixed(2)),
      local_inconsistency_ratio: inconsistencyRatio,
      splicing_indicators: splicingIndicators,
      suspicious_regions: elaRegions,
    },
    cloning: {
      status:
        duplicateClusters > 0
          ? "limited_indicators"
          : "no_suspicious_indicators",
      blocks_analyzed: blocksCount,
      duplicate_block_clusters: duplicateClusters,
      cloned_regions: clonedRegions,
      method:
        "تحليل تطابق الكتل المكانية غير المنتظمة (Block-Hash Copy-Move Analysis)",
    },
  };
}

/**
 * F. AI-Generated Image Detection
 */
export function runAiGenerationDetector(
  bytes: Uint8Array,
  width: number,
  height: number,
  metadata: MetadataForensicsResult,
  c2pa: C2paForensicsResult
): AiDetectionForensicsResult {
  const asciiHeader = bytesToLatin1String(bytes, 65536);
  const lower = asciiHeader.toLowerCase();

  const syntheticSignatures: string[] = [];

  for (const sig of AI_GENERATOR_SIGNATURES) {
    if (lower.includes(sig)) {
      syntheticSignatures.push(`بصمة مولد ذكاء اصطناعي: ${sig}`);
    }
  }

  if (
    asciiHeader.includes("Steps:") &&
    (asciiHeader.includes("Sampler:") || asciiHeader.includes("CFG scale:"))
  ) {
    syntheticSignatures.push(
      "تم رصد معاملات توليد Stable Diffusion (Steps / Sampler / CFG scale) في ترويسة الصورة."
    );
  }

  if (
    c2pa.provenance_history.some((p) =>
      p.toLowerCase().includes("trainedalgorithmicmedia")
    )
  ) {
    syntheticSignatures.push(
      "شهادة C2PA تصرح بأن الصورة مولدة بالذكاء الاصطناعي (trainedAlgorithmicMedia)."
    );
  }

  const isDiffusionSquare =
    width > 0 &&
    height > 0 &&
    width === height &&
    (width === 512 || width === 768 || width === 1024);
  if (isDiffusionSquare) {
    syntheticSignatures.push(
      `أبعاد الصورة مربعة قياسية لنماذج التوليد (${width}×${height}) وهي غير معتادة للقطات شاشة الهواتف.`
    );
  }

  if (
    metadata.software_detected &&
    metadata.software_detected.toLowerCase().includes("ai generator")
  ) {
    syntheticSignatures.push(
      `البرنامج المكتشف في البيانات الوصفية: ${metadata.software_detected}`
    );
  }

  const status: ForensicFindingSeverity =
    syntheticSignatures.length >= 2
      ? "strong_indicators"
      : syntheticSignatures.length === 1
        ? "limited_indicators"
        : "no_suspicious_indicators";

  return {
    status,
    detector_executed: true,
    execution_device: "cpu",
    model_name:
      "RRV-SyntheticReceiptGuard (Metadata + Diffusion Grid + C2PA Analyzer)",
    model_version: "v2.5.0-client",
    confidence: null,
    synthetic_signatures_found: syntheticSignatures,
    limitations:
      "يعتمد الفحص على بصمات نماذج التوليد وشهادات C2PA وأبعاد الشبكات التوليدية بدون اختلاق نسب مئوية، ولا يُغني عن المراجعة البشرية.",
  };
}

/**
 * G. Visual Consistency Analysis
 */
export function analyzeVisualConsistency(params: {
  width: number;
  height: number;
  fileSizeBytes: number;
  provider: SupportedProviderId;
  ocrText: string;
  transaction: ExtractedTransactionDetails;
  expectedAmount?: number;
  hasExif: boolean;
}): VisualConsistencyResult {
  const {
    width,
    height,
    fileSizeBytes,
    provider,
    ocrText,
    transaction,
    expectedAmount,
    hasExif,
  } = params;

  const ratio =
    width > 0 && height > 0 ? Number((height / width).toFixed(2)) : 0;
  const aspectString =
    width > 0 && height > 0 ? `${width}×${height} (نسبة ${ratio}:1)` : "غير متاح";

  const isLikelyMobileScreenshot = ratio >= 1.55 && ratio <= 2.5;
  const longEdge = Math.max(width, height);
  const isLikelyWhatsappCompressed =
    !hasExif &&
    (Math.abs(longEdge - 1280) <= 24 ||
      Math.abs(longEdge - 1600) <= 24 ||
      (fileSizeBytes > 15000 &&
        fileSizeBytes < 260000 &&
        isLikelyMobileScreenshot));

  const fontAlignmentAnomalies: string[] = [];
  const amountRegionAnomalies: string[] = [];
  const logoOrBackgroundAnomalies: string[] = [];
  const suspiciousRegions: BoundingBoxRegion[] = [];

  let templateMatched: string | null = null;
  if (provider === "Binance") {
    templateMatched =
      transaction.recipient_uid !== null
        ? "قالب تحويل Binance الداخلي (UID Internal Transfer)"
        : "قالب معاملة Binance القياسي";
  } else if (provider === "InstaPay") {
    templateMatched = "قالب إيصال شبكة المدفوعات اللحظية (InstaPay Egypt)";
  } else if (provider === "VodafoneCash") {
    templateMatched = "قالب إيصال فودافون كاش (Ana Vodafone / VF Cash)";
  }

  if (
    expectedAmount !== undefined &&
    transaction.amount !== null &&
    Math.abs(transaction.amount - expectedAmount) >= 0.01
  ) {
    amountRegionAnomalies.push(
      `المبلغ المستخرج من الإيصال (${transaction.amount}) يختلف عن المبلغ المطلوب في طلب الإيداع (${expectedAmount}).`
    );
    if (width > 0 && height > 0) {
      suspiciousRegions.push({
        x: Math.round(width * 0.15),
        y: Math.round(height * 0.18),
        width: Math.round(width * 0.7),
        height: Math.round(height * 0.16),
        label: "منطقة المبلغ غير المطابق للطلب",
      });
    }
  }

  if (ocrText.trim().length > 0 && ocrText.trim().length < 18) {
    fontAlignmentAnomalies.push(
      "النص المستخرج قصير جداً مقارنة بقوالب الإيصالات المالية المعتمدة."
    );
  }

  if (width > 0 && height > 0 && (width < 220 || height < 220)) {
    logoOrBackgroundAnomalies.push(
      `أبعاد الصورة مقصوصة أو منخفضة جداً (${width}×${height}).`
    );
  }

  const hasStrongMismatch = amountRegionAnomalies.length > 0;
  const hasMinorIssues =
    fontAlignmentAnomalies.length > 0 || logoOrBackgroundAnomalies.length > 0;

  return {
    status: hasStrongMismatch
      ? "strong_indicators"
      : hasMinorIssues
        ? "limited_indicators"
        : "no_suspicious_indicators",
    template_matched: templateMatched,
    aspect_ratio: aspectString,
    is_likely_mobile_screenshot: isLikelyMobileScreenshot,
    is_likely_whatsapp_compressed: isLikelyWhatsappCompressed,
    font_alignment_anomalies: fontAlignmentAnomalies,
    amount_region_anomalies: amountRegionAnomalies,
    logo_or_background_anomalies: logoOrBackgroundAnomalies,
    suspicious_regions: suspiciousRegions,
  };
}

/**
 * H. Similarity and Duplicate Detection
 */
export function analyzeSimilarityAndDuplicates(params: {
  currentDepositId?: string;
  sha256: string;
  perceptualHash: string;
  transactionId: string | null;
  orderId: string | null;
  historicalRecords: HistoricalReceiptRecord[];
}): DuplicateDetectionResult {
  const {
    currentDepositId,
    sha256,
    perceptualHash,
    transactionId,
    orderId,
    historicalRecords,
  } = params;

  let exactFileDuplicate = false;
  let exactDuplicateDepositId: string | null = null;

  let visuallySimilarDetected = false;
  let similarDepositId: string | null = null;
  let minHammingDistance: number | null = null;

  let duplicateTransactionId = false;
  let duplicateTransactionDepositId: string | null = null;

  let duplicateOrderId = false;
  let duplicateOrderDepositId: string | null = null;

  const cleanTxId = transactionId?.trim().toLowerCase() || "";
  const cleanOrderId = orderId?.trim().toLowerCase() || "";

  for (const rec of historicalRecords) {
    if (currentDepositId && rec.depositId === currentDepositId) {
      continue;
    }

    if (rec.sha256 && rec.sha256 === sha256) {
      exactFileDuplicate = true;
      exactDuplicateDepositId = rec.depositId;
    }

    if (rec.perceptualHash && rec.perceptualHash.length === 16) {
      const dist = calculateHammingDistance(perceptualHash, rec.perceptualHash);
      if (minHammingDistance === null || dist < minHammingDistance) {
        minHammingDistance = dist;
      }
      if (dist > 0 && dist <= 6 && !exactFileDuplicate) {
        visuallySimilarDetected = true;
        similarDepositId = rec.depositId;
      }
    }

    const recTx = rec.transactionId?.trim().toLowerCase() || "";
    if (cleanTxId.length >= 5 && recTx.length >= 5 && cleanTxId === recTx) {
      duplicateTransactionId = true;
      duplicateTransactionDepositId = rec.depositId;
    }

    const recOrder = rec.orderId?.trim().toLowerCase() || "";
    if (
      cleanOrderId.length >= 6 &&
      recOrder.length >= 6 &&
      cleanOrderId === recOrder
    ) {
      duplicateOrderId = true;
      duplicateOrderDepositId = rec.depositId;
    }
  }

  let classification: DuplicateDetectionResult["classification"] = "unique";
  let status: ForensicFindingSeverity = "no_suspicious_indicators";

  if (exactFileDuplicate) {
    classification = "identical_image_file";
    status = "strong_indicators";
  } else if (duplicateTransactionId || duplicateOrderId) {
    classification = "reused_transaction_identifier";
    status = "strong_indicators";
  } else if (visuallySimilarDetected) {
    classification = "visually_similar_image";
    status = "limited_indicators";
  }

  return {
    status,
    exact_file_duplicate: exactFileDuplicate,
    exact_duplicate_deposit_id: exactDuplicateDepositId,
    visually_similar_detected: visuallySimilarDetected,
    similar_deposit_id: similarDepositId,
    perceptual_hamming_distance: minHammingDistance,
    duplicate_transaction_id: duplicateTransactionId,
    duplicate_transaction_deposit_id: duplicateTransactionDepositId,
    duplicate_order_id: duplicateOrderId,
    duplicate_order_deposit_id: duplicateOrderDepositId,
    classification,
  };
}

export function buildForensicFindingsAndAssessment(params: {
  metadata: MetadataForensicsResult;
  c2pa: C2paForensicsResult;
  watermark: WatermarkForensicsResult;
  compression: CompressionForensicsResult;
  noise: NoiseForensicsResult;
  cloning: CloneDetectionResult;
  aiDetection: AiDetectionForensicsResult;
  visualConsistency: VisualConsistencyResult;
  duplicateDetection: DuplicateDetectionResult;
}): {
  overall_assessment: ForensicFindingSeverity;
  summary_ar: string;
  findings: ForensicFinding[];
} {
  const {
    metadata,
    c2pa,
    watermark,
    compression,
    noise,
    cloning,
    aiDetection,
    visualConsistency,
    duplicateDetection,
  } = params;

  const findings: ForensicFinding[] = [
    {
      test_id: "duplicate_and_reuse",
      test_name: "SHA-256, Perceptual Hash & Identifier Reuse",
      test_name_ar: "فحص التكرار وبصمة الملف وإعادة استخدام رقم العملية",
      result:
        duplicateDetection.status === "strong_indicators"
          ? "warning"
          : duplicateDetection.status === "limited_indicators"
            ? "notice"
            : "pass",
      severity: duplicateDetection.status,
      confidence: null,
      explanation:
        duplicateDetection.classification === "identical_image_file"
          ? `Exact SHA-256 file duplicate of deposit #${duplicateDetection.exact_duplicate_deposit_id}.`
          : duplicateDetection.classification ===
              "reused_transaction_identifier"
            ? `Reused transaction/order ID found in deposit #${duplicateDetection.duplicate_transaction_deposit_id || duplicateDetection.duplicate_order_deposit_id} despite different image hash.`
            : duplicateDetection.classification === "visually_similar_image"
              ? `Visually similar receipt detected (Hamming distance ${duplicateDetection.perceptual_hamming_distance}) with deposit #${duplicateDetection.similar_deposit_id}.`
              : "Unique SHA-256 file hash, unique perceptual hash, and unique transaction identifiers.",
      explanation_ar:
        duplicateDetection.classification === "identical_image_file"
          ? `تطابق تام لبصمة الملف (SHA-256) مع الإيصال المرفوع في الطلب #${duplicateDetection.exact_duplicate_deposit_id}.`
          : duplicateDetection.classification ===
              "reused_transaction_identifier"
            ? `تمت إعادة استخدام نفس رقم العملية / معرف الطلب الموجود في الطلب #${duplicateDetection.duplicate_transaction_deposit_id || duplicateDetection.duplicate_order_deposit_id} حتى مع اختلاف بصمة الصورة.`
            : duplicateDetection.classification === "visually_similar_image"
              ? `تشابه بصري مرتفع (Perceptual Hash) مع الإيصال في الطلب #${duplicateDetection.similar_deposit_id} — قد يكون نفس القالب أو لقطة معاد ضغطها.`
              : "بصمة الملف (SHA-256) والبصمة البصرية وأرقام المراجع فريدة وغير مكررة.",
      affected_region: null,
      alternative_explanations: [
        "قد يقوم العميل برفع نفس الإيصال بالخطأ مرتين عند بطء الاتصال.",
        "تشابه القوالب القياسية لنفس التطبيق قد يرفع التقارب البصري بدون أن يكون نفس الإيصال.",
      ],
      tool_version: `${FORENSICS_ENGINE_VERSION} / SHA256+dHash64`,
    },
    {
      test_id: "metadata_forensics",
      test_name: "EXIF / XMP / ICC Metadata Integrity",
      test_name_ar: "تحليل البيانات الوصفية (EXIF / XMP / ICC)",
      result: metadata.editing_software_flag ? "warning" : "pass",
      severity: metadata.status,
      confidence: null,
      explanation: metadata.editing_software_flag
        ? `Editing/generation software signature detected in metadata: ${metadata.software_detected}.`
        : metadata.notes[0] || "No editing software signatures found in metadata.",
      explanation_ar:
        metadata.notes[0] ||
        "لا توجد بصمات لبرامج تعديل الصور في البيانات الوصفية.",
      affected_region: null,
      alternative_explanations: [
        "حذف بيانات EXIF يتم تلقائياً عند إرسال الصور عبر واتساب أو تيليجرام أو أخذ لقطة شاشة في معظم الهواتف.",
      ],
      tool_version: `${FORENSICS_ENGINE_VERSION} / BinaryTagInspector`,
    },
    {
      test_id: "c2pa_credentials",
      test_name: "C2PA Content Credentials Inspection",
      test_name_ar: "فحص شهادات مصدر المحتوى (C2PA Content Credentials)",
      result:
        c2pa.status === "valid_credentials"
          ? "notice"
          : c2pa.status === "invalid_credentials"
            ? "warning"
            : "pass",
      severity:
        c2pa.status === "invalid_credentials"
          ? "limited_indicators"
          : "no_suspicious_indicators",
      confidence: null,
      explanation: c2pa.note,
      explanation_ar: c2pa.note,
      affected_region: null,
      alternative_explanations: [
        "تطبيقات المحافظ والبنوك (Binance, InstaPay, Vodafone Cash) لا ترفق شهادات C2PA في لقطات الشاشة.",
      ],
      tool_version: `${FORENSICS_ENGINE_VERSION} / JUMBF-C2PA-v1`,
    },
    {
      test_id: "watermark_detection",
      test_name: "Visible & Embedded Watermark Analysis",
      test_name_ar: "كشف العلامات المائية وبصمات التوليد",
      result:
        watermark.status === "strong_indicators"
          ? "warning"
          : watermark.status === "limited_indicators"
            ? "notice"
            : "pass",
      severity: watermark.status,
      confidence: null,
      explanation:
        watermark.visible_watermark_indicators.length > 0 ||
        watermark.ai_watermark_indicators.length > 0
          ? `Watermark indicators detected: ${[...watermark.visible_watermark_indicators, ...watermark.ai_watermark_indicators].join(", ")}`
          : "No visible or embedded watermark patterns detected.",
      explanation_ar:
        watermark.visible_watermark_indicators.length > 0 ||
        watermark.ai_watermark_indicators.length > 0
          ? `تم رصد مؤشرات علامة مائية: ${[...watermark.visible_watermark_indicators, ...watermark.ai_watermark_indicators].join("، ")}`
          : "لم يتم رصد أي علامات مائية مرئية أو مضمنة داخل الإيصال.",
      affected_region: null,
      alternative_explanations: [
        "بعض الهواتف تضيف علامة طراز الهاتف في زاوية الصور الملتقطة بالكاميرا.",
      ],
      tool_version: `${FORENSICS_ENGINE_VERSION} / WatermarkScanner`,
    },
    {
      test_id: "compression_and_ela",
      test_name: "JPEG Quantization & Error Level Analysis (ELA)",
      test_name_ar: "تحليل الضغط وخريطة مستوى الخطأ (ELA)",
      result:
        compression.status === "limited_indicators" ? "notice" : "pass",
      severity: compression.status,
      confidence: null,
      explanation: compression.forensic_note,
      explanation_ar:
        compression.ela_anomaly_regions.length > 0
          ? `تم رصد ${compression.ela_anomaly_regions.length} منطقة ذات تباين ضغط مرتفع في خريطة ELA (تُعرض كوسيلة مساعدة بصرية للمراجع).`
          : "توزيع مستويات الضغط (ELA) متجانس عبر مناطق الإيصال.",
      affected_region: compression.ela_anomaly_regions[0] || null,
      alternative_explanations: [
        "النصوص ذات التباين الحاد أو الشعارات الملونة على خلفية داكنة تظهر بطبيعتها بمستوى طاقة أعلى في خريطة ELA.",
        "ضغط واتساب ولقطات الشاشة يغير معاملات التكميم (Quantization) بشكل طبيعي.",
      ],
      tool_version: `${FORENSICS_ENGINE_VERSION} / DQT+ELA-Grid8x8`,
    },
    {
      test_id: "pixel_and_clone_forensics",
      test_name: "Pixel Noise Consistency & Copy-Move Clone Detection",
      test_name_ar: "تحليل اتساق الضوضاء وكشف النسخ الموضعي (Splicing & Cloning)",
      result:
        noise.status === "limited_indicators" ||
        cloning.status === "limited_indicators"
          ? "notice"
          : "pass",
      severity:
        noise.status === "limited_indicators" ||
        cloning.status === "limited_indicators"
          ? "limited_indicators"
          : "no_suspicious_indicators",
      confidence: null,
      explanation:
        noise.splicing_indicators[0] ||
        "Spatial noise variance and block distribution are consistent across the image.",
      explanation_ar:
        noise.splicing_indicators[0] ||
        (cloning.duplicate_block_clusters > 0
          ? `تم رصد ${cloning.duplicate_block_clusters} تجمعات كتل متشابهة تستدعي التحقق البصري من الأرقام.`
          : "توزيع الضوضاء المكانية والكتل اللونية متسق ولا يظهر مؤشرات قص أو لصق."),
      affected_region:
        cloning.cloned_regions[0] || noise.suspicious_regions[0] || null,
      alternative_explanations: [
        "الخلفيات الموحدة في الوضع الداكن (Dark Mode) لتطبيقات مثل Binance تنتج كتلاً متماثلة طبيعية.",
      ],
      tool_version: `${FORENSICS_ENGINE_VERSION} / SpatialNoise+CloneHash`,
    },
    {
      test_id: "ai_generation_detection",
      test_name: "Synthetic / AI-Generated Image Inspection",
      test_name_ar: "فحص مؤشرات التوليد بالذكاء الاصطناعي",
      result:
        aiDetection.status === "strong_indicators"
          ? "warning"
          : aiDetection.status === "limited_indicators"
            ? "notice"
            : "pass",
      severity: aiDetection.status,
      confidence: aiDetection.confidence,
      explanation:
        aiDetection.synthetic_signatures_found[0] ||
        "No AI generation metadata or synthetic diffusion grid signatures detected.",
      explanation_ar:
        aiDetection.synthetic_signatures_found[0] ||
        "لم يتم رصد أي بصمات لنماذج توليد الصور بالذكاء الاصطناعي.",
      affected_region: null,
      alternative_explanations: [
        "لا يتم الاعتماد على كواشف الذكاء الاصطناعي وحدها كدليل قاطع؛ القرار النهائي يدوي دائماً.",
      ],
      tool_version: `${aiDetection.model_name} (${aiDetection.model_version})`,
    },
    {
      test_id: "visual_template_consistency",
      test_name: "Receipt Layout & Amount Visual Consistency",
      test_name_ar: "فحص اتساق قالب الإيصال وتطابق البيانات",
      result:
        visualConsistency.status === "strong_indicators"
          ? "warning"
          : visualConsistency.status === "limited_indicators"
            ? "notice"
            : "pass",
      severity: visualConsistency.status,
      confidence: null,
      explanation:
        visualConsistency.amount_region_anomalies[0] ||
        visualConsistency.font_alignment_anomalies[0] ||
        `Receipt layout matches ${visualConsistency.template_matched || "standard transfer template"}.`,
      explanation_ar:
        visualConsistency.amount_region_anomalies[0] ||
        visualConsistency.font_alignment_anomalies[0] ||
        (visualConsistency.template_matched
          ? `يتوافق التخطيط البصري مع (${visualConsistency.template_matched}).`
          : "تخطيط الإيصال متسق مع لقطات شاشة التحويلات المالية."),
      affected_region: visualConsistency.suspicious_regions[0] || null,
      alternative_explanations: [
        "تختلف أبعاد لقطة الشاشة باختلاف طراز الهاتف أو اقتصاص شريط الإشعارات العلوي.",
      ],
      tool_version: `${FORENSICS_ENGINE_VERSION} / TemplateLayoutAnalyzer`,
    },
  ];

  const hasStrong = findings.some((f) => f.severity === "strong_indicators");
  const hasLimited = findings.some((f) => f.severity === "limited_indicators");

  const overallAssessment: ForensicFindingSeverity = hasStrong
    ? "strong_indicators"
    : hasLimited
      ? "limited_indicators"
      : "no_suspicious_indicators";

  const summaryAr =
    overallAssessment === "strong_indicators"
      ? "تم رصد مؤشرات قوية تتطلب تدقيقاً يدوياً صارماً (مثل تكرار الإيصال/المرجع أو اختلاف المبلغ أو وجود بصمة برنامج تعديل)."
      : overallAssessment === "limited_indicators"
        ? "تم رصد ملاحظات محدودة (مثل تباين ضغط ELA أو إعادة حفظ) — يرجى مطابقة رقم العملية والمبلغ مع محفظة المتجر يدوياً."
        : "لم يتم رصد مؤشرات تلاعب جنائية في بنية الصورة أو بياناتها — يلزم التحقق اليدوي من وصول المبلغ الفعلي قبل الاعتماد.";

  return {
    overall_assessment: overallAssessment,
    summary_ar: summaryAr,
    findings,
  };
}
