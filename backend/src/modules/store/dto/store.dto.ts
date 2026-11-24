import { Transform, Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  SafeObjectId,
  SafeText,
} from '../../../common/validation/safe-text.decorator';

export const DEFAULT_SECTION_ICON = 'category';
export const DEFAULT_PRODUCT_ICON = 'inventory_2';

export const STORE_IMAGE_UPLOAD_PATH_REGEX =
  /^\/uploads\/(products|sections)\/[a-f0-9-]+(-thumb|-full)?\.webp$/;

export const MATERIAL_SYMBOL_NAME_REGEX = /^[a-z][a-z0-9_]{1,40}$/;

export const STORE_IMAGE_OR_ICON_REGEX =
  /^(\/uploads\/(products|sections)\/[a-f0-9-]+(-thumb|-full)?\.webp|[a-z][a-z0-9_]{1,40})?$/;

export const STORE_BANNER_UPLOAD_OR_EMPTY_REGEX =
  /^(\/uploads\/(products|sections)\/[a-f0-9-]+(-thumb|-full)?\.webp)?$/;

export class CreateStoreSectionDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsOptional()
  @IsString()
  nameEn?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  slug?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Matches(STORE_IMAGE_OR_ICON_REGEX, {
    message:
      'أيقونة/صورة القسم يجب أن تكون مسار رفع صالح (/uploads/sections/...webp) أو اسم أيقونة Material Symbols صالح (ويرفض روابط blob: أو data: أو الروابط الخارجية).',
  })
  icon?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  isVisible?: boolean;

  @IsOptional()
  @IsString()
  badgeText?: string;
}

export class UpdateStoreSectionDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsString()
  nameEn?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  slug?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Matches(STORE_IMAGE_OR_ICON_REGEX, {
    message:
      'أيقونة/صورة القسم يجب أن تكون مسار رفع صالح (/uploads/sections/...webp) أو اسم أيقونة Material Symbols صالح (ويرفض روابط blob: أو data: أو الروابط الخارجية).',
  })
  icon?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  isVisible?: boolean;

  @IsOptional()
  @IsBoolean()
  isArchived?: boolean;

  @IsOptional()
  @IsString()
  badgeText?: string;
}

export class ReorderStoreSectionsDto {
  @IsArray()
  @IsString({ each: true })
  orderedIds!: string[];
}

export class ProductFieldDto {
  @IsString()
  id!: string;

  @IsString()
  label!: string;

  @IsIn([
    'player_id',
    'user_id',
    'egypt_phone',
    'email',
    'quantity',
    'amount',
    'notes',
    'text',
    'number',
    'select',
  ])
  kind!: string;

  @IsOptional()
  @IsString()
  placeholder?: string;

  @IsBoolean()
  required!: boolean;

  @IsOptional()
  @IsNumber()
  min?: number;

  @IsOptional()
  @IsNumber()
  max?: number;

  @IsOptional()
  @IsString()
  validationPattern?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  options?: string[];

  @IsNumber()
  order!: number;
}

export class SinglePriceDto {
  @IsNumber()
  @Min(0)
  sellPrice!: number;

  @IsNumber()
  @Min(0)
  costPrice!: number;
}

export class ProductPackageDto {
  @IsString()
  id!: string;

  @IsString()
  name!: string;

  @IsString()
  amount!: string;

  @IsOptional()
  @IsString()
  bonus?: string;

  @IsNumber()
  @Min(0)
  sellPrice!: number;

  @IsNumber()
  @Min(0)
  costPrice!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  providerCostUsd?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  profitPct?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  totalUsd?: number;

  @IsIn(['auto', 'manual'])
  fulfillment!: 'auto' | 'manual';

  @IsOptional()
  @IsString()
  providerId?: string;

  @IsOptional()
  @IsString()
  externalProductId?: string;

  @IsOptional()
  @IsString()
  providerName?: string;

  @IsBoolean()
  isActive!: boolean;

  @IsNumber()
  order!: number;
}

export class ProductServerDto {
  @IsString()
  id!: string;

  @IsString()
  name!: string;

  @IsIn(['auto', 'manual'])
  deliveryType!: 'auto' | 'manual';

  @IsOptional()
  @IsString()
  providerId?: string;

  @IsOptional()
  @IsString()
  externalProductId?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductPackageDto)
  packages!: ProductPackageDto[];
}

