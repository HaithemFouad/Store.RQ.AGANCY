import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class CreateStoreSectionDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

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
  description?: string;

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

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

  @IsIn(['auto', 'manual'])
  fulfillment!: 'auto' | 'manual';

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
  @IsString()
  logo?: string;

  @IsOptional()
  @IsString()
  banner?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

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
  @IsString()
  logo?: string;

  @IsOptional()
  @IsString()
  banner?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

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
  @IsBoolean()
  isActive!: boolean;
}

export class BulkUpdateProductStatusDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  productIds!: string[];

  @IsIn(['activate', 'deactivate'])
  action!: 'activate' | 'deactivate';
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
  @IsString({ message: 'يرجى إدخال نص البحث.' })
  @MinLength(2, { message: 'يجب إدخال حرفين على الأقل للبحث.' })
  @MaxLength(80, { message: 'نص البحث طويل جداً.' })
  q!: string;

  @IsOptional()
  @IsString()
  sectionId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;
}
