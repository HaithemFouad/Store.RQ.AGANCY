import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import sharp from 'sharp';
import { createWorker } from 'tesseract.js';
import { resolvePrivateReceiptPath } from './deposit-receipt-storage.util';

export type DepositOcrStatus =
  | 'pending'
  | 'completed'
  | 'failed'
  | 'not_applicable';

export interface DepositOcrResult {
  ocrText: string;
  ocrConfidence: number | null;
  ocrStatus: DepositOcrStatus;
  receiptSha256: string | null;
  width?: number;
  height?: number;
  processingMs: number;
}

const OCR_TIMEOUT_MS = 25_000;
const OCR_LANG_PATH = join(process.cwd(), 'tessdata');

@Injectable()
export class DepositOcrService {
  private readonly logger = new Logger(DepositOcrService.name);

  resolveReceiptFilePath(receiptUrl?: string | null): string | null {
    return resolvePrivateReceiptPath(receiptUrl);
  }

  async analyzeReceiptUrl(
    receiptUrl?: string | null,
  ): Promise<DepositOcrResult> {
    const startedAt = Date.now();
    const filePath = this.resolveReceiptFilePath(receiptUrl);

    if (!filePath) {
      return {
        ocrText: '',
        ocrConfidence: null,
        ocrStatus: 'not_applicable',
        receiptSha256: null,
        processingMs: Date.now() - startedAt,
      };
    }

    const buffer = readFileSync(filePath);
    const sha256 = createHash('sha256').update(buffer).digest('hex');
    const ext = extname(filePath).toLowerCase();

    if (ext === '.pdf') {
      return {
        ocrText: '',
        ocrConfidence: null,
        ocrStatus: 'not_applicable',
        receiptSha256: sha256,
        processingMs: Date.now() - startedAt,
      };
    }

    return this.analyzeImageBuffer(buffer, sha256, startedAt);
  }

  async analyzeImageBuffer(
    buffer: Buffer,
    sha256Override?: string,
    startedAt = Date.now(),
  ): Promise<DepositOcrResult> {
    const sha256 =
      sha256Override ?? createHash('sha256').update(buffer).digest('hex');

    let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
    let timer: NodeJS.Timeout | undefined;

    try {
      const meta = await sharp(buffer).metadata();
      const origWidth = meta.width ?? 0;
      const origHeight = meta.height ?? 0;

      // Preprocess: grayscale + normalize contrast + upscale small images.
      let pipeline = sharp(buffer).grayscale().normalize();

      if (origWidth > 0 && origWidth < 1100) {
        pipeline = pipeline.resize({
          width: 1400,
          withoutEnlargement: false,
        });
      }

      const processedBuffer = await pipeline.png().toBuffer();

      worker = await createWorker(['ara', 'eng'], 3, {
        langPath: OCR_LANG_PATH,
      });

      const recognitionPromise = worker.recognize(processedBuffer);

      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('OCR recognition timed out'));
        }, OCR_TIMEOUT_MS);
      });

      const result = await Promise.race([
        recognitionPromise,
        timeoutPromise,
      ]);

      const text = (result.data.text || '').trim();

      const confidence =
        typeof result.data.confidence === 'number'
          ? Math.round(result.data.confidence * 100) / 100
          : null;

      return {
        ocrText: text,
        ocrConfidence: confidence,
        ocrStatus: 'completed',
        receiptSha256: sha256,
        width: origWidth || undefined,
        height: origHeight || undefined,
        processingMs: Date.now() - startedAt,
      };
    } catch (err) {
      this.logger.warn(
        `OCR extraction failed: ${
          err instanceof Error ? err.message : 'unknown error'
        }`,
      );

      return {
        ocrText: '',
        ocrConfidence: null,
        ocrStatus: 'failed',
        receiptSha256: sha256,
        processingMs: Date.now() - startedAt,
      };
    } finally {
      if (timer) clearTimeout(timer);

      if (worker) {
        await worker.terminate().catch(() => undefined);
      }
    }
  }
}
