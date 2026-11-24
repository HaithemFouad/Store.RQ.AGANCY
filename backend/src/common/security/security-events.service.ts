import { Injectable, Logger, Optional } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { Model, trusted, Types } from 'mongoose';
import { AuditLogsService } from '../../modules/audit-logs/audit-logs.service';
import {
  Customer,
  type CustomerDocument,
} from '../../modules/customers/schemas/customer.schema';
import {
  getSecurityPolicyConfig,
  isPrivateOrAllowlistedIp,
  truncateAndEscapeForLog,
  type SecuritySeverity,
} from './security-policy.config';
import {
  CustomerRefreshToken,
  type CustomerRefreshTokenDocument,
} from './schemas/customer-refresh-token.schema';
import {
  SecurityIpBlock,
  type SecurityIpBlockDocument,
} from './schemas/ip-block.schema';
import {
  SecurityEvent,
  type SecurityEventDocument,
  type SecurityEventType,
} from './schemas/security-event.schema';

export interface ReportSecurityEventInput {
  type: SecurityEventType;
  severity: SecuritySeverity;
  userId?: string | Types.ObjectId | null;
  ip: string;
  misconfiguredProxy?: boolean;
  route: string;
  method?: string;
  field?: string;
  reasonCode: string;
  rawValue?: unknown;
  isAdmin?: boolean;
}

export interface ReportSecurityEventOutcome {
  action:
    | 'none'
    | 'warning'
    | 'locked_15m'
    | 'locked_24h'
    | 'suspended'
    | 'ip_blocked';
  message?: string;
  lockedUntil?: string | null;
  revokedSessions: boolean;
}

@Injectable()
export class SecurityEventsService {
  private readonly logger = new Logger(SecurityEventsService.name);

  constructor(
    @InjectModel(SecurityEvent.name)
    private readonly eventModel: Model<SecurityEventDocument>,
    @InjectModel(SecurityIpBlock.name)
    private readonly ipBlockModel: Model<SecurityIpBlockDocument>,
    @InjectModel(CustomerRefreshToken.name)
    private readonly refreshTokenModel: Model<CustomerRefreshTokenDocument>,
    @InjectModel(Customer.name)
    private readonly customerModel: Model<CustomerDocument>,
    @Optional() private readonly auditLogsService?: AuditLogsService,
    @Optional() private readonly eventEmitter?: EventEmitter2,
  ) {}

  async revokeAllCustomerSessions(
    customerId: string | Types.ObjectId,
  ): Promise<void> {
    const oid =
      typeof customerId === 'string'
        ? new Types.ObjectId(customerId)
        : customerId;
    const now = new Date();
    await Promise.all([
      this.customerModel
        .updateOne({ _id: oid }, { $inc: { tokenVersion: 1 } })
        .exec(),
      this.refreshTokenModel
        .updateMany(
          { customerId: oid, revokedAt: null },
          { $set: { revokedAt: now } },
        )
        .exec(),
    ]);
    this.eventEmitter?.emit('customer.sessions.revoked', {
      customerId: oid.toString(),
    });
  }

  async isIpBlocked(
    ip: string,
    misconfiguredProxy = false,
  ): Promise<{ blocked: boolean; blockedUntil?: Date }> {
    const cfg = getSecurityPolicyConfig();
    if (
      misconfiguredProxy ||
      isPrivateOrAllowlistedIp(ip, cfg.ipPolicy.allowList)
    ) {
      return { blocked: false };
    }
    const rec = await this.ipBlockModel.findOne({ ip }).lean().exec();
    if (rec?.blockedUntil && new Date(rec.blockedUntil).getTime() > Date.now()) {
      return { blocked: true, blockedUntil: new Date(rec.blockedUntil) };
    }
    return { blocked: false };
  }

