import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';

export type AllowedImageFormat = 'png' | 'jpeg' | 'webp';

export const PAYMENT_METHOD_IMAGE_MAX_BYTES = 2 * 1024 * 1024; // 2 MB

/**
 * Inspects file header magic bytes rather than trusting client-supplied MIME or extension.
 */
export function detectImageMagicBytes(buffer: Buffer): AllowedImageFormat | null {
  if (!buffer || buffer.length < 12) {
    return null;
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
    return 'png';
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'webp';
  }

  return null;
}

/**
 * Validates magic bytes, decodes with sharp, and re-encodes without metadata (stripping EXIF/GPS/XMP).
 */
export async function sanitizeAndReencodePaymentMethodImage(
  buffer: Buffer,
): Promise<{ buffer: Buffer; ext: AllowedImageFormat; mime: string }> {
  if (!buffer || buffer.length === 0) {
    throw new BadRequestException('ملف الصورة فارغ.');
  }
  if (buffer.length > PAYMENT_METHOD_IMAGE_MAX_BYTES) {
    throw new BadRequestException('حجم الصورة يتجاوز الحد المسموح (2 ميجابايت).');
  }

  const detected = detectImageMagicBytes(buffer);
  if (!detected) {
    throw new BadRequestException(
      'صيغة الملف غير صالحة. يُسمح فقط بصور PNG أو JPG أو WEBP حقيقية.',
    );
  }

  try {
    const pipeline = sharp(buffer, { failOn: 'error' }).rotate();
    if (detected === 'png') {
      const out = await pipeline.png({ compressionLevel: 9 }).toBuffer();
      return { buffer: out, ext: 'png', mime: 'image/png' };
    }
    if (detected === 'jpeg') {
      const out = await pipeline.jpeg({ quality: 90, mozjpeg: true }).toBuffer();
      return { buffer: out, ext: 'jpeg', mime: 'image/jpeg' };
    }
    const out = await pipeline.webp({ quality: 90 }).toBuffer();
    return { buffer: out, ext: 'webp', mime: 'image/webp' };
  } catch {
    throw new BadRequestException(
      'تعذر معالجة ملف الصورة أو أنه تالف. يرجى اختيار صورة أخرى صالحة.',
    );
  }
}

export function sanitizeImageKey(rawKey: string): string {
  const trimmed = (rawKey || '').trim();
  if (!/^[a-zA-Z0-9._-]+$/.test(trimmed) || trimmed.includes('..')) {
    throw new BadRequestException('معرف الصورة غير صالح.');
  }
  return trimmed;
}

export function mimeFromImageKey(imageKey: string): string {
  const lower = imageKey.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return 'application/octet-stream';
}
