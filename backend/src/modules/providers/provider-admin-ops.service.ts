import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Cron } from '@nestjs/schedule';
import { createHmac, randomBytes } from 'crypto';
import { Model, Types } from 'mongoose';
import { trustFilter } from '../../common/utils/trusted-filter.util';
import type { AuthenticatedAdminContext } from '../../common/decorators/current-admin.decorator';
import type { RequestMeta } from '../../common/utils/request-meta.util';
import {
  decryptApiToken,
  encryptApiToken,
} from '../../common/utils/token-crypto.util';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  CustomerNotification,
  type CustomerNotificationDocument,
} from '../customers/schemas/customer-notification.schema';
import { ProviderAdapterError } from './adapters/provider-adapter.interface';
import { ProviderAdapterRegistry } from './adapters/provider-adapter.registry';
import { CredentialsService } from './credentials.service';
import {
  ServiceProvider,
  type ServiceProviderDocument,
} from './schemas/service-provider.schema';
import {
  WebhookEvent,
  type WebhookEventDocument,
} from './schemas/webhook-event.schema';

@Injectable()
export class ProviderAdminOpsService {
  private readonly logger = new Logger(ProviderAdminOpsService.name);

  constructor(
    @InjectModel(ServiceProvider.name)
    private readonly providerModel: Model<ServiceProviderDocument>,
    @InjectModel(WebhookEvent.name)
    private readonly webhookEventModel: Model<WebhookEventDocument>,
    @Optional()
    @InjectModel(CustomerNotification.name)
    private readonly notificationModel:
      | Model<CustomerNotificationDocument>
      | undefined,
    private readonly adapterRegistry: ProviderAdapterRegistry,
    private readonly credentialsService: CredentialsService,
    private readonly configService: ConfigService,
    @Optional() private readonly auditLogsService?: AuditLogsService,
  ) {}

  private getEncKey(): string {
    const key = (
      this.configService.get<string>('security.providerTokenEncryptionKey') ||
      this.configService.get<string>('PROVIDER_TOKEN_ENCRYPTION_KEY') ||
      ''
    ).trim();
    if (!key) {
      throw new InternalServerErrorException(
        'PROVIDER_TOKEN_ENCRYPTION_KEY is not configured.',
      );
    }
    return key;
  }

  private async ensureSlugAndSecret(
    provider: ServiceProviderDocument,
  ): Promise<{ slug: string; plainSecret: string }> {
    let slug = provider.slug;
    const patch: Record<string, unknown> = {};

    if (!slug) {
      slug = provider.code
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '');
      patch.slug = slug;
    }

    if (!provider.webhookSecret) {
      throw new InternalServerErrorException(
        'سر الويب هوك غير مهيأ. يرجى توليد سر جديد عبر إعادة توليد سر الويب هوك.',
      );
    }

    let plainSecret = '';
    if (provider.webhookSecret.split('.').length === 3) {
      const decrypted = decryptApiToken(
        provider.webhookSecret,
        this.getEncKey(),
      );
      if (!decrypted) {
        throw new InternalServerErrorException(
          'تعذر فك تشفير سر الويب هوك باستخدام مفتاح التشفير الحالي.',
        );
      }
      plainSecret = decrypted;
    } else {
      plainSecret = provider.webhookSecret;
    }

    if (Object.keys(patch).length > 0) {
      await this.providerModel
        .updateOne({ _id: provider._id }, { $set: patch })
        .exec();
    }

