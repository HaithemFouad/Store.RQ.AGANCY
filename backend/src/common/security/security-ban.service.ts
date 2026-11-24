import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import type { Request, Response } from 'express';
import { Model, trusted, Types } from 'mongoose';
import {
  Customer,
  type CustomerDocument,
} from '../../modules/customers/schemas/customer.schema';

const TEN_MINUTES_MS = 10 * 60 * 1000;
const CUSTOMER_ACCESS_COOKIE = 'rq_customer_access';

export function formatRemainingMmSs(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

@Injectable()
export class SecurityBanService {
  private readonly logger = new Logger(SecurityBanService.name);

  constructor(
    @InjectModel(Customer.name)
    private readonly customerModel: Model<CustomerDocument>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  clearCustomerAuthCookie(res: Response): void {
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
    res.clearCookie('rq_customer_refresh', {
      httpOnly: true,
      secure,
      sameSite,
      path: '/api/v1/auth',
      ...(domain ? { domain } : {}),
    });
  }

  extractCustomerIdFromRequest(req: Request): Types.ObjectId | null {
    const token = req.cookies?.[CUSTOMER_ACCESS_COOKIE] as string | undefined;
    if (!token) return null;
    try {
      const payload = this.jwtService.verify<{ sub?: string; type?: string }>(
        token,
        {
          secret: this.configService.get<string>('jwt.accessSecret'),
        },
      );
      if (
        payload.type === 'customer' &&
        payload.sub &&
        Types.ObjectId.isValid(payload.sub)
      ) {
        return new Types.ObjectId(payload.sub);
      }
    } catch {
      return null;
    }
    return null;
  }

  async applyTenMinuteBanFromRequest(
    req: Request,
    res: Response,
    reason: string,
  ): Promise<{ banned: boolean; banUntil?: string; remainingSeconds?: number }> {
    const customerId = this.extractCustomerIdFromRequest(req);
    if (!customerId) {
      return { banned: false };
    }

    const now = new Date();
    const banUntil = new Date(now.getTime() + TEN_MINUTES_MS);
    const endpoint = req.originalUrl || req.url;

    await this.customerModel
      .updateOne(
        { _id: customerId },
        {
          $set: {
            securityBanUntil: banUntil,
            securityBanReason: reason,
            securityBanEndpoint: endpoint,
            securityBanAt: now,
          },
          $inc: { securityBanCount: 1 },
        },
      )
      .exec();

    this.clearCustomerAuthCookie(res);
    this.logger.warn(
      `Applied 10-minute security ban to customer ${customerId.toString()} on ${endpoint}: ${reason}`,
    );

    return {
      banned: true,
      banUntil: banUntil.toISOString(),
      remainingSeconds: 600,
    };
  }

  assertCustomerNotSecurityBanned(customer: {
    status?: string;
    lockedUntil?: Date | null;
    securityBanPermanent?: boolean;
    securityBanUntil?: Date | null;
    securityBanReason?: string | null;
  }): void {
    if (customer.securityBanPermanent || customer.status === 'banned') {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'SECURITY_BAN_PERMANENT',
        message:
          'تم إيقاف حسابك نهائياً لأسباب أمنية، تواصل مع الدعم',
      });
    }

    if (customer.status === 'suspended') {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'SECURITY_SUSPENDED',
        message: 'تم إيقاف حسابك مؤقتا لأسباب أمنية، تواصل مع الدعم',
      });
    }

    const activeLock =
      customer.lockedUntil && new Date(customer.lockedUntil).getTime() > Date.now()
        ? new Date(customer.lockedUntil)
        : customer.securityBanUntil &&
            new Date(customer.securityBanUntil).getTime() > Date.now()
          ? new Date(customer.securityBanUntil)
          : null;

    if (activeLock) {
      const remainingSeconds = Math.max(
        1,
        Math.ceil((activeLock.getTime() - Date.now()) / 1000),
      );
      const formatted = formatRemainingMmSs(remainingSeconds);
      throw new ForbiddenException({
        statusCode: 403,
        code: 'SECURITY_BAN_TEMP',
        remainingSeconds,
        banUntil: activeLock.toISOString(),
        message: `تم إيقاف حسابك مؤقتا لأسباب أمنية، تواصل مع الدعم (المتبقي: ${formatted})`,
      });
    }
  }

  async listBannedCustomers() {
    const docs = await this.customerModel
      .find(
        trusted({
          $or: [
            { securityBanPermanent: true },
            { securityBanCount: trusted({ $gt: 0 }) },
            { securityBanUntil: trusted({ $ne: null }) },
          ],
        }),
      )
      .sort({ securityBanAt: -1, updatedAt: -1 })
      .lean()
      .exec();

    const nowMs = Date.now();
    return docs.map((c) => {
      const banUntilMs = c.securityBanUntil
        ? new Date(c.securityBanUntil).getTime()
        : 0;
      const remainingSeconds =
        !c.securityBanPermanent && banUntilMs > nowMs
          ? Math.ceil((banUntilMs - nowMs) / 1000)
          : 0;
      return {
        id: c._id.toString(),
        customerCode: c.customerCode,
        displayName: c.displayName,
        email: c.email,
        phone: c.phone,
        status: c.status,
        securityBanPermanent: Boolean(c.securityBanPermanent),
        securityBanUntil: c.securityBanUntil
          ? new Date(c.securityBanUntil).toISOString()
          : null,
        remainingSeconds,
        securityBanReason:
          c.securityBanReason || 'محاولة إدخال رموز غير مسموح بها',
        securityBanEndpoint: c.securityBanEndpoint || '',
        securityBanAt: c.securityBanAt
          ? new Date(c.securityBanAt).toISOString()
          : null,
        securityBanCount: c.securityBanCount ?? 0,
      };
    });
  }

  async permanentBan(customerId: string) {
    if (!Types.ObjectId.isValid(customerId)) {
      throw new ForbiddenException('معرف العميل غير صالح.');
    }
    const updated = await this.customerModel
      .findByIdAndUpdate(
        customerId,
        {
          $set: {
            securityBanPermanent: true,
            securityBanUntil: null,
            status: 'banned',
          },
        },
        { new: true },
      )
      .exec();
    return updated;
  }

  async unban(customerId: string) {
    if (!Types.ObjectId.isValid(customerId)) {
      throw new ForbiddenException('معرف العميل غير صالح.');
    }
    const existing = await this.customerModel.findById(customerId).exec();
    if (!existing) return null;

    const updated = await this.customerModel
      .findByIdAndUpdate(
        customerId,
        {
          $set: {
            securityBanPermanent: false,
            securityBanUntil: null,
            securityBanReason: null,
            ...(existing.status === 'banned' ? { status: 'active' } : {}),
          },
        },
        { new: true },
      )
      .exec();
    return updated;
  }
}
