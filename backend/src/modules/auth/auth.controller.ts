import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { randomBytes } from 'crypto';
import type { Request, Response } from 'express';
import {
  type AuthenticatedAdminContext,
  CurrentAdmin,
} from '../../common/decorators/current-admin.decorator';
import {
  ADMIN_CSRF_COOKIE,
  ADMIN_REFRESH_COOKIE,
  AdminJwtGuard,
} from '../../common/guards/admin-jwt.guard';
import { CsrfGuard } from '../../common/guards/csrf.guard';
import { extractRequestMeta } from '../../common/utils/request-meta.util';
import { AuthService } from './auth.service';
import { AdminLoginDto } from './dto/login.dto';

@ApiTags('Admin Auth')
@Controller('admin/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Authenticate admin user and issue HttpOnly cookies' })
  async login(
    @Body() dto: AdminLoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const meta = extractRequestMeta(req);
    const result = await this.authService.login(dto, meta);
    this.authService.setAuthCookies(res, result.tokens);

    return {
      admin: result.admin,
    };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Rotate refresh token and issue new access cookie' })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const meta = extractRequestMeta(req);
    const rawRefresh = req.cookies?.[ADMIN_REFRESH_COOKIE] as
      | string
      | undefined;

    try {
      const result = await this.authService.refresh(rawRefresh, meta);
      this.authService.setAuthCookies(res, result.tokens);
      return {
        admin: result.admin,
      };
    } catch (error) {
      this.authService.clearAuthCookies(res);
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard, AdminJwtGuard)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Revoke current admin session and clear cookies' })
  async logout(
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const meta = extractRequestMeta(req);
    await this.authService.logout(admin, meta);
    this.authService.clearAuthCookies(res);
    return { message: 'تم تسجيل الخروج بنجاح.' };
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard, AdminJwtGuard)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Revoke all sessions for the authenticated admin' })
  async logoutAll(
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const meta = extractRequestMeta(req);
    const { revokedCount } = await this.authService.logoutAll(admin, meta);
    this.authService.clearAuthCookies(res);
    return {
      message: 'تم إنهاء جميع الجلسات بنجاح.',
      revokedCount,
    };
  }

  @Get('me')
  @UseGuards(AdminJwtGuard)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Get authenticated admin profile and role permissions' })
  me(
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const csrfCookie = req.cookies?.[ADMIN_CSRF_COOKIE] as string | undefined;
    if (!csrfCookie) {
      // Ensure CSRF token is available for subsequent mutations
      res.cookie(ADMIN_CSRF_COOKIE, randomBytes(32).toString('hex'), {
        httpOnly: false,
        path: '/',
        sameSite: 'lax',
      });
    }

    return {
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        status: admin.status,
        isTwoFactorEnabled: admin.isTwoFactorEnabled,
        lastLoginAt: admin.lastLoginAt,
        role: admin.role,
      },
    };
  }
}
