import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Optional,
  type NestMiddleware,
} from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { SecurityBanService } from '../security/security-ban.service';
import { SecurityEventsService } from '../security/security-events.service';
import {
  getSecurityPolicyConfig,
  resolveClientIpInfo,
} from '../security/security-policy.config';

function findDangerousMongoKey(
  value: unknown,
  depth = 0,
): { key: string; sample: unknown } | null {
  if (depth > 12 || value === null || typeof value !== 'object') {
    return null;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findDangerousMongoKey(item, depth + 1);
      if (found) return found;
    }
    return null;
  }

  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (key.startsWith('$') || key.includes('.')) {
      return { key, sample: record[key] };
    }
    const nested = findDangerousMongoKey(record[key], depth + 1);
    if (nested) return nested;
  }

  return null;
}

@Injectable()
export class NoSqlInjectionMiddleware implements NestMiddleware {
  constructor(
    @Optional() private readonly securityEventsService?: SecurityEventsService,
    @Optional() private readonly securityBanService?: SecurityBanService,
  ) {}

  async use(req: Request, _res: Response, next: NextFunction) {
    // Lenient webhook discovery route: never block arbitrary provider payloads
    const reqPath = req.originalUrl || req.url || '';
    if (reqPath.startsWith('/api/v1/webhooks/providers/')) {
      next();
      return;
    }

    // Optional-auth step BEFORE security checks so public routes carry userId when logged in
    if (this.securityBanService) {
      const uid = this.securityBanService.extractCustomerIdFromRequest(req);
      if (uid) {
        (req as Request & { securityUserId?: string }).securityUserId =
          uid.toString();
      }
    }

    const cfg = getSecurityPolicyConfig();
    const ipInfo = resolveClientIpInfo(
      req,
      cfg.ipPolicy.trustProxy,
      cfg.ipPolicy.trustProxyHops,
    );

    if (this.securityEventsService) {
      const blockStatus = await this.securityEventsService.isIpBlocked(
        ipInfo.ip,
        ipInfo.misconfiguredProxy,
      );
      if (blockStatus.blocked) {
        throw new HttpException(
          {
            statusCode: HttpStatus.TOO_MANY_REQUESTS,
            code: 'IP_BLOCKED',
            blockedUntil: blockStatus.blockedUntil?.toISOString(),
            message: 'تم تقييد الطلبات مؤقتاً من هذا العنوان لأسباب أمنية.',
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    const targets: Array<{ source: 'body' | 'query' | 'params'; data: unknown }> =
      [
        { source: 'body', data: req.body },
        { source: 'query', data: req.query },
        { source: 'params', data: req.params },
      ];

    for (const target of targets) {
      const dangerous = findDangerousMongoKey(target.data);
      if (dangerous) {
        throw new BadRequestException({
          statusCode: HttpStatus.BAD_REQUEST,
          code: 'NOSQL_OPERATOR_KEY',
          severity: 'high',
          field: dangerous.key,
          rawSample: dangerous.key,
          message: 'يحتوي الحقل على رموز غير مسموح بها',
        });
      }
    }

    next();
  }
}
