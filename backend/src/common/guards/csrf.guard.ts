import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';
import type { Request } from 'express';
import { ADMIN_CSRF_COOKIE } from './admin-jwt.guard';

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const method = request.method.toUpperCase();

    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      return true;
    }

    const allowedOrigins =
      this.configService.get<string[]>('corsOrigins') || [];
    const origin = request.headers.origin;
    if (origin && allowedOrigins.length > 0 && !allowedOrigins.includes(origin)) {
      throw new ForbiddenException('Origin غير مصرح به.');
    }

    const cookieToken = request.cookies?.[ADMIN_CSRF_COOKIE] as
      | string
      | undefined;
    const headerToken = request.headers['x-csrf-token'];

    if (
      typeof cookieToken !== 'string' ||
      typeof headerToken !== 'string' ||
      !cookieToken ||
      !headerToken
    ) {
      throw new ForbiddenException('رمز الحماية CSRF مفقود.');
    }

    const cookieBuf = Buffer.from(cookieToken);
    const headerBuf = Buffer.from(headerToken);

    if (
      cookieBuf.length !== headerBuf.length ||
      !timingSafeEqual(cookieBuf, headerBuf)
    ) {
      throw new ForbiddenException('رمز الحماية CSRF غير صالح.');
    }

    return true;
  }
}
