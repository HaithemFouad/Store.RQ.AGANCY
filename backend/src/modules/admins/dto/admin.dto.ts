import {
  IsEmail,
  IsIn,
  IsMongoId,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import type { AdminAccountStatus } from '../schemas/admin.schema';

export class CreateAdminDto {
  @IsString({ message: 'الاسم الكامل مطلوب.' })
  @MinLength(2, { message: 'يجب أن يكون الاسم حرفين على الأقل.' })
  @MaxLength(120)
  name!: string;

  @IsEmail({}, { message: 'صيغة البريد الإلكتروني غير صحيحة.' })
  email!: string;

  @IsString({ message: 'كلمة المرور مطلوبة.' })
  @MinLength(8, { message: 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.' })
  @MaxLength(128)
  password!: string;

  @IsMongoId({ message: 'معرف الدور الإداري غير صالح.' })
  roleId!: string;

  @IsOptional()
  @IsIn(['active', 'inactive', 'suspended'], {
    message: 'حالة الحساب غير صالحة.',
  })
  status?: AdminAccountStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class UpdateAdminDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'يجب أن يكون الاسم حرفين على الأقل.' })
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsEmail({}, { message: 'صيغة البريد الإلكتروني غير صحيحة.' })
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(8, { message: 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.' })
  @MaxLength(128)
  password?: string;

  @IsOptional()
  @IsMongoId({ message: 'معرف الدور الإداري غير صالح.' })
  roleId?: string;

  @IsOptional()
  @IsIn(['active', 'inactive', 'suspended'], {
    message: 'حالة الحساب غير صالحة.',
  })
  status?: AdminAccountStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class UpdateAdminStatusDto {
  @IsIn(['active', 'inactive', 'suspended'], {
    message: 'حالة الحساب غير صالحة.',
  })
  status!: AdminAccountStatus;
}
