import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { join, normalize } from 'node:path';
import sharp from 'sharp';

export type DetectedImageMime = 'image/png' | 'image/jpeg' | 'image/webp';

export interface ImageSizeVariantConfig {
  suffix: string;
  maxWidth: number;
  maxHeight?: number;
  fit?: 'inside' | 'cover';
  quality?: number;
}

export interface ProcessAndStoreImageOptions {
  buffer: Buffer;
  subDir: 'banners' | 'products' | 'sections' | 'avatars';
  maxSizeBytes?: number;
  variants: ImageSizeVariantConfig[];
}

export function detectImageMimeFromMagicBytes(
  buffer: Buffer,
): DetectedImageMime | null {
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
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // WEBP: RIFF....WEBP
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
    return 'image/webp';
  }

  return null;
}

export async function processAndStoreImage(
  options: ProcessAndStoreImageOptions,
): Promise<Record<string, string>> {
  const maxSizeBytes = options.maxSizeBytes ?? 8 * 1024 * 1024;
  if (!options.buffer || options.buffer.length === 0) {
    throw new BadRequestException('لم يتم إرفاق ملف صورة صالح.');
  }

  if (options.buffer.length > maxSizeBytes) {
    const maxMb = Math.round(maxSizeBytes / (1024 * 1024));
    throw new BadRequestException(
      `حجم الصورة يتجاوز الحد الأقصى المسموح به (${maxMb} ميجابايت).`,
    );
  }

  const detectedMime = detectImageMimeFromMagicBytes(options.buffer);
  if (!detectedMime) {
    throw new BadRequestException(
      'صيغة الصورة غير مدعومة (يجب أن تكون PNG أو JPEG أو WEBP حقيقية).',
    );
  }

  const targetDir = join(process.cwd(), 'uploads', options.subDir);
  if (!existsSync(targetDir)) {
    mkdirSync(targetDir, { recursive: true });
  }

  const baseId = randomUUID();
  const urls: Record<string, string> = {};
  const writtenPaths: string[] = [];

  try {
    for (const variant of options.variants) {
      const filename = `${baseId}-${variant.suffix}.webp`;
      const outputPath = join(targetDir, filename);

      await sharp(options.buffer, { limitInputPixels: 40_000_000 })
        .rotate()
        .resize({
          width: variant.maxWidth,
          ...(variant.maxHeight ? { height: variant.maxHeight } : {}),
          fit: variant.fit ?? 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: variant.quality ?? 85 })
        .toFile(outputPath);

      writtenPaths.push(outputPath);
      urls[variant.suffix] = `/uploads/${options.subDir}/${filename}`;
    }
  } catch {
    for (const p of writtenPaths) {
      try {
        if (existsSync(p)) unlinkSync(p);
      } catch {
        // ignore cleanup error
      }
    }
    throw new BadRequestException(
      'تعذر معالجة ملف الصورة. يرجى التأكد من سلامة الصورة.',
    );
  }

  return urls;
}

export function deleteUploadedFile(publicUrl?: string | null): void {
  if (!publicUrl || !publicUrl.startsWith('/uploads/')) {
    return;
  }

  const relativePart = publicUrl.replace(/^\/uploads\//, '');
  if (!relativePart || relativePart.includes('..')) {
    return;
  }

  const uploadsRoot = normalize(join(process.cwd(), 'uploads'));
  const targetPath = normalize(join(uploadsRoot, relativePart));
  if (!targetPath.startsWith(uploadsRoot)) {
    return;
  }

  if (existsSync(targetPath)) {
    try {
      unlinkSync(targetPath);
    } catch {
      // ignore cleanup error
    }
  }
}

export function deleteStoreImageVariants(publicUrl?: string | null): void {
  if (!publicUrl || !publicUrl.startsWith('/uploads/')) {
    return;
  }
  deleteUploadedFile(publicUrl);
  if (publicUrl.endsWith('-thumb.webp')) {
    deleteUploadedFile(publicUrl.replace(/-thumb\.webp$/, '-full.webp'));
  } else if (publicUrl.endsWith('-full.webp')) {
    deleteUploadedFile(publicUrl.replace(/-full\.webp$/, '-thumb.webp'));
  }
}