    return { slug, plainSecret };
  }

  async getWebhookConfig(
    providerId: string,
    reveal: boolean,
    publicOrigin: string,
  ) {
    if (!Types.ObjectId.isValid(providerId)) {
      throw new NotFoundException('المزود غير موجود.');
    }
    const provider = await this.providerModel
      .findById(providerId)
      .select('+webhookSecret')
      .exec();
    if (!provider) {
      throw new NotFoundException('المزود غير موجود.');
    }

    const { slug, plainSecret } = await this.ensureSlugAndSecret(provider);
    const origin = publicOrigin.replace(/\/+$/, '');
    const maskedSecret = `${plainSecret.slice(0, 6)}••••••••${plainSecret.slice(-4)}`;

    return {
      providerId: provider._id.toString(),
      slug,
      webhookEnabled: Boolean(provider.webhookEnabled),
      maskedSecret,
      webhookUrl: reveal
        ? `${origin}/api/v1/webhooks/providers/${slug}/${plainSecret}`
        : `${origin}/api/v1/webhooks/providers/${slug}/${maskedSecret}`,
      secretRevealed: reveal,
    };
  }

  async regenerateWebhookSecret(
    providerId: string,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    if (!Types.ObjectId.isValid(providerId)) {
      throw new NotFoundException('المزود غير موجود.');
    }
    const provider = await this.providerModel.findById(providerId).exec();
    if (!provider) {
      throw new NotFoundException('المزود غير موجود.');
    }

    const plainSecret = randomBytes(32).toString('hex');
    const encrypted = encryptApiToken(plainSecret, this.getEncKey());

    await this.providerModel
      .updateOne(
        { _id: provider._id },
        { $set: { webhookSecret: encrypted } },
      )
      .exec();

    if (this.auditLogsService) {
      await this.auditLogsService.record({
        actorId: admin.id,
        actorEmail: admin.email,
        module: 'المزودين',
        action: 'إعادة توليد سر الويب هوك',
        entityId: provider._id.toString(),
        summary: `تمت إعادة توليد webhookSecret للمزود ${provider.code}.`,
        result: 'success',
        ...meta,
      });
    }

    return {
      ok: true,
      maskedSecret: `${plainSecret.slice(0, 6)}••••••••${plainSecret.slice(-4)}`,
    };
  }

  async sendTestWebhook(providerId: string, publicOrigin: string) {
    const cfg = await this.getWebhookConfig(providerId, true, publicOrigin);
    if (!cfg.webhookEnabled) {
      throw new BadRequestException('يرجى تفعيل الويب هوك لهذا المزود أولاً.');
    }

    const bodyStr = JSON.stringify({
      test: true,
      order_id: 'ID_TEST_PING',
      status: 'wait',
      sentAt: new Date().toISOString(),
    });
    const plainSecret = cfg.webhookUrl.split('/').pop() || '';
    const signature = createHmac('sha256', plainSecret)
      .update(bodyStr)
      .digest('hex');

    const res = await fetch(cfg.webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-webhook-signature': signature,
      },
      body: bodyStr,
    });

    const detail = !res.ok ? await res.text().catch(() => '') : undefined;
    return { ok: res.ok, status: res.status, detail };
  }

  async listWebhookEvents(providerId: string, limit = 50) {
    if (!Types.ObjectId.isValid(providerId)) {
      throw new NotFoundException('المزود غير موجود.');
    }
    const events = await this.webhookEventModel
      .find({ providerId: new Types.ObjectId(providerId) })
      .sort({ createdAt: -1 })
      .limit(Math.min(limit, 100))
      .lean()
      .exec();

    return {
      events: events.map((e) => ({
        id: e._id.toString(),
        method: e.method,
        path: e.path,
        query: e.query,
        headers: e.headers,
        rawBody: e.rawBody,
        contentType: e.contentType,
        sourceIp: e.sourceIp,
        detectedKeys: e.detectedKeys,
        detectedOrderIds: e.detectedOrderIds,
        detectedOrderUuids: e.detectedOrderUuids,
        processingResult: e.processingResult,
        createdAt: e.createdAt,
      })),
    };
  }

  async runCompatibilityTest(providerId: string) {
    if (!Types.ObjectId.isValid(providerId)) {
      throw new NotFoundException('المزود غير موجود.');
    }
    const provider = await this.providerModel.findById(providerId).exec();
    if (!provider) {
      throw new NotFoundException('المزود غير موجود.');
    }

    const credentials =
      await this.credentialsService.getDecryptedCredentialsInternal(provider._id);
    const adapter = this.adapterRegistry.resolveOrderAdapter(
      provider.adapterKey || provider.adapterType,
    );
    const ctx = {
      providerId: provider._id.toString(),
      code: provider.code,
      baseUrl: provider.baseUrl,
      timeoutMs: provider.timeoutMs || 15000,
      authType: provider.authType || 'api-token',
      authParamName: provider.authParamName || 'api-token',
      defaultSourceCurrency: provider.defaultSourceCurrency,
      defaultPricingMode: provider.defaultPricingMode,
      endpoints: {
        profile: provider.profileEndpoint || '/client/api/profile',
        products: provider.productsEndpoint || '/client/api/products',
        order:
          provider.orderEndpoint || '/client/api/newOrder/{productId}/params',
        status: provider.statusEndpoint || '/client/api/check',
      },
      credentials: credentials ?? {},
    };

    const checks: Array<{
      key: 'profile' | 'products' | 'check';
      label: string;
      ok: boolean;
      message: string;
      details?: Record<string, unknown>;
    }> = [];

    // (a) profile check
    try {
      const profile = await adapter.fetchProfile(ctx);
      checks.push({
        key: 'profile',
        label: 'فحص الملف الشخصي والرصيد (/client/api/profile)',
        ok: true,
        message: `نجح الاتصال — الرصيد: ${profile.balance} ${profile.currency || ''}`.trim(),
        details: { balance: profile.balance, email: profile.email ?? null },
      });
    } catch (err) {
      const code = err instanceof ProviderAdapterError ? err.providerCode : undefined;
      let msg = err instanceof Error ? err.message : 'فشل الاتصال';
      if (code === 121 || code === 122 || code === 120) {
        msg = `مشكلة في التوكن (${code}): تأكد من صحة API Token.`;
      } else if (code === 123) {
        msg = 'رمز 123: عنوان IP الخادم غير مضاف في القائمة البيضاء لدى المزود.';
      }
      checks.push({
        key: 'profile',
        label: 'فحص الملف الشخصي والرصيد (/client/api/profile)',
        ok: false,
        message: msg,
      });
    }

    // (b) products shape check
    try {
      const products = await adapter.fetchCatalog(ctx);
      const sample = products[0];
      const validShape =
        products.length > 0 &&
        Boolean(sample?.externalId) &&
        Boolean(sample?.name);
      checks.push({
        key: 'products',
        label: 'فحص بنية المنتجات (/client/api/products)',
        ok: validShape,
        message: validShape
          ? `تم جلب ${products.length} منتجاً ببنية متوافقة (id, name, price, params, qty_values).`
          : 'استجابة المنتجات لا تطابق البنية المتوقعة أو الكتالوج فارغ — قد يحتاج المزود محولاً مخصصاً.',
        details: { count: products.length },
      });
    } catch (err) {
      checks.push({
        key: 'products',
        label: 'فحص بنية المنتجات (/client/api/products)',
        ok: false,
        message:
          err instanceof Error
            ? `${err.message} (قد يحتاج المزود محولاً مخصصاً)`
            : 'فشل جلب المنتجات.',
      });
    }

    // (c) check dummy order id
    try {
      const checkRes = await adapter.checkOrderStatus(ctx, {
        orderIds: ['ID_TEST_0'],
      });
      checks.push({
        key: 'check',
        label: 'فحص استعلام الطلبات (/client/api/check)',
        ok: Array.isArray(checkRes),
        message: 'استجابة فحص الطلبات متوافقة وتحتوي على بنية الحالة.',
      });
    } catch (err) {
      checks.push({
        key: 'check',
        label: 'فحص استعلام الطلبات (/client/api/check)',
        ok: false,
        message:
          err instanceof Error
            ? `${err.message} (قد يحتاج المزود محولاً مخصصاً)`
            : 'فشل فحص استعلام الطلبات.',
      });
    }

    const allOk = checks.every((c) => c.ok);
    return {
      ok: allOk,
      suggestion: allOk
        ? 'المزود متوافق بالكامل مع المحول الموحد.'
        : 'فشل أحد الفحوصات — راجع الرسائل أعلاه أو استخدم محولاً مخصصاً.',
      checks,
    };
  }

  @Cron('0 */5 * * * *')
  async checkLowBalances(): Promise<void> {
    const providers = await this.providerModel
      .find({ integrationType: 'api', status: 'active' })
      .exec();

    for (const p of providers) {
      if (!p.lowBalanceThreshold || p.lowBalanceThreshold <= 0) continue;
      try {
        const credentials =
          await this.credentialsService.getDecryptedCredentialsInternal(p._id);
        const adapter = this.adapterRegistry.resolveOrderAdapter(
          p.adapterKey || p.adapterType,
        );
        const bal = await adapter.fetchBalance({
          providerId: p._id.toString(),
          code: p.code,
          baseUrl: p.baseUrl,
          timeoutMs: p.timeoutMs || 15000,
          authType: p.authType || 'api-token',
          authParamName: p.authParamName || 'api-token',
          endpoints: {
            profile: p.profileEndpoint || '/client/api/profile',
          },
          credentials: credentials ?? {},
        });
        await this.providerModel
          .updateOne(
            { _id: p._id },
            { $set: { lastBalance: bal.balance, lastConnectionCheck: new Date() } },
          )
          .exec();

        const num = Number.parseFloat(bal.balance);
        if (Number.isFinite(num) && num < p.lowBalanceThreshold && this.notificationModel) {
          const dedupeKey = `low_balance:${p._id.toString()}`;
          const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
          const recent = await this.notificationModel
            .findOne(
              trustFilter({
                audience: 'admin',
                dedupeKey,
                createdAt: { $gte: oneHourAgo },
              }),
            )
            .lean()
            .exec();
          if (!recent) {
            await this.notificationModel.create({
              audience: 'admin',
              title: `انخفاض رصيد المزود: ${p.name}`,
              message: `رصيد المزود ${p.name} (${num}) أقل من حد التنبيه (${p.lowBalanceThreshold}).`,
              type: 'low_balance',
              dedupeKey,
            });
          }
        }
      } catch (err) {
        this.logger.warn(
          `Low-balance check failed for ${p.code}: ${err instanceof Error ? err.message : 'unknown'}`,
        );
      }
    }
  }
}