  async report(
    input: ReportSecurityEventInput,
  ): Promise<ReportSecurityEventOutcome> {
    const cfg = getSecurityPolicyConfig();
    const now = new Date();
    const userOid =
      input.userId && Types.ObjectId.isValid(String(input.userId))
        ? new Types.ObjectId(String(input.userId))
        : null;

    const truncatedValue = truncateAndEscapeForLog(input.rawValue, 100);

    await this.eventModel.create({
      type: input.type,
      severity: input.severity,
      userId: userOid,
      ip: input.ip || 'unknown',
      route: input.route,
      method: input.method || 'GET',
      field: input.field || '',
      reasonCode: input.reasonCode,
      truncatedValue,
      createdAt: now,
    });

    // Never auto-ban admins or internal system
    if (input.isAdmin) {
      this.logger.warn(
        `[AdminSecurityAlert] Admin ${userOid?.toString() ?? 'unknown'} triggered ${input.reasonCode} on ${input.route}`,
      );
      return { action: 'none', revokedSessions: false };
    }

    // Authenticated customer strike policy (atomic updates to handle concurrency safely)
    if (userOid) {
      const decayCutoff = new Date(now.getTime() - cfg.strikeWindowMs);
      // Reset expired strike window atomically if stale
      await this.customerModel
        .updateOne(
          trusted({
            _id: userOid,
            $or: [
              { securityStrikesUpdatedAt: null },
              { securityStrikesUpdatedAt: trusted({ $lt: decayCutoff }) },
            ],
          }),
          {
            $set: {
              securityStrikes: 0,
              securityLowStrikes: 0,
              highSeverityTimestamps: [],
              securityStrikesUpdatedAt: now,
            },
          },
        )
        .exec();

      if (input.severity === 'low') {
        const weight = cfg.weights.low;
        // Cap total low-severity contribution in window to lowCapInWindow (default 1)
        const updatedLow = await this.customerModel
          .findOneAndUpdate(
            trusted({
              _id: userOid,
              securityLowStrikes: trusted({ $lt: cfg.lowCapInWindow }),
            }),
            {
              $inc: {
                securityStrikes: weight,
                securityLowStrikes: weight,
              },
              $set: { securityStrikesUpdatedAt: now },
            },
            { new: true },
          )
          .exec();

        // Low events NEVER trigger lock/suspension by themselves
        if (updatedLow && updatedLow.securityStrikes > cfg.lowCapInWindow) {
          // Keep timestamps fresh
          await this.customerModel
            .updateOne(
              { _id: userOid },
              { $set: { securityStrikesUpdatedAt: now } },
            )
            .exec();
        }
        return { action: 'none', revokedSessions: false };
      }

      const weight = cfg.weights[input.severity] ?? 1;
      const burstCutoff = new Date(now.getTime() - cfg.highBurstWindowMs);

      const updateOps: Record<string, unknown> = {
        $inc: { securityStrikes: weight },
        $set: { securityStrikesUpdatedAt: now },
      };
      if (input.severity === 'high') {
        updateOps.$push = { highSeverityTimestamps: now };
      }

      const updated = await this.customerModel
        .findOneAndUpdate({ _id: userOid }, updateOps, { new: true })
        .exec();

      if (!updated) {
        return { action: 'none', revokedSessions: false };
      }

      const newStrikes = Math.round((updated.securityStrikes ?? 0) * 100) / 100;
      const recentHigh = (updated.highSeverityTimestamps ?? []).filter(
        (ts) => new Date(ts).getTime() >= burstCutoff.getTime(),
      );

      if (
        newStrikes >= cfg.thresholds.suspend ||
        recentHigh.length >= cfg.highBurstCount
      ) {
        await this.customerModel
          .updateOne(
            { _id: userOid },
            {
              $set: {
                status: 'suspended',
                lockedUntil: null,
                highSeverityTimestamps: recentHigh,
                securityBanReason: `تعليق تلقائي: ${input.reasonCode}`,
                securityBanEndpoint: input.route,
                securityBanAt: now,
              },
              $inc: { tokenVersion: 1, securityBanCount: 1 },
            },
          )
          .exec();
        await this.refreshTokenModel
          .updateMany(
            { customerId: userOid, revokedAt: null },
            { $set: { revokedAt: now } },
          )
          .exec();

        this.logger.warn(
          `[SecuritySuspension] Suspended customer ${userOid.toString()} (strikes=${newStrikes}, highBurst=${recentHigh.length})`,
        );

        return {
          action: 'suspended',
          message: 'تم إيقاف حسابك مؤقتا لأسباب أمنية، تواصل مع الدعم',
          revokedSessions: true,
        };
      }

      if (newStrikes >= cfg.thresholds.tempLock24h) {
        const lockedUntil = new Date(
          now.getTime() + cfg.durationsMs.tempLock24h,
        );
        await this.customerModel
          .updateOne(
            { _id: userOid },
            {
              $set: {
                lockedUntil,
                highSeverityTimestamps: recentHigh,
                securityBanUntil: lockedUntil,
                securityBanReason: `قفل مؤقت 24 ساعة: ${input.reasonCode}`,
                securityBanEndpoint: input.route,
                securityBanAt: now,
              },
              $inc: { tokenVersion: 1, securityBanCount: 1 },
            },
          )
          .exec();
        await this.refreshTokenModel
          .updateMany(
            { customerId: userOid, revokedAt: null },
            { $set: { revokedAt: now } },
          )
          .exec();

        return {
          action: 'locked_24h',
          lockedUntil: lockedUntil.toISOString(),
          message: 'تم إيقاف حسابك مؤقتا لأسباب أمنية، تواصل مع الدعم',
          revokedSessions: true,
        };
      }

      if (newStrikes >= cfg.thresholds.tempLock15m) {
        const lockedUntil = new Date(
          now.getTime() + cfg.durationsMs.tempLock15m,
        );
        await this.customerModel
          .updateOne(
            { _id: userOid },
            {
              $set: {
                lockedUntil,
                highSeverityTimestamps: recentHigh,
                securityBanUntil: lockedUntil,
                securityBanReason: `قفل مؤقت 15 دقيقة: ${input.reasonCode}`,
                securityBanEndpoint: input.route,
                securityBanAt: now,
              },
              $inc: { tokenVersion: 1, securityBanCount: 1 },
            },
          )
          .exec();
        await this.refreshTokenModel
          .updateMany(
            { customerId: userOid, revokedAt: null },
            { $set: { revokedAt: now } },
          )
          .exec();

        return {
          action: 'locked_15m',
          lockedUntil: lockedUntil.toISOString(),
          message: 'تم إيقاف حسابك مؤقتا لأسباب أمنية، تواصل مع الدعم',
          revokedSessions: true,
        };
      }

      return {
        action: 'warning',
        message:
          'تحذير أمني: تم رصد إدخال غير مسموح به، تكرار ذلك سيؤدي لإيقاف الحساب مؤقتاً.',
        revokedSessions: false,
      };
    }

    // Unauthenticated traffic: IP-based temporary block (never permanent, skips local/allowlist/misconfigured proxy)
    if (
      input.severity === 'low' ||
      input.misconfiguredProxy ||
      isPrivateOrAllowlistedIp(input.ip, cfg.ipPolicy.allowList)
    ) {
      if (input.misconfiguredProxy) {
        this.logger.warn(
          `[ProxyMisconfig] Proxy headers detected with TRUST_PROXY=false and non-Cloudflare immediate IP ${input.ip}; skipping IP block.`,
        );
      }
      return { action: 'none', revokedSessions: false };
    }

    const windowCutoff = new Date(now.getTime() - cfg.ipPolicy.windowMs);
    await this.ipBlockModel
      .updateOne(
        trusted({
          ip: input.ip,
          windowStartedAt: trusted({ $lt: windowCutoff }),
        }),
        { $set: { strikes: 0, windowStartedAt: now } },
      )
      .exec();

    const ipDoc = await this.ipBlockModel
      .findOneAndUpdate(
        { ip: input.ip },
        {
          $inc: { strikes: 1 },
          $set: { lastEventAt: now, lastReasonCode: input.reasonCode },
          $setOnInsert: { windowStartedAt: now, blockLevel: 0 },
        },
        { upsert: true, new: true },
      )
      .exec();

    if (ipDoc && ipDoc.strikes >= cfg.ipPolicy.threshold) {
      const level = Math.min(
        ipDoc.blockLevel ?? 0,
        cfg.ipPolicy.blockDurationsMs.length - 1,
      );
      const durationMs = cfg.ipPolicy.blockDurationsMs[level];
      const blockedUntil = new Date(now.getTime() + durationMs);

      await this.ipBlockModel
        .updateOne(
          { ip: input.ip },
          {
            $set: { strikes: 0, blockedUntil, windowStartedAt: now },
            $inc: { blockLevel: 1 },
          },
        )
        .exec();

      this.logger.warn(
        `[IpBlock] Temporarily blocked IP ${input.ip} until ${blockedUntil.toISOString()} (${input.reasonCode})`,
      );

      return {
        action: 'ip_blocked',
        lockedUntil: blockedUntil.toISOString(),
        message: 'تم تقييد الطلبات مؤقتاً من هذا العنوان لأسباب أمنية.',
        revokedSessions: false,
      };
    }

    return { action: 'none', revokedSessions: false };
  }

