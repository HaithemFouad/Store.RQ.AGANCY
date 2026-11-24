import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import type {
  ProviderAdapterType,
  ProviderAuthType,
  ProviderIntegrationType,
  ProviderStatus,
} from '../schemas/service-provider.schema';

export class CreateProviderDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  code!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  baseUrl?: string;

  @ApiProperty({ enum: ['api', 'manual'] })
  @IsIn(['api', 'manual'])
  integrationType!: ProviderIntegrationType;

  @ApiPropertyOptional({
    enum: [
      'client-api-v1',
      'top1store',
      'technorex_compatible',
      'smm_v2',
      'custom_rest',
      'manual',
    ],
  })
  @IsOptional()
  @IsIn([
    'client-api-v1',
    'top1store',
    'technorex_compatible',
    'smm_v2',
    'custom_rest',
    'manual',
  ])
  adapterType?: ProviderAdapterType;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @Matches(/^[a-z0-9-]+$/, {
    message: 'المعرف (slug) يجب أن يحتوي على أحرف إنجليزية صغيرة وأرقام وشرطة فقط.',
  })
  @MaxLength(60)
  slug?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  adapterKey?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  ipAllowList?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  lowBalanceThreshold?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(6000)
  rateLimitPerMinute?: number;

  @ApiPropertyOptional({
    enum: ['api-token', 'bearer', 'query', 'key_secret', 'hmac'],
  })
  @IsOptional()
  @IsIn(['api-token', 'bearer', 'query', 'key_secret', 'hmac'])
  authType?: ProviderAuthType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  authParamName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  profileEndpoint?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  productsEndpoint?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  orderEndpoint?: string;

  @ApiPropertyOptional({ enum: ['GET', 'POST'] })
  @IsOptional()
  @IsIn(['GET', 'POST'])
  orderMethod?: 'GET' | 'POST';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  statusEndpoint?: string;

  @ApiPropertyOptional({
    enum: ['active', 'inactive', 'configuration_required', 'error'],
  })
  @IsOptional()
  @IsIn(['active', 'inactive', 'configuration_required', 'error'])
  status?: ProviderStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1000)
  @Max(120000)
  timeoutMs?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  webhookEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim() ? value.trim().toUpperCase() : null,
  )
  @IsString()
  @MaxLength(10)
  defaultSourceCurrency?: string | null;

  @ApiPropertyOptional({
    enum: [
      'AUTO_FROM_PRODUCT',
      'UNIT_PRICE',
      'FIXED_PACKAGE_PRICE',
      'PER_1000_PRICE',
      'QUANTITY_BASED_PRICE',
      'CUSTOM',
    ],
  })
  @IsOptional()
  @IsIn([
    'AUTO_FROM_PRODUCT',
    'UNIT_PRICE',
    'FIXED_PACKAGE_PRICE',
    'PER_1000_PRICE',
    'QUANTITY_BASED_PRICE',
    'CUSTOM',
  ])
  defaultPricingMode?:
    | 'AUTO_FROM_PRODUCT'
    | 'UNIT_PRICE'
    | 'FIXED_PACKAGE_PRICE'
    | 'PER_1000_PRICE'
    | 'QUANTITY_BASED_PRICE'
    | 'CUSTOM';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  apiToken?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  apiKey?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  apiSecret?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  webhookSecret?: string;
}

export class UpdateProviderDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  code?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  baseUrl?: string;

  @IsOptional()
  @IsIn(['api', 'manual'])
  integrationType?: ProviderIntegrationType;

  @IsOptional()
  @IsIn([
    'top1store',
    'technorex_compatible',
    'smm_v2',
    'custom_rest',
    'manual',
  ])
  adapterType?: ProviderAdapterType;

  @IsOptional()
  @IsIn(['api-token', 'bearer', 'query', 'key_secret', 'hmac'])
  authType?: ProviderAuthType;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  authParamName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  profileEndpoint?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  productsEndpoint?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  orderEndpoint?: string;

  @IsOptional()
  @IsIn(['GET', 'POST'])
  orderMethod?: 'GET' | 'POST';

  @IsOptional()
  @IsString()
  @MaxLength(200)
  statusEndpoint?: string;

  @IsOptional()
  @IsIn(['active', 'inactive', 'configuration_required', 'error'])
  status?: ProviderStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim() ? value.trim().toUpperCase() : null,
  )
  @IsString()
  @MaxLength(10)
  defaultSourceCurrency?: string | null;

  @IsOptional()
  @IsIn([
    'AUTO_FROM_PRODUCT',
    'UNIT_PRICE',
    'FIXED_PACKAGE_PRICE',
    'PER_1000_PRICE',
    'QUANTITY_BASED_PRICE',
    'CUSTOM',
  ])
  defaultPricingMode?:
    | 'AUTO_FROM_PRODUCT'
    | 'UNIT_PRICE'
    | 'FIXED_PACKAGE_PRICE'
    | 'PER_1000_PRICE'
    | 'QUANTITY_BASED_PRICE'
    | 'CUSTOM';

  @IsOptional()
  @IsInt()
  @Min(1000)
  @Max(120000)
  timeoutMs?: number;

  @IsOptional()
  @IsBoolean()
  webhookEnabled?: boolean;
}

export class UpdateProviderCredentialsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  apiToken?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  apiKey?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  apiSecret?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  webhookSecret?: string;
}

export class UpsertProviderMappingDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  productId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  productName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  sectionId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  externalProductId?: string;

  @ApiPropertyOptional({ enum: ['primary', 'fallback'] })
  @IsOptional()
  @IsIn(['primary', 'fallback'])
  role?: 'primary' | 'fallback';

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  priority?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;
}

export class PreviewProviderProductImportDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  externalProductId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null ? String(value).trim() : undefined,
  )
  @IsString()
  costRatePerUsd?: string;

  @ApiProperty({ enum: ['MARKUP', 'MARGIN', 'FIXED_USD'] })
  @IsIn(['MARKUP', 'MARGIN', 'FIXED_USD'], {
    message: 'نوع الربح مطلوب (MARKUP أو MARGIN أو FIXED_USD).',
  })
  profitMode!: 'MARKUP' | 'MARGIN' | 'FIXED_USD';

  @ApiProperty()
  @IsNumber({}, { message: 'قيمة الربح مطلوبة.' })
  @Min(0, { message: 'قيمة الربح يجب أن تكون >= 0.' })
  @Max(100000)
  profitPct!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && String(value).trim() !== ''
      ? String(value).trim()
      : undefined,
  )
  @IsString()
  minProfitEgp?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  quantity?: number;
}

export class AddProviderProductToStoreDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  externalProductId!: string;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  @Max(1000)
  profitMarginPct!: number;

  @ApiProperty({ enum: ['MARKUP', 'MARGIN', 'FIXED_USD'] })
  @IsIn(['MARKUP', 'MARGIN', 'FIXED_USD'], {
    message: 'نوع الربح مطلوب (MARKUP أو MARGIN أو FIXED_USD).',
  })
  profitMode!: 'MARKUP' | 'MARGIN' | 'FIXED_USD';

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null ? String(value).trim() : undefined,
  )
  @IsString()
  costRatePerUsd?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && String(value).trim() !== ''
      ? String(value).trim()
      : undefined,
  )
  @IsString()
  minProfitEgp?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  quantity?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  sectionId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}

export class UpdateProfitMarginDto {
  @ApiProperty()
  @IsNumber()
  @Min(0)
  @Max(1000)
  profitMarginPct!: number;
}

export class UpdateProviderSyncSettingsDto {
  @ApiProperty()
  @IsBoolean()
  autoSyncEnabled!: boolean;
}
