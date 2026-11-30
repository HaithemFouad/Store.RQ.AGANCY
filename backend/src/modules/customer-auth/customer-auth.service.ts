import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  UnauthorizedException,
  forwardRef,
} from '@nestjs/common';
import { SecurityBanService } from '../../common/security/security-ban.service';
import { SecurityEventsService } from '../../common/security/security-events.service';
import {
  CustomerRefreshToken,
  type CustomerRefreshTokenDocument,
} from '../../common/security/schemas/customer-refresh-token.schema';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import * as argon2 from 'argon2';
import { createHash, randomBytes, randomInt } from 'crypto';
import type { CookieOptions, Response } from 'express';
import { OAuth2Client } from 'google-auth-library';
import { existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { type ClientSession, Connection, Model } from 'mongoose';
import sharp from 'sharp';
import { CustomersFinanceService } from '../customers/customers-finance.service';
import {
  CustomerWallet,
  type CustomerWalletDocument,
} from '../customers/schemas/customer-wallet.schema';
import {
  Customer,
  type CustomerDocument,
} from '../customers/schemas/customer.schema';
import type {
  CompleteCustomerProfileDto,
  CustomerLoginDto,
  GoogleCustomerLoginDto,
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
export const CUSTOMER_REFRESH_COOKIE = 'rq_customer_refresh';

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
    @Optional() private readonly securityBanService?: SecurityBanService,
    @Optional() private readonly securityEventsService?: SecurityEventsService,
    @Optional()
    @InjectModel(CustomerRefreshToken.name)
    private readonly refreshTokenModel?: Model<CustomerRefreshTokenDocument>,
    @Optional() @InjectConnection() private readonly connection?: Connection,
    @Optional()
    @Inject(forwardRef(() => CustomersFinanceService))
    private readonly financeService?: CustomersFinanceService,
  ) {}

  private readonly googleOAuthClient = new OAuth2Client();

  private async runWithOptionalTransaction<T>(
    work: (session: ClientSession | null) => Promise<T>,
  ): Promise<T> {
    if (!this.connection) {
      return work(null);
    }
    const session = await this.connection.startSession();
    try {
      let result!: T;
      await session.withTransaction(async () => {
        result = await work(session);
      });
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (
        msg.includes('Transaction numbers are only allowed') ||
        msg.includes('replica set')
      ) {
        return work(null);
      }
      throw err;
    } finally {
      await session.endSession();
    }
  }

  private async ensureWallet(
    customerId: CustomerDocument['_id'],
    session: ClientSession | null,
  ): Promise<CustomerWalletDocument> {
    if (this.financeService) {
      return this.financeService.ensureWalletForCustomer(customerId, session);
    }
    const existing = await this.walletModel
      .findOne({ customerId })
      .session(session)
      .exec();
    if (existing) return existing;
    const [created] = await this.walletModel.create(
      [{ customerId, balance: 0, currency: 'EGP' }],
      session ? { session } : undefined,
    );
    return created;
  }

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

  private buildCookieOptions(maxAgeMs: number, path = '/'): CookieOptions {
    const isProd = this.configService.get<string>('nodeEnv') === 'production';
    const secure =
      this.configService.get<boolean>('cookies.secure') ?? isProd;
    const sameSite =
      this.configService.get<'lax' | 'strict' | 'none'>('cookies.sameSite') ||
      'lax';
    const domain = this.configService.get<string>('cookies.domain');

    return {
      httpOnly: true,
      secure,
      sameSite,
      path,
      maxAge: maxAgeMs,
      ...(domain ? { domain } : {}),
    };
  }

  private async issueCustomerCookie(
    res: Response,
    customer: CustomerDocument,
    rememberMe = true,
    familyIdOverride?: string,
  ): Promise<void> {
    const accessTtlSeconds = 15 * 60; // Short-lived access token (15 min)
    const refreshTtlSeconds = rememberMe ? 7 * 24 * 60 * 60 : 12 * 60 * 60;
    const tokenVersion = customer.tokenVersion ?? 0;

    const token = this.jwtService.sign(
      {
        sub: customer._id.toString(),
        email: customer.email,
        type: 'customer',
        tokenVersion,
      },
      {
        secret: this.configService.get<string>('jwt.accessSecret'),
        expiresIn: accessTtlSeconds,
      },
    );

    res.cookie(
      CUSTOMER_ACCESS_COOKIE,
      token,
      this.buildCookieOptions(accessTtlSeconds * 1000, '/'),
    );

    if (this.refreshTokenModel) {
      const rawRefresh = randomBytes(48).toString('hex');
      const tokenHash = createHash('sha256').update(rawRefresh).digest('hex');
      const familyId = familyIdOverride || randomBytes(16).toString('hex');
      await this.refreshTokenModel.create({
        customerId: customer._id,
        tokenHash,
        familyId,
        tokenVersion,
        expiresAt: new Date(Date.now() + refreshTtlSeconds * 1000),
      });
      res.cookie(
        CUSTOMER_REFRESH_COOKIE,
        rawRefresh,
        this.buildCookieOptions(refreshTtlSeconds * 1000, '/api/v1/auth'),
      );
    }
  }

  clearCustomerCookie(res: Response): void {
    const isProd = this.configService.get<string>('nodeEnv') === 'production';
    const secure =
      this.configService.get<boolean>('cookies.secure') ?? isProd;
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
    res.clearCookie(CUSTOMER_REFRESH_COOKIE, {
      httpOnly: true,
      secure,
      sameSite,
      path: '/api/v1/auth',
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
      currency: 'EGP',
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
        currency: 'EGP',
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
      currency: 'EGP',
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

    await this.issueCustomerCookie(res, customer, true);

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

    this.securityBanService?.assertCustomerNotSecurityBanned(customer);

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

    await this.issueCustomerCookie(res, customer, dto.rememberMe ?? true);

    return {
      customer: this.serializeCustomer(customer, wallet?.balance ?? 0),
    };
  }

  async verifyGoogleIdToken(credential: string): Promise<{
    googleId: string;
    email: string;
    firstName: string;
    lastName: string;
    displayName: string;
    avatarUrl: string;
  }> {
    const clientId =
      this.configService.get<string>('google.clientId')?.trim() ||
      process.env.GOOGLE_CLIENT_ID?.trim() ||
      '';
    if (!clientId) {
      throw new BadRequestException(
        'تسجيل الدخول عبر Google غير مهيأ حالياً على الخادم.',
      );
    }

    let payload:
      | {
          sub?: string;
          email?: string;
          email_verified?: boolean;
          iss?: string;
          exp?: number;
          given_name?: string;
          family_name?: string;
          name?: string;
          picture?: string;
        }
      | undefined;

    try {
      const ticket = await this.googleOAuthClient.verifyIdToken({
        idToken: credential,
        audience: clientId,
      });
      payload = ticket.getPayload();
    } catch {
      throw new UnauthorizedException('رمز التحقق من Google غير صالح أو منتهي.');
    }

    if (!payload || !payload.sub || !payload.email) {
      throw new UnauthorizedException('بيانات حساب Google غير مكتملة.');
    }

    if (
      payload.iss !== 'accounts.google.com' &&
      payload.iss !== 'https://accounts.google.com'
    ) {
      throw new UnauthorizedException('مصدر رمز Google غير موثوق.');
    }

    if (!payload.exp || payload.exp * 1000 <= Date.now()) {
      throw new UnauthorizedException('انتهت صلاحية رمز Google، يرجى المحاولة مرة أخرى.');
    }

    if (payload.email_verified !== true) {
      throw new UnauthorizedException(
        'يجب أن يكون البريد الإلكتروني موثقاً لدى Google.',
      );
    }

    const email = payload.email.trim().toLowerCase();
    const firstName = (payload.given_name || email.split('@')[0] || 'عميل').trim();
    const lastName = (payload.family_name || '').trim();
    const displayName = (
      payload.name || `${firstName} ${lastName}`.trim()
    ).trim();

    return {
      googleId: payload.sub.trim(),
      email,
      firstName,
      lastName,
      displayName: displayName || firstName,
      avatarUrl: (payload.picture || '').trim(),
    };
  }

  async loginWithGoogle(dto: GoogleCustomerLoginDto, res: Response) {
    const profile = await this.verifyGoogleIdToken(dto.credential);

    const resolveOrCreate = async (): Promise<{
      customer: CustomerDocument;
      walletBalance: number;
    }> => {
      return this.runWithOptionalTransaction(async (session) => {
        const [byGoogleId, byEmail] = await Promise.all([
          this.customerModel
            .findOne({ googleId: profile.googleId })
            .select('+passwordHash')
            .session(session)
            .exec(),
          this.customerModel
            .findOne({ email: profile.email })
            .select('+passwordHash')
            .session(session)
            .exec(),
        ]);

        if (
          byGoogleId &&
          byEmail &&
          byGoogleId._id.toString() !== byEmail._id.toString()
        ) {
          throw new ConflictException(
            'حساب Google هذا مرتبط بحساب عميل آخر بالفعل.',
          );
        }

        const existing = byGoogleId ?? byEmail;
        if (existing) {
          this.securityBanService?.assertCustomerNotSecurityBanned(existing);
          if (existing.status !== 'active') {
            throw new ForbiddenException(
              'هذا الحساب غير نشط حالياً. يرجى التواصل مع الدعم الفني.',
            );
          }

          if (existing.googleId && existing.googleId !== profile.googleId) {
            throw new ConflictException(
              'هذا البريد الإلكتروني مرتبط بحساب Google مختلف.',
            );
          }

          if (!existing.googleId) {
            existing.googleId = profile.googleId;
          }
          existing.emailVerified = true;
          existing.authProvider = existing.passwordHash ? 'both' : 'google';
          if (!/^#\d{4}$/.test(existing.customerCode || '')) {
            existing.customerCode = await this.generateCustomerCode();
          }
          existing.lastLoginAt = new Date();
          await existing.save({ session: session ?? undefined });

          const wallet = await this.ensureWallet(existing._id, session);
          return { customer: existing, walletBalance: wallet.balance ?? 0 };
        }

        // First-time Google registration -> customer role only, balance 0
        const customerCode = await this.generateCustomerCode();
        const usernameSuffix = randomBytes(4).toString('hex');
        const [created] = await this.customerModel.create(
          [
            {
              customerCode,
              displayName: profile.displayName,
              firstName: profile.firstName,
              lastName: profile.lastName,
              avatarUrl: profile.avatarUrl,
              email: profile.email,
              username: `g_${usernameSuffix}`,
              passwordHash: null,
              emailVerified: true,
              googleId: profile.googleId,
              authProvider: 'google',
              role: 'CUSTOMER',
              tier: '',
              currency: 'EGP',
              status: 'active',
              lastLoginAt: new Date(),
            },
          ],
          session ? { session } : undefined,
        );

        const wallet = await this.ensureWallet(created._id, session);
        return { customer: created, walletBalance: wallet.balance ?? 0 };
      });
    };

    let outcome: { customer: CustomerDocument; walletBalance: number };
    try {
      outcome = await resolveOrCreate();
    } catch (err: unknown) {
      if ((err as { code?: number })?.code === 11000) {
        // Concurrent first-time Google login race -> re-run once to link/login existing
        outcome = await resolveOrCreate();
      } else {
        throw err;
      }
    }

    await this.issueCustomerCookie(
      res,
      outcome.customer,
      dto.rememberMe ?? true,
    );

    return {
      customer: this.serializeCustomer(
        outcome.customer,
        outcome.walletBalance,
      ),
    };
  }

  async refreshSession(
    refreshToken: string | undefined,
    res: Response,
  ): Promise<{ ok: true }> {
    if (!refreshToken || !this.refreshTokenModel) {
      this.clearCustomerCookie(res);
      throw new UnauthorizedException('يرجى تسجيل الدخول للمتابعة.');
    }
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
    const stored = await this.refreshTokenModel
      .findOne({ tokenHash })
      .exec();

    if (!stored) {
      this.clearCustomerCookie(res);
      throw new UnauthorizedException('انتهت صلاحية الجلسة، يرجى تسجيل الدخول.');
    }

    // Reuse detection: if an already-rotated token is presented, revoke entire family & bump tokenVersion
    if (stored.revokedAt) {
      if (this.securityEventsService) {
        await this.securityEventsService.revokeAllCustomerSessions(
          stored.customerId,
        );
      } else {
        await this.refreshTokenModel
          .updateMany(
            { familyId: stored.familyId, revokedAt: null },
            { $set: { revokedAt: new Date() } },
          )
          .exec();
      }
      this.clearCustomerCookie(res);
      throw new UnauthorizedException(
        'تم اكتشاف إعادة استخدام رمز الجلسة، يرجى تسجيل الدخول من جديد.',
      );
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      await this.refreshTokenModel.deleteOne({ _id: stored._id }).exec();
      this.clearCustomerCookie(res);
      throw new UnauthorizedException('انتهت صلاحية الجلسة، يرجى تسجيل الدخول.');
    }

    const customer = await this.customerModel.findById(stored.customerId).exec();
    if (!customer || customer.status !== 'active') {
      this.clearCustomerCookie(res);
      throw new UnauthorizedException('الحساب غير متاح.');
    }

    this.securityBanService?.assertCustomerNotSecurityBanned(customer);

    if ((stored.tokenVersion ?? 0) !== (customer.tokenVersion ?? 0)) {
      this.clearCustomerCookie(res);
      throw new UnauthorizedException('تم إنهاء الجلسة، يرجى تسجيل الدخول.');
    }

    // Rotate refresh token atomically within the same family
    const rotated = await this.refreshTokenModel
      .findOneAndUpdate(
        { _id: stored._id, revokedAt: null },
        { $set: { revokedAt: new Date() } },
        { new: true },
      )
      .exec();

    if (!rotated) {
      this.clearCustomerCookie(res);
      throw new UnauthorizedException('انتهت صلاحية الجلسة، يرجى تسجيل الدخول.');
    }

    await this.issueCustomerCookie(res, customer, true, stored.familyId);
    return { ok: true };
  }

  async logoutEverywhere(
    accessToken: string | undefined,
    res: Response,
  ): Promise<{ ok: true }> {
    const customer = await this.authenticateCustomerToken(accessToken);
    if (this.securityEventsService) {
      await this.securityEventsService.revokeAllCustomerSessions(customer._id);
    } else {
      await this.customerModel
        .updateOne({ _id: customer._id }, { $inc: { tokenVersion: 1 } })
        .exec();
    }
    this.clearCustomerCookie(res);
    return { ok: true };
  }

  private async authenticateCustomerToken(
    token: string | undefined,
  ): Promise<CustomerDocument> {
    if (!token) {
      throw new UnauthorizedException('يرجى تسجيل الدخول للمتابعة.');
    }

    let payload: { sub?: string; type?: string; tokenVersion?: number };
    try {
      payload = this.jwtService.verify<{
        sub?: string;
        type?: string;
        tokenVersion?: number;
      }>(token, {
        secret: this.configService.get<string>('jwt.accessSecret'),
      });
    } catch {
      throw new UnauthorizedException('انتهت صلاحية الجلسة، يرجى تسجيل الدخول.');
    }

    if (payload.type !== 'customer' || !payload.sub) {
      throw new UnauthorizedException('جلسة غير صالحة.');
    }

    const customer = await this.customerModel.findById(payload.sub).exec();
    if (!customer) {
      throw new UnauthorizedException('الحساب غير متاح.');
    }
    if (
      typeof payload.tokenVersion === 'number' &&
      payload.tokenVersion !== (customer.tokenVersion ?? 0)
    ) {
      throw new UnauthorizedException('تم إنهاء الجلسة، يرجى تسجيل الدخول.');
    }
    this.securityBanService?.assertCustomerNotSecurityBanned(customer);
    if (customer.status !== 'active') {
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

  async completeMyProfile(
    token: string | undefined,
    dto: CompleteCustomerProfileDto,
  ) {
    const customer = await this.authenticateCustomerToken(token);

    customer.countryName = dto.countryName.trim();
    customer.phone = dto.phone.trim();
    customer.currency = (dto.currency || customer.currency || 'EGP')
      .trim()
      .toUpperCase();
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