  // ---------------- ADMIN QUERIES & ACTIONS ----------------

  async listEvents(filters: {
    severity?: string;
    userId?: string;
    ip?: string;
    from?: string;
    to?: string;
    limit?: number;
  }) {
    const query: Record<string, unknown> = {};
    if (
      filters.severity &&
      ['low', 'medium', 'high'].includes(filters.severity)
    ) {
      query.severity = filters.severity;
    }
    if (filters.userId && Types.ObjectId.isValid(filters.userId)) {
      query.userId = new Types.ObjectId(filters.userId);
    }
    if (filters.ip?.trim()) {
      query.ip = filters.ip.trim();
    }
    if (filters.from || filters.to) {
      const range: Record<string, Date> = {};
      if (filters.from) {
        const d = new Date(filters.from);
        if (!Number.isNaN(d.getTime())) range.$gte = d;
      }
      if (filters.to) {
        const d = new Date(filters.to);
        if (!Number.isNaN(d.getTime())) range.$lte = d;
      }
      if (Object.keys(range).length > 0) {
        query.createdAt = trusted(range);
      }
    }

    const limit = Math.min(200, Math.max(1, filters.limit ?? 100));
    const events = await this.eventModel
      .find(trusted(query))
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .exec();

    return events.map((e) => ({
      id: e._id.toString(),
      type: e.type,
      severity: e.severity,
      userId: e.userId ? e.userId.toString() : null,
      ip: e.ip,
      route: e.route,
      method: e.method,
      field: e.field,
      reasonCode: e.reasonCode,
      truncatedValue: e.truncatedValue,
      createdAt: e.createdAt.toISOString(),
    }));
  }