export class CreateStoreProductDto {
  @IsString()
  @MinLength(1)
  sectionId!: string;

  @IsString()
  @MinLength(1)
  name!: string;

  @IsOptional()
  @IsString()
  nameEn?: string;

  @IsOptional()
  @IsString()
  sku?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Matches(STORE_IMAGE_OR_ICON_REGEX, {
    message:
      'صورة المنتج (logo) يجب أن تكون مسار رفع صالح (/uploads/products/...webp) أو اسم أيقونة صالح (ويرفض روابط blob: أو data: أو الروابط الخارجية).',
  })
  logo?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Matches(STORE_BANNER_UPLOAD_OR_EMPTY_REGEX, {
    message:
      'بانر المنتج (banner) يجب أن يكون مسار رفع صالح (/uploads/products/...webp) أو فارغاً (ويرفض روابط blob: أو data: أو الروابط الخارجية).',
  })
  banner?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  isVisible?: boolean;

  @IsIn(['packages_page', 'direct_modal', 'server_first', 'custom'])
  openingType!: 'packages_page' | 'direct_modal' | 'server_first' | 'custom';

  @IsIn(['single', 'packages'])
  pricingType!: 'single' | 'packages';

  @IsIn(['auto', 'manual', 'api'])
  fulfillment!: 'auto' | 'manual' | 'api';

  @IsOptional()
  @IsString()
  providerId?: string;

  @IsOptional()
  @IsString()
  providerLabel?: string;

  @IsOptional()
  @IsString()
  externalProviderId?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductFieldDto)
  fields?: ProductFieldDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => SinglePriceDto)
  singlePrice?: SinglePriceDto;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductPackageDto)
  packages?: ProductPackageDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductServerDto)
  servers?: ProductServerDto[];
}

export class UpdateStoreProductDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  sectionId?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsString()
  nameEn?: string;

  @IsOptional()
  @IsString()
  sku?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Matches(STORE_IMAGE_OR_ICON_REGEX, {
    message:
      'صورة المنتج (logo) يجب أن تكون مسار رفع صالح (/uploads/products/...webp) أو اسم أيقونة صالح (ويرفض روابط blob: أو data: أو الروابط الخارجية).',
  })
  logo?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Matches(STORE_BANNER_UPLOAD_OR_EMPTY_REGEX, {
    message:
      'بانر المنتج (banner) يجب أن يكون مسار رفع صالح (/uploads/products/...webp) أو فارغاً (ويرفض روابط blob: أو data: أو الروابط الخارجية).',
  })
  banner?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  isVisible?: boolean;

  @IsOptional()
  @IsBoolean()
  isArchived?: boolean;

  @IsOptional()
  @IsIn(['packages_page', 'direct_modal', 'server_first', 'custom'])
  openingType?: 'packages_page' | 'direct_modal' | 'server_first' | 'custom';

  @IsOptional()
  @IsIn(['single', 'packages'])
  pricingType?: 'single' | 'packages';

  @IsOptional()
  @IsIn(['auto', 'manual', 'api'])
  fulfillment?: 'auto' | 'manual' | 'api';

  @IsOptional()
  @IsString()
  providerId?: string;

  @IsOptional()
  @IsString()
  providerLabel?: string;

  @IsOptional()
  @IsString()
  externalProviderId?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductFieldDto)
  fields?: ProductFieldDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => SinglePriceDto)
  singlePrice?: SinglePriceDto;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductPackageDto)
  packages?: ProductPackageDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductServerDto)
  servers?: ProductServerDto[];
}

export class UpdateProductStatusDto {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  isVisible?: boolean;
}

export class BulkUpdateProductStatusDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  productIds!: string[];

  @IsIn(['activate', 'deactivate', 'show', 'hide'])
  action!: 'activate' | 'deactivate' | 'show' | 'hide';
}

export class PublicProductsQueryDto {
  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;

  @IsOptional()
  @IsString()
  sectionId?: string;
}

export class PublicProductSearchQueryDto {
  @SafeText({ maxLength: 60 })
  @MinLength(2, { message: 'يجب إدخال حرفين على الأقل للبحث.' })
  q!: string;

  @IsOptional()
  @SafeObjectId()
  sectionId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;
}
