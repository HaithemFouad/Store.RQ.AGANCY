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

export class StartCustomerRegistrationDto {
  @IsString({ message: 'الاسم الأول يجب أن يكون نصاً.' })
  @IsNotEmpty({ message: 'الاسم الأول مطلوب.' })
  firstName!: string;

  @IsString({ message: 'اسم العائلة يجب أن يكون نصاً.' })
  @IsNotEmpty({ message: 'اسم العائلة مطلوب.' })
  lastName!: string;

  @IsEmail({}, { message: 'يرجى إدخال بريد إلكتروني صحيح.' })
  email!: string;

  @IsString({ message: 'اسم المستخدم مطلوب.' })
  @Matches(/^[a-zA-Z0-9_]{3,30}$/, {
    message: 'اسم المستخدم يجب أن يكون 3 إلى 30 حرفاً (حروف وأرقام و _ فقط).',
  })
  username!: string;

  @IsString({ message: 'كلمة المرور مطلوبة.' })
  @MinLength(8, { message: 'كلمة المرور يجب أن تتكون من 8 أحرف على الأقل.' })
  password!: string;

  @IsOptional()
  @IsString()
  countryName?: string;

  @IsString({ message: 'رقم الهاتف مطلوب.' })
  @Matches(/^\+?[0-9]{7,18}$/, {
    message: 'يرجى إدخال رقم هاتف صحيح.',
  })
  phone!: string;

  @IsOptional()
  @IsString()
  @IsIn(['EGP'], {
    message:
      'عملة الحساب الأساسية المدعومة حالياً هي الجنيه المصري (EGP) فقط.',
  })
  currency?: string;

  @IsOptional()
  @IsString()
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
  @IsString({ message: 'البريد الإلكتروني أو اسم المستخدم مطلوب.' })
  @IsNotEmpty({ message: 'البريد الإلكتروني أو اسم المستخدم مطلوب.' })
  identifier!: string;

  @IsString({ message: 'كلمة المرور مطلوبة.' })
  @MinLength(6, { message: 'كلمة المرور يجب أن لا تقل عن 6 أحرف.' })
  password!: string;

  @IsOptional()
  @IsBoolean()
  rememberMe?: boolean;
}

export class UpdateCustomerProfileDto {
  @IsString({ message: 'الاسم الأول يجب أن يكون نصاً.' })
  @IsNotEmpty({ message: 'الاسم الأول مطلوب.' })
  @MaxLength(60, { message: 'الاسم الأول طويل جداً.' })
  firstName!: string;

  @IsString({ message: 'الاسم الأخير يجب أن يكون نصاً.' })
  @IsNotEmpty({ message: 'الاسم الأخير مطلوب.' })
  @MaxLength(60, { message: 'الاسم الأخير طويل جداً.' })
  lastName!: string;

  @IsEmail({}, { message: 'يرجى إدخال بريد إلكتروني صحيح.' })
  email!: string;

  @IsString({ message: 'اسم المستخدم مطلوب.' })
  @Matches(/^[a-zA-Z0-9_]{3,30}$/, {
    message: 'اسم المستخدم يجب أن يكون 3 إلى 30 حرفاً (حروف وأرقام و _ فقط).',
  })
  username!: string;

  @IsString({ message: 'رقم الهاتف مطلوب.' })
  @Matches(/^\+?[0-9\s-]{7,20}$/, {
    message: 'يرجى إدخال رقم هاتف صحيح.',
  })
  phone!: string;
}
