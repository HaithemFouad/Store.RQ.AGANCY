import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { CookieOptions, Request, Response } from 'express';
import { AdminsService } from '../../modules/admins/admins.service';
import { RolesService } from '../../modules/roles/roles.service';
import type { AuthenticatedAdminContext } from '../decorators/current-admin.decorator';

export const ADMIN_ACCESS_COOKIE = 'rq_admin_access';
export const ADMIN_REFRESH_COOKIE = 'rq_admin_refresh';
export const ADMIN_CSRF_COOKIE = 'rq_admin_csrf';

interface AccessJwtPayload {
  sub: string;
  sid: string;
  type: string;
}

@Injectable()
export class AdminJwtGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly adminsService: AdminsService,
    private readonly rolesService: RolesService,
  ) {}

  private clearAdminCookies(response: Response | undefined): void {
    if (!response || typeof response.clearCookie !== 'function') return;
    const isProd = this.configService.get<string>('nodeEnv') === 'production';
    const secure =
      this.configService.get<boolean>('cookies.secure') ?? isProd;
    const sameSite =
      this.configService.get<'lax' | 'strict' | 'none'>('cookies.sameSite') ||
      'lax';
    const domain = this.configService.get<string>('cookies.domain');
    const baseOpts: CookieOptions = {
      secure,
      sameSite,
      path: '/',
      ...(domain ? { domain } : {}),
    };
    response.clearCookie(ADMIN_ACCESS_COOKIE, { ...baseOpts, httpOnly: true });
    response.clearCookie(ADMIN_REFRESH_COOKIE, { ...baseOpts, httpOnly: true });
    response.clearCookie(ADMIN_CSRF_COOKIE, { ...baseOpts, httpOnly: false });
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request & { admin?: AuthenticatedAdminContext }>();
    const response = http.getResponse<Response>();

    const token = request.cookies?.[ADMIN_ACCESS_COOKIE] as string | undefined;
    if (!token) {
      throw new UnauthorizedException('يرجى تسجيل الدخول للوصول إلى لوحة الإدارة.');
    }

    let payload: AccessJwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<AccessJwtPayload>(token, {
        secret: this.configService.get<string>('jwt.accessSecret'),
      });
    } catch {
      throw new UnauthorizedException('انتهت صلاحية الجلسة أو الرمز غير صالح.');
    }

    if (payload.type !== 'access' || !payload.sub || !payload.sid) {
      throw new UnauthorizedException('رمز المصادقة غير صالح.');
    }

    const session = await this.adminsService.findActiveSessionById(payload.sid);
    if (!session || session.adminId.toString() !== payload.sub) {
      this.clearAdminCookies(response);
      throw new UnauthorizedException('تم إبطال الجلسة أو انتهت صلاحيتها.');
    }

    const admin = await this.adminsService.findById(payload.sub);
    if (!admin || admin.status !== 'active') {
      throw new UnauthorizedException('حساب الإدارة غير نشط أو غير موجود.');
    }

    const role = await this.rolesService.findById(admin.roleId);
    if (!role || role.status !== 'active') {
      throw new ForbiddenException('الدور الإداري المرتبط بالحساب غير نشط.');
    }

    request.admin = {
      id: admin._id.toString(),
      sessionId: session._id.toString(),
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
    };

    return true;
  }
}
