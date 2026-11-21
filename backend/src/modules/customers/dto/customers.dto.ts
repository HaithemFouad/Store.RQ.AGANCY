import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import type {
  CustomerRole,
  CustomerStatus,
  CustomerTier,
} from '../schemas/customer.schema';
import type { CustomerOrderStatus } from '../schemas/customer-order.schema';

export class WholesaleDiscountDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  productId!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  productName!: string;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  @Max(90)
  discountPercent!: number;
}

export class CreateCustomerDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @MaxLength(40)
  customerCode?: string;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  displayName!: string;

  @ApiProperty()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  email!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional({ enum: ['active', 'restricted', 'suspended', 'banned'] })
  @IsOptional()
  @IsIn(['active', 'restricted', 'suspended', 'banned'])
  status?: CustomerStatus;

  @ApiPropertyOptional({ enum: ['CUSTOMER', 'WHOLESALE', 'VIP'] })
  @IsOptional()
  @IsIn(['CUSTOMER', 'WHOLESALE', 'VIP'])
  role?: CustomerRole;

  @ApiPropertyOptional({ enum: ['BRONZE', 'SILVER', 'GOLD', 'VIP'] })
  @IsOptional()
  @IsIn(['BRONZE', 'SILVER', 'GOLD', 'VIP'])
  tier?: CustomerTier;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  kycVerified?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(90)
  wholesaleDiscountPercent?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  initialBalance?: number;
}

export class UpdateCustomerDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  displayName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  kycVerified?: boolean;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}

export class UpdateCustomerStatusDto {
  @ApiProperty({ enum: ['active', 'restricted', 'suspended', 'banned'] })
  @IsIn(['active', 'restricted', 'suspended', 'banned'])
  status!: CustomerStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}

export class UpdateCustomerRoleTierDto {
  @ApiProperty({ enum: ['CUSTOMER', 'WHOLESALE', 'VIP'] })
  @IsIn(['CUSTOMER', 'WHOLESALE', 'VIP'])
  role!: CustomerRole;

  @ApiProperty({ enum: ['BRONZE', 'SILVER', 'GOLD', 'VIP'] })
  @IsIn(['BRONZE', 'SILVER', 'GOLD', 'VIP'])
  tier!: CustomerTier;
}

export class UpdateCustomerWholesaleDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(90)
  wholesaleDiscountPercent?: number;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  segmentIds?: string[];

  @ApiPropertyOptional({ type: [WholesaleDiscountDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WholesaleDiscountDto)
  customProductDiscounts?: WholesaleDiscountDto[];
}

export class UpdateCustomerApiSettingsDto {
  @ApiProperty()
  @IsBoolean()
  apiEnabled!: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  allowedIps?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  webhookUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  allowAllIps?: boolean;
}

export class AddCustomerNoteDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  content!: string;
}

export class AddCustomerRestrictionDto {
  @ApiProperty({ enum: ['orders', 'wallet', 'deposits', 'promotions', 'login'] })
  @IsIn(['orders', 'wallet', 'deposits', 'promotions', 'login'])
  type!: 'orders' | 'wallet' | 'deposits' | 'promotions' | 'login';

  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(500)
  reason!: string;
}

export class WalletAdjustmentDto {
  @ApiProperty()
  @IsNumber()
  @Min(0.01)
  amount!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  referenceId?: string;
}

export class FreezeWalletDto {
  @ApiProperty()
  @IsBoolean()
  freeze!: boolean;
}

export class CreateDepositDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  customerId!: string;

  @ApiProperty()
  @IsNumber()
  @Min(0.01)
  amount!: number;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  paymentMethod!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  transactionReference?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  receiptUrl?: string;
}

export class ReviewDepositDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  internalNotes?: string;
}

export class CreateOrderDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  customerId!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  productId!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  productName!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  packageName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  quantity?: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  originalPrice!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  discount?: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  finalPrice!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  paymentMethod?: string;

  @ApiPropertyOptional({ enum: ['manual', 'automatic'] })
  @IsOptional()
  @IsIn(['manual', 'automatic'])
  fulfillmentMethod?: 'manual' | 'automatic';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;
}

export class TransitionOrderDto {
  @ApiProperty({
    enum: [
      'pending_review',
      'processing',
      'completed',
      'rejected',
      'failed',
      'cancelled',
      'refunded',
    ],
  })
  @IsIn([
    'pending_review',
    'processing',
    'completed',
    'rejected',
    'failed',
    'cancelled',
    'refunded',
  ])
  status!: CustomerOrderStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class AddOrderNoteDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  note!: string;
}

export class SaveSegmentDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ enum: ['active', 'disabled'] })
  @IsOptional()
  @IsIn(['active', 'disabled'])
  status?: 'active' | 'disabled';

  @ApiPropertyOptional({
    enum: ['standard', 'api', 'wholesale', 'wholesale_api'],
  })
  @IsOptional()
  @IsIn(['standard', 'api', 'wholesale', 'wholesale_api'])
  segmentType?: 'standard' | 'api' | 'wholesale' | 'wholesale_api';

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enableApiAccess?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(90)
  defaultDiscountPercent?: number;

  @ApiPropertyOptional({ type: [WholesaleDiscountDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WholesaleDiscountDto)
  productDiscounts?: WholesaleDiscountDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  minSpending?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  statusFilter?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  roleFilter?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  criteria?: string;
}

export class ReviewKycDto {
  @ApiProperty({ enum: ['approved', 'rejected', 'needs_resubmit'] })
  @IsIn(['approved', 'rejected', 'needs_resubmit'])
  status!: 'approved' | 'rejected' | 'needs_resubmit';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  rejectionReason?: string;
}
