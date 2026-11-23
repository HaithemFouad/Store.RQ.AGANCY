import { BadRequestException } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export function validateAndSanitizeBannerLink(raw?: string | null): string {
  if (raw === undefined || raw === null) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';

  if (trimmed.length > 2048) {
    throw new BadRequestException('رابط البانر طويل جداً (الحد الأقصى 2048 حرفاً).');
  }

  // Internal path starting with a single "/" (reject "//" and backslashes)
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('\\')) {
      throw new BadRequestException(
        'المسار الداخلي يجب أن يبدأ بـ / واحدة فقط بدون //.',
      );
    }
    return trimmed;
  }

  // Absolute http/https URL only
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new BadRequestException(
      'رابط البانر غير صالح. يُسمح فقط بروابط http/https أو مسار داخلي يبدأ بـ /.',
    );
  }

  if (
    (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
    !parsed.hostname
  ) {
    throw new BadRequestException(
      'يُسمح فقط بروابط http:// أو https:// أو مسار داخلي يبدأ بـ /.',
    );
  }

  return trimmed;
}

function parseMultipartBoolean(value: unknown): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === 'true' || lower === '1') return true;
    if (lower === 'false' || lower === '0') return false;
  }
  return Boolean(value);
}

export class CreateBannerDto {
  @IsOptional()
  @IsString()
  @MaxLength(200, { message: 'النص البديل يجب أن لا يتجاوز 200 حرف.' })
  altText?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2048, { message: 'الرابط يجب أن لا يتجاوز 2048 حرفاً.' })
  linkUrl?: string;

  @IsOptional()
  @Transform(({ value }) => parseMultipartBoolean(value))
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateBannerDto {
  @IsOptional()
  @IsString()
  @MaxLength(200, { message: 'النص البديل يجب أن لا يتجاوز 200 حرف.' })
  altText?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2048, { message: 'الرابط يجب أن لا يتجاوز 2048 حرفاً.' })
  linkUrl?: string;

  @IsOptional()
  @Transform(({ value }) => parseMultipartBoolean(value))
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @Transform(({ value }) => parseMultipartBoolean(value))
  @IsBoolean()
  removeMobileImage?: boolean;
}

export class ToggleBannerActiveDto {
  @IsBoolean()
  isActive!: boolean;
}

export class ReorderBannersDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  orderedIds!: string[];
}