  async listIpBlocks() {
    const now = new Date();
    const docs = await this.ipBlockModel
      .find(trusted({ blockedUntil: trusted({ $gt: now }) }))
      .sort({ blockedUntil: -1 })
      .lean()
      .exec();

    return docs.map((d) => ({
      id: d._id.toString(),
      ip: d.ip,
      strikes: d.strikes,
      blockLevel: d.blockLevel,
      blockedUntil: d.blockedUntil
        ? new Date(d.blockedUntil).toISOString()
        : null,
      lastReasonCode: d.lastReasonCode,
      lastEventAt: new Date(d.lastEventAt).toISOString(),
    }));
  }

  async unblockIp(ip: string, admin: { id: string; email: string }) {
    await this.ipBlockModel
      .updateOne(
        { ip: ip.trim() },
        { $set: { blockedUntil: null, strikes: 0 } },
      )
      .exec();
    await this.auditLogsService?.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'الأحداث الأمنية',
      action: 'فك حظر IP',
      entityId: ip.trim(),
      summary: `فك حظر عنوان IP (${ip.trim()})`,
      result: 'success',
      ipAddress: 'admin',
      userAgent: 'admin-panel',
    });
  }

  async unlockCustomer(
    customerId: string,
    reason: string,
    admin: { id: string; email: string },
  ) {
    const existing = await this.customerModel.findById(customerId).exec();
    if (!existing) return null;
    const before = {
      status: existing.status,
      lockedUntil: existing.lockedUntil,
      securityStrikes: existing.securityStrikes,
    };

    const updated = await this.customerModel
      .findByIdAndUpdate(
        customerId,
        {
          $set: {
            status: 'active',
            lockedUntil: null,
            securityStrikes: 0,
            securityLowStrikes: 0,
            highSeverityTimestamps: [],
            securityBanUntil: null,
            securityBanPermanent: false,
            securityBanReason: null,
          },
        },
        { new: true },
      )
      .exec();

    await this.auditLogsService?.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'الأحداث الأمنية',
      action: 'فك قفل/تعليق عميل',
      entityId: customerId,
      summary: `فك القفل عن (${existing.customerCode}): ${reason || 'مراجعة إدارية'}. قبل: ${JSON.stringify(before)}`,
      result: 'success',
      ipAddress: 'admin',
      userAgent: 'admin-panel',
    });

    return updated;
  }

  async suspendCustomer(
    customerId: string,
    reason: string,
    admin: { id: string; email: string },
  ) {
    const existing = await this.customerModel.findById(customerId).exec();
    if (!existing) return null;

    const updated = await this.customerModel
      .findByIdAndUpdate(
        customerId,
        {
          $set: {
            status: 'suspended',
            securityBanReason: reason || 'تعليق إداري أمني',
          },
          $inc: { tokenVersion: 1 },
        },
        { new: true },
      )
      .exec();
    await this.revokeAllCustomerSessions(customerId);

    await this.auditLogsService?.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'الأحداث الأمنية',
      action: 'تعليق حساب عميل',
      entityId: customerId,
      summary: `تعليق (${existing.customerCode}): ${reason}`,
      result: 'success',
      ipAddress: 'admin',
      userAgent: 'admin-panel',
    });

    return updated;
  }

  async terminateSessionsAdmin(
    customerId: string,
    admin: { id: string; email: string },
  ) {
    const existing = await this.customerModel.findById(customerId).exec();
    if (!existing) return null;
    await this.revokeAllCustomerSessions(customerId);

    await this.auditLogsService?.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'الأحداث الأمنية',
      action: 'إنهاء جميع جلسات العميل',
      entityId: customerId,
      summary: `إنهاء جميع جلسات (${existing.customerCode})`,
      result: 'success',
      ipAddress: 'admin',
      userAgent: 'admin-panel',
    });

    return { ok: true };
  }
}
