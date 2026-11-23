import { Transform, Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class UpdateStoreCurrencyRateDto {
  @Transform(({ value }: { value: unknown }) =>
    value !== undefined && value !== null ? String(value).trim() : value,
  )
  @IsString({ message: 'سعر صرف عملة المتجر مقابل الدولار مطلوب.' })
  ratePerUsd!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(4)
  decimals?: number;

  @IsOptional()
  @IsBoolean()
  confirmLargeChange?: boolean;
}

export class CreateStoreCurrencyDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString({ message: 'رمز العملة (ISO 4217) مطلوب.' })
  code!: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  nameAr?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  nameEn?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  symbol?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  countryNameAr?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value !== undefined && value !== null ? String(value).trim() : value,
  )
  @IsString()
  ratePerUsd?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(4)
  decimals?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateStoreCurrencyDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value !== undefined && value !== null ? String(value).trim() : value,
  )
  @IsString()
  ratePerUsd?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(4)
  decimals?: number;

  @IsOptional()
  @IsBoolean()
  confirmLargeChange?: boolean;
}

export class ToggleStoreCurrencyActiveDto {
  @IsBoolean({ message: 'حالة التفعيل (isActive) مطلوبة.' })
  isActive!: boolean;
}

export class ReorderStoreCurrenciesDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  orderedCodes!: string[];
}

export class PreviewCurrencyConversionDto {
  @Transform(({ value }: { value: unknown }) =>
    value !== undefined && value !== null ? String(value).trim() : value,
  )
  @IsString({ message: 'المبلغ بعملة المتجر مطلوب.' })
  amountInStoreCurrency!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString({ message: 'رمز العملة المستهدفة مطلوب.' })
  toCurrency!: string;
}

export class UpdateCustomerCurrencyPreferenceDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === null || value === '') return null;
    if (typeof value === 'string') return value.trim().toUpperCase();
    return value;
  })
  @IsString({ message: 'رمز العملة الثانوية غير صالح.' })
  secondaryCurrency!: string | null;
}
