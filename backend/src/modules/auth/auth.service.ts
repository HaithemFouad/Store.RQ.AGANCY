import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { randomBytes } from 'crypto';
import type { CookieOptions, Response } from 'express';
import {
  ADMIN_ACCESS_COOKIE,
  ADMIN_CSRF_COOKIE,
  ADMIN_REFRESH_COOKIE,
} from '../../common/guards/admin-jwt.guard';
import type { AuthenticatedAdminContext } from '../../common/decorators/current-admin.decorator';
import type { RequestMeta } from '../../common/utils/request-meta.util';
import { AdminsService } from '../admins/admins.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { RolesService } from '../roles/roles.service';

export interface AuthTokenBundle {
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
  rememberMe: boolean;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly adminsService: AdminsService,
    private readonly rolesService: RolesService,
    private readonly auditLogsService: AuditLogsService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private async hashSecret(secret: string): Promise<string> {
    return argon2.hash(secret, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });
  }

  private getRefreshExpiryDate(rememberMe: boolean): Date {
    if (rememberMe) {
      const days =
        this.configService.get<number>('jwt.refreshTokenTtlDays') || 7;
      return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    }
    const hours =
      this.configService.get<number>('jwt.refreshTokenShortTtlHours') || 12;
    return new Date(Date.now() + hours * 60 * 60 * 1000);
  }

  private async signAccessToken(
    adminId: string,
    sessionId: string,
  ): Promise<string> {
    const ttl =
      this.configService.get<number>('jwt.accessTokenTtlSeconds') || 900;
    return this.jwtService.signAsync(
      {
        sub: adminId,
        sid: sessionId,
        type: 'access',
      },
      {
        secret: this.configService.get<string>('jwt.accessSecret'),
        expiresIn: ttl,
      },
    );
  }

  private buildCookieOptions(
    httpOnly: boolean,
    maxAgeMs?: number,
  ): CookieOptions {
    const domain = this.configService.get<string>('cookies.domain');
    const secure = this.configService.get<boolean>('cookies.secure') ?? false;
    const sameSite =
      this.configService.get<'lax' | 'strict' | 'none'>('cookies.sameSite') ||
      'lax';

    const options: CookieOptions = {
      httpOnly,
      secure,
      sameSite,
      path: '/',
    };

    if (domain) {
      options.domain = domain;
    }
    if (typeof maxAgeMs === 'number') {
      options.maxAge = maxAgeMs;
    }

    return options;
  }

  setAuthCookies(res: Response, bundle: AuthTokenBundle): void {
    const accessTtlMs =
      (this.configService.get<number>('jwt.accessTokenTtlSeconds') || 900) *
      1000;
    const refreshTtlMs = bundle.rememberMe
      ? (this.configService.get<number>('jwt.refreshTokenTtlDays') || 7) *
        24 *
        60 *
        60 *
        1000
      : undefined;

    res.cookie(
      ADMIN_ACCESS_COOKIE,
      bundle.accessToken,
      this.buildCookieOptions(true, accessTtlMs),
    );
    res.cookie(
      ADMIN_REFRESH_COOKIE,
      bundle.refreshToken,
      this.buildCookieOptions(true, refreshTtlMs),
    );
    res.cookie(
      ADMIN_CSRF_COOKIE,
      bundle.csrfToken,
      this.buildCookieOptions(false, refreshTtlMs),
    );
  }

  clearAuthCookies(res: Response): void {
    const httpOnlyOpts = this.buildCookieOptions(true);
    const csrfOpts = this.buildCookieOptions(false);
    res.clearCookie(ADMIN_ACCESS_COOKIE, httpOnlyOpts);
    res.clearCookie(ADMIN_REFRESH_COOKIE, httpOnlyOpts);
    res.clearCookie(ADMIN_CSRF_COOKIE, csrfOpts);
  }

  async login(
    input: { email: string; password: string; rememberMe?: boolean },
    meta: RequestMeta,
  ) {
    const normalizedEmail = this.adminsService.normalizeEmail(input.email);
    const admin =
      await this.adminsService.findByEmailWithPassword(normalizedEmail);

    if (!admin) {
      await this.auditLogsService.record({
        actorEmail: normalizedEmail,
        module: 'المصادقة',
        action: 'محاولة تسجيل دخول فاشلة',
        summary: 'محاولة دخول ببريد غير مسجل.',
        result: 'failed',
        ...meta,
      });
      throw new UnauthorizedException('بيانات الدخول غير صحيحة.');
    }

    if (admin.lockedUntil && admin.lockedUntil.getTime() > Date.now()) {
      await this.auditLogsService.record({
        actorId: admin._id,
        actorEmail: admin.email,
        module: 'المصادقة',
        action: 'حساب مقفل مؤقتاً',
        entityId: admin._id.toString(),
        summary: 'تم رفض محاولة الدخول بسبب تجاوز الحد المسموح للمحاولات الفاشلة.',
        result: 'failed',
        ...meta,
      });
      throw new HttpException(
        'تم تقييد محاولات الدخول مؤقتاً بسبب تكرار المحاولات الخاطئة. يرجى المحاولة لاحقاً.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    if (admin.status !== 'active') {
      await this.auditLogsService.record({
        actorId: admin._id,
        actorEmail: admin.email,
        module: 'المصادقة',
        action: 'رفض دخول حساب غير نشط',
        entityId: admin._id.toString(),
        summary: `محاولة دخول لحساب بحالة (${admin.status}).`,
        result: 'failed',
        ...meta,
      });
      throw new ForbiddenException(
        admin.status === 'suspended'
          ? 'هذا الحساب موقوف حالياً. تواصل مع المدير العام.'
          : 'هذا الحساب غير نشط حالياً.',
      );
    }

    const passwordValid = await argon2.verify(
      admin.passwordHash,
      input.password,
    );
    if (!passwordValid) {
      const maxAttempts =
        this.configService.get<number>('security.loginMaxFailedAttempts') || 5;
      const lockoutMinutes =
        this.configService.get<number>('security.loginLockoutMinutes') || 15;
      await this.adminsService.recordFailedLoginAttempt(
        admin._id,
        maxAttempts,
        lockoutMinutes,
      );
      await this.auditLogsService.record({
        actorId: admin._id,
        actorEmail: admin.email,
        module: 'المصادقة',
        action: 'كلمة مرور خاطئة',
        entityId: admin._id.toString(),
        summary: 'فشل تسجيل الدخول بسبب كلمة مرور غير صحيحة.',
        result: 'failed',
        ...meta,
      });
      throw new UnauthorizedException('بيانات الدخول غير صحيحة.');
    }

    const role = await this.rolesService.findById(admin.roleId);
    if (!role || role.status !== 'active') {
      throw new ForbiddenException('الدور الإداري المرتبط بهذا الحساب غير نشط.');
    }

    const rememberMe = input.rememberMe !== false;
    const refreshSecret = randomBytes(48).toString('hex');
    const refreshTokenHash = await this.hashSecret(refreshSecret);
    const expiresAt = this.getRefreshExpiryDate(rememberMe);

    const session = await this.adminsService.createSession({
      adminId: admin._id,
      refreshTokenHash,
      rememberMe,
      expiresAt,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    });

    await this.adminsService.recordSuccessfulLogin(admin._id);

    const sessionId = session._id.toString();
    const accessToken = await this.signAccessToken(
      admin._id.toString(),
      sessionId,
    );
    const csrfToken = randomBytes(32).toString('hex');

    await this.auditLogsService.record({
      actorId: admin._id,
      actorEmail: admin.email,
      module: 'المصادقة',
      action: 'تسجيل دخول ناجح',
      entityId: sessionId,
      summary: 'تم تسجيل الدخول إلى لوحة الإدارة بنجاح.',
      result: 'success',
      ...meta,
    });

    return {
      tokens: {
        accessToken,
        refreshToken: `${sessionId}.${refreshSecret}`,
        csrfToken,
        rememberMe,
      } satisfies AuthTokenBundle,
      admin: {
        id: admin._id.toString(),
        name: admin.name,
        email: admin.email,
        status: admin.status,
        isTwoFactorEnabled: admin.isTwoFactorEnabled,
        lastLoginAt: new Date(),
        role: {
          id: role._id.toString(),
          code: role.code,
          nameAr: role.nameAr,
          nameEn: role.nameEn,
          permissionIds: role.permissionIds,
        },
      },
    };
  }

  async refresh(rawRefreshCookie: string | undefined, meta: RequestMeta) {
    if (!rawRefreshCookie || !rawRefreshCookie.includes('.')) {
      throw new UnauthorizedException('جلسة التحديث غير موجودة أو غير صالحة.');
    }

    const [sessionId, secret] = rawRefreshCookie.split('.');
    if (!sessionId || !secret) {
      throw new UnauthorizedException('تنسيق رمز التحديث غير صالح.');
    }

    const session = await this.adminsService.findSessionByIdWithHash(sessionId);
    if (!session) {
      throw new UnauthorizedException('الجلسة غير موجودة.');
    }

    // Reuse detection: if an already-revoked session's token is replayed, revoke all sessions
    if (session.revokedAt) {
      await this.adminsService.revokeAllAdminSessions(session.adminId);
      await this.auditLogsService.record({
        actorId: session.adminId,
        module: 'الأمان والجلسات',
        action: 'اكتشاف إعادة استخدام Refresh Token',
        entityId: sessionId,
        summary: 'تم إبطال جميع الجلسات للاشتباه في إعادة استخدام رمز تحديث مُبطل.',
        result: 'failed',
        ...meta,
      });
      throw new UnauthorizedException('تم إبطال الجلسة لأسباب أمنية.');
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      await this.adminsService.revokeSession(session._id);
      throw new UnauthorizedException('انتهت صلاحية الجلسة. يرجى تسجيل الدخول مجدداً.');
    }

    const secretValid = await argon2.verify(session.refreshTokenHash, secret);
    if (!secretValid) {
      await this.adminsService.revokeAllAdminSessions(session.adminId);
      await this.auditLogsService.record({
        actorId: session.adminId,
        module: 'الأمان والجلسات',
        action: 'رمز تحديث غير مطابق',
        entityId: sessionId,
        summary: 'محاولة تحديث برمز غير مطابق؛ تم إبطال جلسات الحساب.',
        result: 'failed',
        ...meta,
      });
      throw new UnauthorizedException('رمز التحديث غير صالح.');
    }

    const admin = await this.adminsService.findById(session.adminId);
    if (!admin || admin.status !== 'active') {
      await this.adminsService.revokeSession(session._id);
      throw new UnauthorizedException('حساب الإدارة غير نشط.');
    }

    const role = await this.rolesService.findById(admin.roleId);
    if (!role || role.status !== 'active') {
      await this.adminsService.revokeSession(session._id);
      throw new ForbiddenException('الدور الإداري غير نشط.');
    }

    const newSecret = randomBytes(48).toString('hex');
    const newHash = await this.hashSecret(newSecret);
    const newExpiresAt = this.getRefreshExpiryDate(session.rememberMe);

    await this.adminsService.rotateSessionRefreshToken(
      session._id,
      newHash,
      newExpiresAt,
      meta,
    );

    const accessToken = await this.signAccessToken(
      admin._id.toString(),
      session._id.toString(),
    );
    const csrfToken = randomBytes(32).toString('hex');

    return {
      tokens: {
        accessToken,
        refreshToken: `${session._id.toString()}.${newSecret}`,
        csrfToken,
        rememberMe: session.rememberMe,
      } satisfies AuthTokenBundle,
      admin: {
        id: admin._id.toString(),
        name: admin.name,
        email: admin.email,
        status: admin.status,
        isTwoFactorEnabled: admin.isTwoFactorEnabled,
        lastLoginAt: admin.lastLoginAt,
        role: {
          id: role._id.toString(),
          code: role.code,
          nameAr: role.nameAr,
          nameEn: role.nameEn,
          permissionIds: role.permissionIds,
        },
      },
    };
  }

  async logout(admin: AuthenticatedAdminContext, meta: RequestMeta) {
    await this.adminsService.revokeSession(admin.sessionId);
    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'المصادقة',
      action: 'تسجيل خروج',
      entityId: admin.sessionId,
      summary: 'تم إنهاء الجلسة الحالية بنجاح.',
      result: 'success',
      ...meta,
    });
  }

  async logoutAll(admin: AuthenticatedAdminContext, meta: RequestMeta) {
    const revokedCount = await this.adminsService.revokeAllAdminSessions(
      admin.id,
    );
    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'المصادقة',
      action: 'تسجيل خروج من كافة الجلسات',
      entityId: admin.id,
      summary: `تم إنهاء (${revokedCount}) جلسات نشطة للحساب.`,
      result: 'success',
      ...meta,
    });
    return { revokedCount };
  }
}
