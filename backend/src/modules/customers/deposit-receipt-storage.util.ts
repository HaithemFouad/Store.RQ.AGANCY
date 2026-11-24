import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { BadRequestException } from '@nestjs/common';

export const MAX_RECEIPT_SIZE_BYTES = 5 * 1024 * 1024;

export interface ValidatedReceiptImage {
  ext: '.jpg' | '.png' | '.webp';
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
}

/**
 * Validates actual image type from magic bytes (never trusts file extension or MIME header alone).
 */
export function validateReceiptMagicBytes(
  buffer: Buffer,
): ValidatedReceiptImage | null {
  if (!buffer || buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', mimeType: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: '.png', mimeType: 'image/png' };
  }

  // WEBP: "RIFF" + 4 bytes + "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: '.webp', mimeType: 'image/webp' };
  }

  return null;
}

export function getPrivateReceiptsDir(): string {
  const dir = join(process.cwd(), 'storage', 'receipts');
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function savePrivateReceiptFile(buffer: Buffer): {
  storageRef: string;
  filename: string;
  mimeType: ValidatedReceiptImage['mimeType'];
} {
  if (!buffer || buffer.length === 0) {
    throw new BadRequestException('ملف الإيصال فارغ.');
  }
  if (buffer.length > MAX_RECEIPT_SIZE_BYTES) {
    throw new BadRequestException('الحد الأقصى لحجم صورة الإيصال هو 5 ميجابايت.');
  }

  const detected = validateReceiptMagicBytes(buffer);
  if (!detected) {
    throw new BadRequestException(
      'صيغة الملف غير مدعومة. يرجى رفع صورة حقيقية بصيغة JPG أو PNG أو WEBP فقط.',
    );
  }

  const filename = `rcpt-${randomUUID()}${detected.ext}`;
  const dir = getPrivateReceiptsDir();
  writeFileSync(join(dir, filename), buffer);

  return {
    storageRef: `private://receipts/${filename}`,
    filename,
    mimeType: detected.mimeType,
  };
}

export function resolvePrivateReceiptPath(
  receiptUrl?: string | null,
): string | null {
  const clean = receiptUrl?.trim();
  if (!clean) return null;

  if (clean.startsWith('private://receipts/')) {
    const safeName = basename(clean.slice('private://receipts/'.length));
    if (!safeName || safeName === '.' || safeName === '..') return null;
    const full = join(process.cwd(), 'storage', 'receipts', safeName);
    return existsSync(full) ? full : null;
  }

  // Legacy fallback for receipts saved under uploads/receipts before migration to private storage
  if (clean.startsWith('/uploads/receipts/')) {
    const safeName = basename(clean.slice('/uploads/receipts/'.length));
    if (!safeName || safeName === '.' || safeName === '..') return null;
    const full = join(process.cwd(), 'uploads', 'receipts', safeName);
    return existsSync(full) ? full : null;
  }

  return null;
}
