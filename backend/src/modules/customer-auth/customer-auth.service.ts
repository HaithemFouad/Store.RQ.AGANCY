import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as argon2 from 'argon2';
import { createHash, randomInt } from 'crypto';
import type { CookieOptions, Response } from 'express';
import { existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { Model } from 'mongoose';
import sharp from 'sharp';
import {
  CustomerWallet,
  type CustomerWalletDocument,
} from '../customers/schemas/customer-wallet.schema';
import {
  Customer,
  type CustomerDocument,
} from '../customers/schemas/customer.schema';
import type {
  CustomerLoginDto,
  ResendRegistrationOtpDto,
  StartCustomerRegistrationDto,
  UpdateCustomerProfileDto,
  VerifyRegistrationOtpDto,
} from './dto/customer-auth.dto';
import { CustomerEmailService } from './email.service';
import {
  PendingRegistration,
  type PendingRegistrationDocument,
} from './schemas/pending-registration.schema';

export const CUSTOMER_ACCESS_COOKIE = 'rq_customer_access';

export interface SerializedCustomerProfile {
  id: string;
  customerCode: string;
  displayName: string;
  firstName: string;
  lastName: string;
  email: string;
  username: string;
  phone: string;
  countryName: string;
  currency: string;
  tier: string;
  role: string;
  emailVerified: boolean;
  kycVerified: boolean;
  apiEnabled: boolean;
  avatarUrl: string;
  walletBalance: number;
}

@Injectable()
export class CustomerAuthService {
  constructor(
    @InjectModel(Customer.name)
    private readonly customerModel: Model<CustomerDocument>,
    @InjectModel(CustomerWallet.name)
    private readonly walletModel: Model<CustomerWalletDocument>,
    @InjectModel(PendingRegistration.name)
    private readonly pendingModel: Model<PendingRegistrationDocument>,
    private readonly emailService: CustomerEmailService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private hashOtp(code: string): string {
    return createHash('sha256').update(code).digest('hex');
  }

  private generateOtpCode(): string {
    return String(randomInt(100000, 1000000));
  }

  private async generateCustomerCode(): Promise<string> {
    for (let i = 0; i < 20; i++) {
      const code = `#${randomInt(1000, 10000)}`;
      const exists = await this.customerModel.exists({ customerCode: code });
      if (!exists) return code;
    }
    return `#${String(Date.now()).slice(-4)}`;
  }

  private async ensureShortCustomerCode(
    customer: CustomerDocument,
  ): Promise<void> {
    if (!/^#\d{4}$/.test(customer.customerCode || '')) {
      customer.customerCode = await this.generateCustomerCode();
      await customer.save();
    }
  }

  private buildCookieOptions(maxAgeMs: number): CookieOptions {
    const secure = this.configService.get<boolean>('cookies.secure') ?? false;
    const sameSite =
      this.configService.get<'lax' | 'strict' | 'none'>('cookies.sameSite') ||
      'lax';
    const domain = this.configService.get<string>('cookies.domain');

    return {
      httpOnly: true,
      secure,
      sameSite,
      path: '/',
      maxAge: maxAgeMs,
      ...(domain ? { domain } : {}),
    };
  }

  private issueCustomerCookie(
    res: Response,
    customer: CustomerDocument,
    rememberMe = true,
  ): void {
    const ttlSeconds = rememberMe ? 7 * 24 * 60 * 60 : 12 * 60 * 60;
    const token = this.jwtService.sign(
      {
        sub: customer._id.toString(),
        email: customer.email,
        type: 'customer',
      },
      {
        secret: this.configService.get<string>('jwt.accessSecret'),
        expiresIn: ttlSeconds,
      },
    );

    res.cookie(
      CUSTOMER_ACCESS_COOKIE,
      token,
      this.buildCookieOptions(ttlSeconds * 1000),
    );
  }

  clearCustomerCookie(res: Response): void {
    const secure = this.configService.get<boolean>('cookies.secure') ?? false;
    const sameSite =
      this.configService.get<'lax' | 'strict' | 'none'>('cookies.sameSite') ||
      'lax';
    const domain = this.configService.get<string>('cookies.domain');
    res.clearCookie(CUSTOMER_ACCESS_COOKIE, {
      httpOnly: true,
      secure,
      sameSite,
      path: '/',
      ...(domain ? { domain } : {}),
    });
  }

  private serializeCustomer(
    customer: CustomerDocument,
    walletBalance = 0,
  ): SerializedCustomerProfile {
    return {
      id: customer._id.toString(),
      customerCode: customer.customerCode,
      displayName: customer.displayName,
      firstName: customer.firstName || '',
      lastName: customer.lastName || '',
      email: customer.email,
      username: customer.username || '',
      phone: customer.phone || '',
      countryName: customer.countryName || '',
      currency: customer.currency || 'USD',
      tier: customer.tier || '',
      role: customer.role || 'CUSTOMER',
      emailVerified: Boolean(customer.emailVerified),
      kycVerified: Boolean(customer.kycVerified),
      apiEnabled: Boolean(customer.apiSettings?.apiEnabled),
      avatarUrl: customer.avatarUrl || '',
      walletBalance,
    };
  }

  async startRegistration(dto: StartCustomerRegistrationDto) {
    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim().toLowerCase();

    const [existingEmail, existingUsername] = await Promise.all([
      this.customerModel.exists({ email }),
      this.customerModel.exists({ username }),
    ]);

    if (existingEmail) {
      throw new ConflictException('البريد الإلكتروني مسجل بالفعل.');
    }
    if (existingUsername) {
      throw new ConflictException('اسم المستخدم مستخدم بالفعل، اختر اسماً آخر.');
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });

    const expiryMinutes =
      this.configService.get<number>('otp.expiryMinutes') || 10;
    const resendCooldownSeconds =
      this.configService.get<number>('otp.resendCooldownSeconds') || 60;

    const code = this.generateOtpCode();
    const otpHash = this.hashOtp(code);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + expiryMinutes * 60 * 1000);

    await this.pendingModel.findOneAndUpdate(
      { email },
      {
        email,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        username,
        passwordHash,
        countryName: dto.countryName?.trim() || 'مصر',
        phone: dto.phone.trim(),
        currency: dto.currency?.trim() || 'USD',
        referralCode: dto.referralCode?.trim() || '',
        otpHash,
        expiresAt,
        lastSentAt: now,
        attempts: 0,
      },
      { upsert: true, new: true },
    );

    await this.emailService.sendVerificationOtp({
      to: email,
      firstName: dto.firstName.trim(),
      code,
      expiryMinutes,
    });

    return {
      ok: true,
      email,
      expiresInSeconds: expiryMinutes * 60,
      resendCooldownSeconds,
    };
  }

  async resendOtp(dto: ResendRegistrationOtpDto) {
    const currentEmail = dto.email.trim().toLowerCase();
    const targetEmail = dto.newEmail?.trim().toLowerCase() || currentEmail;

    const pending = await this.pendingModel
      .findOne({ email: currentEmail })
      .exec();
    if (!pending) {
      throw new NotFoundException(
        'لم يتم العثور على طلب تسجيل نشط لهذا البريد، يرجى إعادة التسجيل.',
      );
    }

    const cooldownSeconds =
      this.configService.get<number>('otp.resendCooldownSeconds') || 60;
    const elapsedSeconds = Math.floor(
      (Date.now() - pending.lastSentAt.getTime()) / 1000,
    );
    if (elapsedSeconds < cooldownSeconds) {
      const wait = cooldownSeconds - elapsedSeconds;
      throw new BadRequestException(
        `يرجى الانتظار ${wait} ثانية قبل إعادة إرسال الرمز.`,
      );
    }

    if (targetEmail !== currentEmail) {
      const emailTaken = await this.customerModel.exists({
        email: targetEmail,
      });
      if (emailTaken) {
        throw new ConflictException('البريد الإلكتروني الجديد مسجل بالفعل.');
      }
      await this.pendingModel.deleteMany({ email: targetEmail }).exec();
      pending.email = targetEmail;
    }

    const expiryMinutes =
      this.configService.get<number>('otp.expiryMinutes') || 10;
    const code = this.generateOtpCode();
    const now = new Date();

    pending.otpHash = this.hashOtp(code);
    pending.expiresAt = new Date(now.getTime() + expiryMinutes * 60 * 1000);
    pending.lastSentAt = now;
    pending.attempts = 0;
    await pending.save();

    await this.emailService.sendVerificationOtp({
      to: targetEmail,
      firstName: pending.firstName,
      code,
      expiryMinutes,
    });

    return {
      ok: true,
      email: targetEmail,
      expiresInSeconds: expiryMinutes * 60,
      resendCooldownSeconds: cooldownSeconds,
    };
  }

  async verifyOtp(dto: VerifyRegistrationOtpDto, res: Response) {
    const email = dto.email.trim().toLowerCase();
    const pending = await this.pendingModel.findOne({ email }).exec();

    if (!pending) {
      throw new NotFoundException(
        'لا يوجد طلب تسجيل نشط لهذا البريد الإلكتروني.',
      );
    }

    if (pending.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException(
        'انتهت صلاحية رمز التحقق، يرجى طلب رمز جديد.',
      );
    }

    if (pending.attempts >= 5) {
      throw new BadRequestException(
        'تم تجاوز عدد المحاولات المسموح بها، يرجى طلب رمز تحقق جديد.',
      );
    }

    if (this.hashOtp(dto.code.trim()) !== pending.otpHash) {
      pending.attempts += 1;
      await pending.save();
      throw new BadRequestException('رمز التحقق غير صحيح، يرجى التأكد والمحاولة.');
    }

    const [existingEmail, existingUsername] = await Promise.all([
      this.customerModel.exists({ email: pending.email }),
      this.customerModel.exists({ username: pending.username }),
    ]);
    if (existingEmail || existingUsername) {
      await this.pendingModel.deleteOne({ _id: pending._id }).exec();
      throw new ConflictException('الحساب مسجل بالفعل، يمكنك تسجيل الدخول.');
    }

    const customerCode = await this.generateCustomerCode();
    const customer = await this.customerModel.create({
      customerCode,
      displayName: `${pending.firstName} ${pending.lastName}`.trim(),
      firstName: pending.firstName,
      lastName: pending.lastName,
      email: pending.email,
      username: pending.username,
      passwordHash: pending.passwordHash,
      phone: pending.phone,
      countryName: pending.countryName,
      currency: pending.currency || 'USD',
      referralCode: pending.referralCode || '',
      emailVerified: true,
      status: 'active',
      role: 'CUSTOMER',
      tier: '',
      lastLoginAt: new Date(),
    });

    await this.walletModel.create({
      customerId: customer._id,
      balance: 0,
      totalDeposits: 0,
      totalWithdrawals: 0,
      totalSpending: 0,
      status: 'active',
    });

    await this.pendingModel.deleteOne({ _id: pending._id }).exec();

    this.issueCustomerCookie(res, customer, true);

    return {
      customer: this.serializeCustomer(customer, 0),
    };
  }

  async login(dto: CustomerLoginDto, res: Response) {
    const identifier = dto.identifier.trim().toLowerCase();

    const customer = await this.customerModel
      .findOne(
        identifier.includes('@')
          ? { email: identifier }
          : { username: identifier },
      )
      .select('+passwordHash')
      .exec();

    if (!customer || !customer.passwordHash) {
      throw new UnauthorizedException(
        'بيانات الدخول غير صحيحة، يرجى التحقق من البريد أو كلمة المرور.',
      );
    }

    const valid = await argon2.verify(customer.passwordHash, dto.password);
    if (!valid) {
      throw new UnauthorizedException(
        'بيانات الدخول غير صحيحة، يرجى التحقق من البريد أو كلمة المرور.',
      );
    }

    if (customer.status !== 'active') {
      throw new ForbiddenException(
        'هذا الحساب غير نشط حالياً. يرجى التواصل مع الدعم الفني.',
      );
    }

    if (!/^#\d{4}$/.test(customer.customerCode || '')) {
      customer.customerCode = await this.generateCustomerCode();
    }
    customer.lastLoginAt = new Date();
    await customer.save();

    const wallet = await this.walletModel
      .findOne({ customerId: customer._id })
      .select('balance')
      .lean()
      .exec();

    this.issueCustomerCookie(res, customer, dto.rememberMe ?? true);

    return {
      customer: this.serializeCustomer(customer, wallet?.balance ?? 0),
    };
  }

  private async authenticateCustomerToken(
    token: string | undefined,
  ): Promise<CustomerDocument> {
    if (!token) {
      throw new UnauthorizedException('يرجى تسجيل الدخول للمتابعة.');
    }

    let payload: { sub?: string; type?: string };
    try {
      payload = this.jwtService.verify<{ sub?: string; type?: string }>(token, {
        secret: this.configService.get<string>('jwt.accessSecret'),
      });
    } catch {
      throw new UnauthorizedException('انتهت صلاحية الجلسة، يرجى تسجيل الدخول.');
    }

    if (payload.type !== 'customer' || !payload.sub) {
      throw new UnauthorizedException('جلسة غير صالحة.');
    }

    const customer = await this.customerModel.findById(payload.sub).exec();
    if (!customer || customer.status !== 'active') {
      throw new UnauthorizedException('الحساب غير متاح.');
    }

    return customer;
  }

  private async getWalletBalance(customerId: CustomerDocument['_id']) {
    const wallet = await this.walletModel
      .findOne({ customerId })
      .select('balance')
      .lean()
      .exec();
    return wallet?.balance ?? 0;
  }

  private removeLocalAvatarFile(avatarUrl?: string) {
    if (!avatarUrl || !avatarUrl.startsWith('/uploads/avatars/')) {
      return;
    }
    const fileName = avatarUrl.replace('/uploads/avatars/', '');
    if (!fileName || fileName.includes('..') || fileName.includes('/')) {
      return;
    }
    const filePath = join(process.cwd(), 'uploads', 'avatars', fileName);
    if (existsSync(filePath)) {
      try {
        unlinkSync(filePath);
      } catch {
        // ignore cleanup error
      }
    }
  }

  async getMeFromToken(token: string | undefined) {
    const customer = await this.authenticateCustomerToken(token);
    await this.ensureShortCustomerCode(customer);
    const balance = await this.getWalletBalance(customer._id);
    return {
      customer: this.serializeCustomer(customer, balance),
    };
  }

  async updateMyProfile(
    token: string | undefined,
    dto: UpdateCustomerProfileDto,
  ) {
    const customer = await this.authenticateCustomerToken(token);

    const firstName = dto.firstName.trim();
    const lastName = dto.lastName.trim();
    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim().toLowerCase();
    const phone = dto.phone.trim();

    if (email !== customer.email) {
      const emailTaken = await this.customerModel.exists({ email });
      if (emailTaken) {
        throw new ConflictException(
          'البريد الإلكتروني مستخدم بالفعل من قبل حساب آخر.',
        );
      }
      customer.email = email;
    }

    if (username !== (customer.username || '').toLowerCase()) {
      const usernameTaken = await this.customerModel.exists({ username });
      if (usernameTaken) {
        throw new ConflictException(
          'اسم المستخدم مستخدم بالفعل من قبل حساب آخر.',
        );
      }
      customer.username = username;
    }

    customer.firstName = firstName;
    customer.lastName = lastName;
    customer.displayName = `${firstName} ${lastName}`.trim();
    customer.phone = phone;
    await customer.save();

    const balance = await this.getWalletBalance(customer._id);
    return {
      customer: this.serializeCustomer(customer, balance),
    };
  }

  async uploadMyAvatar(
    token: string | undefined,
    file: Express.Multer.File | undefined,
  ) {
    const customer = await this.authenticateCustomerToken(token);

    if (!file || !file.buffer?.length) {
      throw new BadRequestException('يرجى اختيار صورة صالحة للرفع.');
    }

    const allowedMimes = new Set([
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/gif',
    ]);
    if (!allowedMimes.has(file.mimetype)) {
      throw new BadRequestException(
        'صيغة الصورة غير مدعومة. الصيغ المدعومة: JPG, PNG, WEBP, GIF.',
      );
    }

    const avatarsDir = join(process.cwd(), 'uploads', 'avatars');
    if (!existsSync(avatarsDir)) {
      mkdirSync(avatarsDir, { recursive: true });
    }

    const filename = `${customer._id.toString()}-${Date.now()}.webp`;
    const outputPath = join(avatarsDir, filename);

    try {
      await sharp(file.buffer)
        .rotate()
        .resize(512, 512, { fit: 'cover', position: 'center' })
        .webp({ quality: 85 })
        .toFile(outputPath);
    } catch {
      throw new BadRequestException('تعذر معالجة الصورة، يرجى اختيار ملف صورة سليم.');
    }

    const previousAvatar = customer.avatarUrl;
    customer.avatarUrl = `/uploads/avatars/${filename}`;
    await customer.save();

    this.removeLocalAvatarFile(previousAvatar);

    const balance = await this.getWalletBalance(customer._id);
    return {
      customer: this.serializeCustomer(customer, balance),
    };
  }

  async removeMyAvatar(token: string | undefined) {
    const customer = await this.authenticateCustomerToken(token);
    const previousAvatar = customer.avatarUrl;
    customer.avatarUrl = '';
    await customer.save();

    this.removeLocalAvatarFile(previousAvatar);

    const balance = await this.getWalletBalance(customer._id);
    return {
      customer: this.serializeCustomer(customer, balance),
    };
  }
}
