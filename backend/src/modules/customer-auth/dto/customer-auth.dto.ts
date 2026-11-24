import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { SafePhone, SafeText } from '../../../common/validation/safe-text.decorator';

export class StartCustomerRegistrationDto {
  @SafeText({ maxLength: 80 })
  @IsNotEmpty({ message: 'الاسم الأول مطلوب.' })
  firstName!: string;

  @SafeText({ maxLength: 80 })
  @IsNotEmpty({ message: 'اسم العائلة مطلوب.' })
  lastName!: string;

  @IsEmail({}, { message: 'يرجى إدخال بريد إلكتروني صحيح.' })
  @MaxLength(254, { message: 'البريد الإلكتروني طويل جداً.' })
  email!: string;

  @IsString({ message: 'اسم المستخدم مطلوب.' })
  @Matches(/^[a-zA-Z0-9_]{3,30}$/, {
    message: 'اسم المستخدم يجب أن يكون 3 إلى 30 حرفاً (حروف وأرقام و _ فقط).',
  })
  username!: string;

  @IsString({ message: 'كلمة المرور مطلوبة.' })
  @MinLength(8, { message: 'كلمة المرور يجب أن تتكون من 8 أحرف على الأقل.' })
  @MaxLength(128, { message: 'كلمة المرور طويلة جداً.' })
  password!: string;

  @IsOptional()
  @SafeText({ maxLength: 80 })
  countryName?: string;

  @IsString({ message: 'رقم الهاتف مطلوب.' })
  @SafePhone()
  phone!: string;

  @IsOptional()
  @IsString()
  @IsIn(['EGP'], {
    message:
      'عملة الحساب الأساسية المدعومة حالياً هي الجنيه المصري (EGP) فقط.',
  })
  currency?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim() === '' ? undefined : value,
  )
  @SafeText({ allow: '-_', maxLength: 40 })
  referralCode?: string;
}

export class ResendRegistrationOtpDto {
  @IsEmail({}, { message: 'يرجى إدخال البريد الإلكتروني الحالي بشكل صحيح.' })
  email!: string;

  @IsOptional()
  @IsEmail({}, { message: 'يرجى إدخال البريد الإلكتروني الجديد بشكل صحيح.' })
  newEmail?: string;
}

export class VerifyRegistrationOtpDto {
  @IsEmail({}, { message: 'يرجى إدخال بريد إلكتروني صحيح.' })
  email!: string;

  @IsString({ message: 'رمز التحقق مطلوب.' })
  @Matches(/^[0-9]{6}$/, { message: 'رمز التحقق يجب أن يتكون من 6 أرقام.' })
  code!: string;
}

export class CustomerLoginDto {
  @SafeText({ allow: '@._+-', maxLength: 254 })
  @IsNotEmpty({ message: 'البريد الإلكتروني أو اسم المستخدم مطلوب.' })
  identifier!: string;

  @IsString({ message: 'كلمة المرور مطلوبة.' })
  @MinLength(6, { message: 'كلمة المرور يجب أن لا تقل عن 6 أحرف.' })
  @MaxLength(128, { message: 'كلمة المرور طويلة جداً.' })
  password!: string;

  @IsOptional()
  @IsBoolean()
  rememberMe?: boolean;
}

export class GoogleCustomerLoginDto {
  @IsString({ message: 'رمز التحقق من Google مطلوب.' })
  @MinLength(20, { message: 'رمز التحقق من Google غير صالح.' })
  @MaxLength(4096, { message: 'رمز التحقق من Google طويل جداً.' })
  credential!: string;

  @IsOptional()
  @IsBoolean()
  rememberMe?: boolean;
}

export class UpdateCustomerProfileDto {
  @SafeText({ maxLength: 80 })
  @IsNotEmpty({ message: 'الاسم الأول مطلوب.' })
  firstName!: string;

  @SafeText({ maxLength: 80 })
  @IsNotEmpty({ message: 'الاسم الأخير مطلوب.' })
  lastName!: string;

  @IsEmail({}, { message: 'يرجى إدخال بريد إلكتروني صحيح.' })
  @MaxLength(254, { message: 'البريد الإلكتروني طويل جداً.' })
  email!: string;

  @IsString({ message: 'اسم المستخدم مطلوب.' })
  @Matches(/^[a-zA-Z0-9_]{3,30}$/, {
    message: 'اسم المستخدم يجب أن يكون 3 إلى 30 حرفاً (حروف وأرقام و _ فقط).',
  })
  username!: string;

  @IsString({ message: 'رقم الهاتف مطلوب.' })
  @SafePhone()
  phone!: string;
}

export class CompleteCustomerProfileDto {
  @SafeText({ maxLength: 80 })
  @IsNotEmpty({ message: 'الدولة مطلوبة.' })
  countryName!: string;

  @IsString({ message: 'رقم الهاتف مطلوب.' })
  @SafePhone()
  phone!: string;

  @IsOptional()
  @IsString()
  @IsIn(['EGP'], {
    message:
      'عملة الحساب الأساسية المدعومة حالياً هي الجنيه المصري (EGP) فقط.',
  })
  currency?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim() === '' ? undefined : value,
  )
  @SafeText({ allow: '-_', maxLength: 40 })
  referralCode?: string;
}
