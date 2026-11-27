import {
  All,
  BadRequestException,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Logger,
  NotFoundException,
  Optional,
  Param,
  Req,
  forwardRef,
  type RawBodyRequest,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { timingSafeEqual } from 'crypto';
import type { Request } from 'express';
import { Model } from 'mongoose';
import {
  getSecurityPolicyConfig,
  resolveClientIpInfo,
} from '../../common/security/security-policy.config';
import { decryptApiToken } from '../../common/utils/token-crypto.util';
import { trustFilter } from '../../common/utils/trusted-filter.util';
import { OrderFulfillmentService } from '../customers/order-fulfillment.service';
import {
  CustomerOrder,
  type CustomerOrderDocument,
} from '../customers/schemas/customer-order.schema';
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

export function safeTimingEqualSecret(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

@ApiTags('Provider Webhooks')
@Controller('webhooks/providers')
export class ProviderWebhooksController {
  private readonly logger = new Logger(ProviderWebhooksController.name);
  private readonly suspiciousRateMap = new Map<string, number>();

  constructor(
    @InjectModel(ServiceProvider.name)
    private readonly providerModel: Model<ServiceProviderDocument>,
    @InjectModel(WebhookEvent.name)
    private readonly webhookEventModel: Model<WebhookEventDocument>,
    @Optional()
    @InjectModel(CustomerOrder.name)
    private readonly orderModel: Model<CustomerOrderDocument> | undefined,
    private readonly adapterRegistry: ProviderAdapterRegistry,
    private readonly credentialsService: CredentialsService,
    private readonly configService: ConfigService,
    @Optional()
    @Inject(forwardRef(() => OrderFulfillmentService))
    private readonly fulfillmentService?: OrderFulfillmentService,
  ) {}

  private decryptSecret(stored: string | undefined): string {
    if (!stored) return '';
    if (stored.split('.').length === 3) {
      const key =
        this.configService.get<string>('security.providerTokenEncryptionKey') ||
        this.configService.get<string>('PROVIDER_TOKEN_ENCRYPTION_KEY') ||
        '';
      if (!key.trim()) {
        this.logger.error(
          'PROVIDER_TOKEN_ENCRYPTION_KEY is missing; cannot decrypt webhook secret.',
        );
        return '';
      }
      return decryptApiToken(stored, key) || '';
    }
    return stored;
  }

  private logSuspiciousAttempt(ip: string, slug: string): void {
    const now = Date.now();
    const prev = this.suspiciousRateMap.get(ip) ?? 0;
    if (now - prev > 60_000) {
      this.suspiciousRateMap.set(ip, now);
      this.logger.warn(
        `Rejected webhook probe from ${ip} for slug=${slug.slice(0, 40)}`,
      );
    }
  }

  private sanitizeHeaders(
    headers: Record<string, string | string[] | undefined>,
  ): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(headers)) {
      const lk = k.toLowerCase();
      if (lk === 'cookie' || lk === 'authorization' || lk === 'proxy-authorization') {
        continue;
      }
      out[k] = v;
    }
    return out;
  }

  @All(':providerSlug/:secret')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @ApiExcludeEndpoint()
  async receiveWebhook(
    @Param('providerSlug') providerSlug: string,
    @Param('secret') secret: string,
    @Req() req: RawBodyRequest<Request>,
  ): Promise<{ ok: true }> {
    const cfg = getSecurityPolicyConfig();
    const ipInfo = resolveClientIpInfo(
      req,
      cfg.ipPolicy.trustProxy,
      cfg.ipPolicy.trustProxyHops,
    );

    const normalizedSlug = String(providerSlug || '').trim().toLowerCase();
    const provider = await this.providerModel
      .findOne({ slug: normalizedSlug })
      .select('+webhookSecret')
      .exec();

    const expectedSecret = this.decryptSecret(provider?.webhookSecret);
    if (
      !provider ||
      !provider.webhookEnabled ||
      !expectedSecret ||
      !safeTimingEqualSecret(String(secret || ''), expectedSecret)
    ) {
      this.logSuspiciousAttempt(ipInfo.ip, normalizedSlug);
      // Identical 404 for wrong slug, wrong secret, or disabled webhook
      throw new NotFoundException('Not found');
    }

    const rawBodyBuffer = Buffer.isBuffer(req.rawBody) ? req.rawBody : undefined;
    if (req.method !== 'GET' && req.method !== 'HEAD' && !rawBodyBuffer) {
      throw new BadRequestException(
        'Raw request body is required for webhook verification.',
      );
    }

    const rawBodyStr = rawBodyBuffer
      ? rawBodyBuffer.toString('utf8').slice(0, 32_768)
      : '';

    let detectedKeys: string[] = [];
    let detectedOrderIds: string[] = [];
    let detectedOrderUuids: string[] = [];
    let processingResult = 'ignored_no_match';

    try {
      const combinedPayload = {
        ...(req.query && typeof req.query === 'object' ? req.query : {}),
        ...(req.body && typeof req.body === 'object' && !Array.isArray(req.body)
          ? (req.body as Record<string, unknown>)
          : {}),
      };

      detectedKeys = Object.keys(combinedPayload).slice(0, 50);
      const adapter = this.adapterRegistry.resolveOrderAdapter(
        provider.adapterKey || provider.adapterType,
      );

      const parsed = adapter.parseWebhook
        ? adapter.parseWebhook(combinedPayload, rawBodyStr)
        : { providerOrderIds: [], orderUuids: [], raw: combinedPayload };
      detectedOrderIds = parsed.providerOrderIds;
      detectedOrderUuids = parsed.orderUuids;

      if (
        adapter.verifyWebhook &&
        !adapter.verifyWebhook(
          req.headers,
          rawBodyBuffer ?? Buffer.alloc(0),
          expectedSecret,
          provider.signatureConfig,
        )
      ) {
        processingResult = 'signature_invalid';
      } else if (
        this.orderModel &&
        this.fulfillmentService &&
        (parsed.providerOrderIds.length > 0 || parsed.orderUuids.length > 0)
      ) {
        const orConditions: Array<Record<string, unknown>> = [];
        if (parsed.providerOrderIds.length > 0) {
          orConditions.push({
            providerOrderId: { $in: parsed.providerOrderIds },
          });
        }
        if (parsed.orderUuids.length > 0) {
          orConditions.push({
            providerOrderUuid: { $in: parsed.orderUuids },
          });
        }

        const matchedOrders = await this.orderModel
          .find(
            trustFilter({
              providerId: provider._id,
              status: { $in: ['processing', 'provider_unknown'] },
              $or: orConditions,
            }),
          )
          .limit(20)
          .exec();

        if (matchedOrders.length > 0) {
          const credentials =
            await this.credentialsService.getDecryptedCredentialsInternal(
              provider._id,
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
                provider.orderEndpoint ||
                '/client/api/newOrder/{productId}/params',
              status: provider.statusEndpoint || '/client/api/check',
            },
            credentials: credentials ?? {},
          };

          const orderIdsToCheck = matchedOrders
            .map((o) => o.providerOrderId)
            .filter((x): x is string => Boolean(x));
          const uuidsToCheck = matchedOrders
            .filter((o) => !o.providerOrderId && o.providerOrderUuid)
            .map((o) => o.providerOrderUuid as string);

          const checkResults = [
            ...(orderIdsToCheck.length > 0
              ? await adapter.checkOrderStatus(ctx, { orderIds: orderIdsToCheck })
              : []),
            ...(uuidsToCheck.length > 0
              ? await adapter.checkOrderStatus(ctx, { orderUuids: uuidsToCheck })
              : []),
          ];

          for (const ord of matchedOrders) {
            const match = checkResults.find(
              (r) =>
                (ord.providerOrderId && r.providerOrderId === ord.providerOrderId) ||
                (ord.providerOrderUuid && r.orderUuid === ord.providerOrderUuid),
            );
            if (match) {
              await this.fulfillmentService.applyProviderStatus(
                ord,
                match,
                'webhook',
              );
            }
          }
          processingResult = 'synced_orders';
        }
      }
    } catch (err) {
      processingResult = 'error';
      this.logger.error(
        `Webhook processing error for ${normalizedSlug}: ${err instanceof Error ? err.stack || err.message : String(err)}`,
      );
    }

    try {
      await this.webhookEventModel.create({
        providerId: provider._id,
        method: req.method,
        path: `/api/v1/webhooks/providers/${normalizedSlug}/[REDACTED]`,
        query:
          req.query && typeof req.query === 'object'
            ? (req.query as Record<string, unknown>)
            : {},
        headers: this.sanitizeHeaders(req.headers),
        rawBody: rawBodyStr,
        contentType: String(req.headers['content-type'] || ''),
        sourceIp: ipInfo.ip,
        detectedKeys,
        detectedOrderIds,
        detectedOrderUuids,
        processingResult,
      });
    } catch (err) {
      this.logger.error(
        `Failed to persist webhook_event for ${normalizedSlug}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    return { ok: true };
  }
}
