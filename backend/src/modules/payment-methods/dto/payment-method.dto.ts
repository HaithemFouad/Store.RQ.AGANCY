import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class ReceiverWalletDto {
  @IsString()
  @MinLength(1)
  id!: string;

  @IsString()
  @MinLength(1)
  title!: string;

  @IsString()
  @MinLength(1)
  accountValue!: string;

  @IsOptional()
  @IsIn(['ipa', 'binance_uid', 'address', 'phone'])
  identifierType?: 'ipa' | 'binance_uid' | 'address' | 'phone';

  @IsIn(['active', 'backup'])
  status!: 'active' | 'backup';
}

export class PaymentMethodNoteDto {
  @IsString()
  @MinLength(1)
  id!: string;

  @IsString()
  @MinLength(1)
  title!: string;

  @IsString()
  content!: string;

  @IsIn(['info', 'warning', 'success', 'important'])
  style!: 'info' | 'warning' | 'success' | 'important';

  @IsIn(['top', 'before_transfer', 'before_form', 'bottom'])
  position!: 'top' | 'before_transfer' | 'before_form' | 'bottom';

  @IsBoolean()
  visible!: boolean;
}

export class PaymentBuilderFieldDto {
  @IsString()
  @MinLength(1)
  id!: string;

  @IsIn(['section_1', 'section_2'])
  sectionId!: 'section_1' | 'section_2';

  @IsIn([
    'short_text',
    'textarea',
    'amount',
    'phone',
    'reference_code',
    'receipt_image',
    'pdf_document',
    'dropdown',
    'checkbox',
  ])
  type!:
    | 'short_text'
    | 'textarea'
    | 'amount'
    | 'phone'
    | 'reference_code'
    | 'receipt_image'
    | 'pdf_document'
    | 'dropdown'
    | 'checkbox';

  @IsString()
  @MinLength(1)
  variableKey!: string;

  @IsString()
  @MinLength(1)
  label!: string;

  @IsOptional()
  @IsString()
  helperText?: string;

  @IsBoolean()
  required!: boolean;

  @IsIn(['100%', '50%', '33%'])
  width!: '100%' | '50%' | '33%';

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedExtensions?: string[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  maxFileSizeMb?: number;

  @IsOptional()
  @IsString()
  conditionalRule?: string;
}

export class PaymentStatItemDto {
  @IsString()
  label!: string;

  @IsString()
  value!: string;

  @IsOptional()
  @IsIn(['default', 'mint', 'gold', 'purple', 'error'])
  valueTone?: 'default' | 'mint' | 'gold' | 'purple' | 'error';
}

export class PaymentVerificationConfigDto {
  @IsIn(['binance_pay', 'instapay', 'manual'])
  providerType!: 'binance_pay' | 'instapay' | 'manual';

  @IsNumber()
  @Min(1)
  timeWindowMinutes!: number;

  @IsNumber()
  @Min(0)
  amountTolerancePct!: number;

  @IsBoolean()
  autoApproveEnabled!: boolean;
}

export class CreatePaymentMethodDto {
  @IsString()
  @MinLength(2)
  code!: string;

  @IsString()
  @MinLength(1)
  nameAr!: string;

  @IsOptional()
  @IsString()
  nameEn?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsIn(['local_wallet', 'bank_instapay', 'crypto', 'global_gateway'])
  category!: 'local_wallet' | 'bank_instapay' | 'crypto' | 'global_gateway';

  @IsOptional()
  @IsIn(['EGP', 'USD', 'USDT'])
  currency?: 'EGP' | 'USD' | 'USDT';

  @IsOptional()
  @IsNumber()
  @Min(0.0001)
  conversionRate?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  minAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  maxAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  feePercentage?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  fixedFee?: number;

  @IsOptional()
  @IsString()
  feeText?: string;

  @IsOptional()
  @IsString()
  processingTimeLabel?: string;

  @IsOptional()
  @IsString()
  badgeText?: string;

  @IsOptional()
  @IsIn(['gold', 'mint', 'purple', 'neutral'])
  badgeTone?: 'gold' | 'mint' | 'purple' | 'neutral';

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @IsString()
  imageUrl?: string | null;

  @IsOptional()
  @IsString()
  imageKey?: string | null;

  @IsOptional()
  @IsString()
  iconWrapperClass?: string;

  @IsOptional()
  @IsBoolean()
  featuredGradient?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsNumber()
  displayOrder?: number;

  @IsOptional()
  @IsBoolean()
  receiptUploadEnabled?: boolean;

  @IsOptional()
  @IsString()
  versionLabel?: string;

  @IsOptional()
  @IsString()
  warningText?: string;

  @IsOptional()
  @IsString()
  alertNotice?: string;

  @IsOptional()
  @IsString()
  smartRotationLimitText?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentStatItemDto)
  statsGrid?: PaymentStatItemDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentMethodNoteDto)
  notes?: PaymentMethodNoteDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReceiverWalletDto)
  receiverWallets?: ReceiverWalletDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentBuilderFieldDto)
  fields?: PaymentBuilderFieldDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => PaymentVerificationConfigDto)
  verificationConfig?: PaymentVerificationConfigDto;
}

export class UpdatePaymentMethodDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  code?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  nameAr?: string;

  @IsOptional()
  @IsString()
  nameEn?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsIn(['local_wallet', 'bank_instapay', 'crypto', 'global_gateway'])
  category?: 'local_wallet' | 'bank_instapay' | 'crypto' | 'global_gateway';

  @IsOptional()
  @IsIn(['EGP', 'USD', 'USDT'])
  currency?: 'EGP' | 'USD' | 'USDT';

  @IsOptional()
  @IsNumber()
  @Min(0.0001)
  conversionRate?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  minAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  maxAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  feePercentage?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  fixedFee?: number;

  @IsOptional()
  @IsString()
  feeText?: string;

  @IsOptional()
  @IsString()
  processingTimeLabel?: string;

  @IsOptional()
  @IsString()
  badgeText?: string;

  @IsOptional()
  @IsIn(['gold', 'mint', 'purple', 'neutral'])
  badgeTone?: 'gold' | 'mint' | 'purple' | 'neutral';

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @IsString()
  imageUrl?: string | null;

  @IsOptional()
  @IsString()
  imageKey?: string | null;

  @IsOptional()
  @IsString()
  iconWrapperClass?: string;

  @IsOptional()
  @IsBoolean()
  featuredGradient?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsNumber()
  displayOrder?: number;

  @IsOptional()
  @IsBoolean()
  receiptUploadEnabled?: boolean;

  @IsOptional()
  @IsString()
  versionLabel?: string;

  @IsOptional()
  @IsString()
  warningText?: string;

  @IsOptional()
  @IsString()
  alertNotice?: string;

  @IsOptional()
  @IsString()
  smartRotationLimitText?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentStatItemDto)
  statsGrid?: PaymentStatItemDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentMethodNoteDto)
  notes?: PaymentMethodNoteDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReceiverWalletDto)
  receiverWallets?: ReceiverWalletDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentBuilderFieldDto)
  fields?: PaymentBuilderFieldDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => PaymentVerificationConfigDto)
  verificationConfig?: PaymentVerificationConfigDto;
}

export class TogglePaymentMethodStatusDto {
  @IsBoolean()
  isActive!: boolean;
}

export class ReorderPaymentMethodsDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  orderedIds!: string[];
}

export class DeletePaymentMethodImageDto {
  @IsString()
  @MinLength(1)
  imageKey!: string;
}
