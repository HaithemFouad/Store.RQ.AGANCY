import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import type { RewardType } from '../schemas/reward-campaign.schema';

const REWARD_TYPES: readonly RewardType[] = [
  'cashback',
  'deposit_bonus',
  'points_multiplier',
];

export class CreateLoyaltyTierDto {
  @IsString({ message: 'اسم المستوى بالعربي يجب أن يكون نصاً.' })
  @IsNotEmpty({ message: 'اسم المستوى بالعربي مطلوب.' })
  nameAr!: string;

  @IsOptional()
  @IsString({ message: 'الاسم بالإنجليزي يجب أن يكون نصاً.' })
  nameEn?: string;

  @Type(() => Number)
  @IsNumber({}, { message: 'حد الترقية يجب أن يكون رقماً صحيحاً.' })
  @Min(0, { message: 'حد الترقية لا يمكن أن يكون سالباً.' })
  minSpendingUsd!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'الخصم الإضافي يجب أن يكون رقماً.' })
  @Min(0, { message: 'الخصم الإضافي لا يمكن أن يكون سالباً.' })
  @Max(50, { message: 'الخصم الإضافي لا يمكن أن يتجاوز 50%.' })
  extraDiscountPct?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'الكاش باك يجب أن يكون رقماً.' })
  @Min(0, { message: 'الكاش باك لا يمكن أن يكون سالباً.' })
  @Max(25, { message: 'الكاش باك لا يمكن أن يتجاوز 25%.' })
  walletCashbackPct?: number;

  @IsOptional()
  @IsString({ message: 'وصف سرعة التنفيذ يجب أن يكون نصاً.' })
  executionSpeed?: string;

  @IsOptional()
  @IsString({ message: 'نوع الدعم الفني يجب أن يكون نصاً.' })
  supportTier?: string;

  @IsOptional()
  @IsString({ message: 'الأيقونة يجب أن تكون نصاً.' })
  icon?: string;

  @IsOptional()
  @IsBoolean({ message: 'حالة التفعيل يجب أن تكون قيمة منطقية.' })
  isActive?: boolean;
}

export class UpdateLoyaltyTierDto {
  @IsOptional()
  @IsString({ message: 'اسم المستوى بالعربي يجب أن يكون نصاً.' })
  @IsNotEmpty({ message: 'اسم المستوى بالعربي مطلوب.' })
  nameAr?: string;

  @IsOptional()
  @IsString({ message: 'الاسم بالإنجليزي يجب أن يكون نصاً.' })
  nameEn?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'حد الترقية يجب أن يكون رقماً صحيحاً.' })
  @Min(0, { message: 'حد الترقية لا يمكن أن يكون سالباً.' })
  minSpendingUsd?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'الخصم الإضافي يجب أن يكون رقماً.' })
  @Min(0, { message: 'الخصم الإضافي لا يمكن أن يكون سالباً.' })
  @Max(50, { message: 'الخصم الإضافي لا يمكن أن يتجاوز 50%.' })
  extraDiscountPct?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'الكاش باك يجب أن يكون رقماً.' })
  @Min(0, { message: 'الكاش باك لا يمكن أن يكون سالباً.' })
  @Max(25, { message: 'الكاش باك لا يمكن أن يتجاوز 25%.' })
  walletCashbackPct?: number;

  @IsOptional()
  @IsString({ message: 'وصف سرعة التنفيذ يجب أن يكون نصاً.' })
  executionSpeed?: string;

  @IsOptional()
  @IsString({ message: 'نوع الدعم الفني يجب أن يكون نصاً.' })
  supportTier?: string;

  @IsOptional()
  @IsString({ message: 'الأيقونة يجب أن تكون نصاً.' })
  icon?: string;

  @IsOptional()
  @IsBoolean({ message: 'حالة التفعيل يجب أن تكون قيمة منطقية.' })
  isActive?: boolean;
}

export class CreateRewardCampaignDto {
  @IsString({ message: 'عنوان المكافأة يجب أن يكون نصاً.' })
  @IsNotEmpty({ message: 'عنوان المكافأة مطلوب.' })
  title!: string;

  @IsOptional()
  @IsString({ message: 'الوصف يجب أن يكون نصاً.' })
  description?: string;

  @IsOptional()
  @ValidateIf((o: CreateRewardCampaignDto) => o.targetTier !== null)
  @IsString({ message: 'المستوى المستهدف غير صالح.' })
  targetTier?: string | null;

  @IsIn(REWARD_TYPES, { message: 'نوع المكافأة غير صالح.' })
  rewardType!: RewardType;

  @Type(() => Number)
  @IsNumber({}, { message: 'قيمة المكافأة يجب أن تكون رقماً.' })
  @IsPositive({ message: 'قيمة المكافأة يجب أن تكون أكبر من صفر.' })
  rewardValue!: number;

  @IsOptional()
  @IsBoolean({ message: 'حالة التفعيل يجب أن تكون قيمة منطقية.' })
  isActive?: boolean;
}

export class UpdateRewardCampaignDto {
  @IsOptional()
  @IsString({ message: 'عنوان المكافأة يجب أن يكون نصاً.' })
  @IsNotEmpty({ message: 'عنوان المكافأة مطلوب.' })
  title?: string;

  @IsOptional()
  @IsString({ message: 'الوصف يجب أن يكون نصاً.' })
  description?: string;

  @IsOptional()
  @ValidateIf((o: UpdateRewardCampaignDto) => o.targetTier !== null)
  @IsString({ message: 'المستوى المستهدف غير صالح.' })
  targetTier?: string | null;

  @IsOptional()
  @IsIn(REWARD_TYPES, { message: 'نوع المكافأة غير صالح.' })
  rewardType?: RewardType;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'قيمة المكافأة يجب أن تكون رقماً.' })
  @IsPositive({ message: 'قيمة المكافأة يجب أن تكون أكبر من صفر.' })
  rewardValue?: number;

  @IsOptional()
  @IsBoolean({ message: 'حالة التفعيل يجب أن تكون قيمة منطقية.' })
  isActive?: boolean;
}
