import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
  Optional,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { SecurityBanService } from '../security/security-ban.service';
import { SecurityEventsService } from '../security/security-events.service';
import {
  classifyRejectionSeverity,
  getSecurityPolicyConfig,
  resolveClientIpInfo,
} from '../security/security-policy.config';
import {
  SAFE_TEXT_ERROR_MSG,
  isAttackLikeInput,
} from '../validation/safe-input.constants';

function extractSuspiciousInputSample(
  obj: unknown,
  depth = 0,
): { field: string; value: unknown; isNonString?: boolean } | null {
  if (depth > 5 || obj === null || obj === undefined) return null;
  if (typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
      if (key.toLowerCase().includes('password')) continue;
      if (key.startsWith('$') || key.includes('.')) {
        return { field: key, value: key };
      }
      if (typeof val === 'string' && isAttackLikeInput(val)) {
        return { field: key, value: val };
      }
      if (
        (Array.isArray(val) || (typeof val === 'object' && val !== null)) &&
        ['identifier', 'email', 'q', 'search', 'firstName', 'lastName'].includes(
          key,
        )
      ) {
        return { field: key, value: val, isNonString: true };
      }
      const nested = extractSuspiciousInputSample(val, depth + 1);
      if (nested) return nested;
    }
  }
  return null;
}

function isSafeTextRejectionMessage(msg: string | string[]): boolean {
  if (typeof msg === 'string') return msg.includes(SAFE_TEXT_ERROR_MSG);
  if (Array.isArray(msg)) {
    return msg.some((m) => typeof m === 'string' && m.includes(SAFE_TEXT_ERROR_MSG));
  }
  return false;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(
    @Optional() private readonly securityBanService?: SecurityBanService,
    @Optional() private readonly securityEventsService?: SecurityEventsService,
  ) {}

  async catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'حدث خطأ غير متوقع في الخادم.';
    let extraPayload: Record<string, unknown> = {};

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = res;
      } else if (typeof res === 'object' && res !== null) {
        const resObj = res as Record<string, unknown>;
        if ('message' in resObj) {
          message = resObj.message as string | string[];
        }
        const {
          message: _m,
          statusCode: _s,
          severity: _sev,
          rawSample: _raw,
          ...rest
        } = resObj;
        extraPayload = rest;
      }

      const cfg = getSecurityPolicyConfig();
      const ipInfo = resolveClientIpInfo(
        request,
        cfg.ipPolicy.trustProxy,
        cfg.ipPolicy.trustProxyHops,
      );
      const isNoSqlKey = extraPayload.code === 'NOSQL_OPERATOR_KEY';
      const sample =
        extractSuspiciousInputSample(request.body) ??
        extractSuspiciousInputSample(request.query);
      const isStrictTextViolation = isSafeTextRejectionMessage(message);

      if (
        status === HttpStatus.BAD_REQUEST &&
        (isNoSqlKey || sample !== null || isStrictTextViolation) &&
        this.securityEventsService
      ) {
        const reqWithSecUser = request as Request & {
          securityUserId?: string;
          admin?: { id?: string };
        };
        const customerId =
          reqWithSecUser.securityUserId ??
          this.securityBanService?.extractCustomerIdFromRequest(request) ??
          null;
        const isAdmin = Boolean(reqWithSecUser.admin?.id);

        const classified = classifyRejectionSeverity({
          isNoSqlKey,
          isNonStringPayload: Boolean(sample?.isNonString),
          rawInput:
            typeof sample?.value === 'string'
              ? sample.value
              : sample?.value
                ? JSON.stringify(sample.value)
                : '',
        });

        const outcome = await this.securityEventsService.report({
          type: 'input_rejection',
          severity: classified.severity,
          userId: customerId ?? reqWithSecUser.admin?.id ?? null,
          isAdmin,
          ip: ipInfo.ip,
          misconfiguredProxy: ipInfo.misconfiguredProxy,
          route: request.originalUrl || request.url,
          method: request.method,
          field:
            typeof extraPayload.field === 'string'
              ? extraPayload.field
              : sample?.field || '',
          reasonCode: classified.reasonCode,
          rawValue: sample?.value,
        });

        if (outcome.revokedSessions) {
          this.securityBanService?.clearCustomerAuthCookie(response);
          response.status(HttpStatus.FORBIDDEN).json({
            statusCode: HttpStatus.FORBIDDEN,
            code: 'SECURITY_ACCOUNT_LOCKED',
            lockedUntil: outcome.lockedUntil ?? null,
            message:
              outcome.message ||
              'تم إيقاف حسابك مؤقتا لأسباب أمنية، تواصل مع الدعم',
            timestamp: new Date().toISOString(),
            path: request.url,
          });
          return;
        }

        if (outcome.action === 'ip_blocked') {
          response.status(HttpStatus.TOO_MANY_REQUESTS).json({
            statusCode: HttpStatus.TOO_MANY_REQUESTS,
            code: 'IP_BLOCKED',
            blockedUntil: outcome.lockedUntil ?? null,
            message: outcome.message,
            timestamp: new Date().toISOString(),
            path: request.url,
          });
          return;
        }

        if (outcome.action === 'warning' && outcome.message) {
          extraPayload = {
            ...extraPayload,
            securityWarning: outcome.message,
          };
        }
      }
    } else if (exception instanceof Error) {
      this.logger.error(
        `Unhandled error on ${request.method} ${request.url}: ${exception.message}`,
      );
    }

    response.status(status).json({
      statusCode: status,
      ...extraPayload,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
