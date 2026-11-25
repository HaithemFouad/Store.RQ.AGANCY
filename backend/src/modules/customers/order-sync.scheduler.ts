import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron } from '@nestjs/schedule';
import { Model, Types } from 'mongoose';
import { trustFilter } from '../../common/utils/trusted-filter.util';
import { ProviderAdapterRegistry } from '../providers/adapters/provider-adapter.registry';
import { CredentialsService } from '../providers/credentials.service';
import {
  ServiceProvider,
  type ServiceProviderDocument,
} from '../providers/schemas/service-provider.schema';
import { OrderFulfillmentService } from './order-fulfillment.service';
import {
  CustomerOrder,
  type CustomerOrderDocument,
} from './schemas/customer-order.schema';

const CLAIM_LOCK_MS = 45_000;

@Injectable()
export class OrderSyncScheduler {
  private readonly logger = new Logger(OrderSyncScheduler.name);
  private isRunning = false;
  private isRecovering = false;
  private readonly providerWindowCounts = new Map<
    string,
    { windowStartMs: number; count: number }
  >();

  constructor(
    @InjectModel(CustomerOrder.name)
    private readonly orderModel: Model<CustomerOrderDocument>,
    @InjectModel(ServiceProvider.name)
    private readonly providerModel: Model<ServiceProviderDocument>,
    private readonly fulfillmentService: OrderFulfillmentService,
    private readonly adapterRegistry: ProviderAdapterRegistry,
    private readonly credentialsService: CredentialsService,
  ) {}

  private getBatchSize(): number {
    const raw = Number(process.env.ORDER_SYNC_BATCH_SIZE || 20);
    return Number.isFinite(raw) && raw > 0 ? Math.min(raw, 100) : 20;
  }

  private canCallProviderWithinRateLimit(provider: ServiceProviderDocument): boolean {
    const limit = provider.rateLimitPerMinute || 60;
    const key = provider._id.toString();
    const nowMs = Date.now();
    const entry = this.providerWindowCounts.get(key);
    if (!entry || nowMs - entry.windowStartMs >= 60_000) {
      this.providerWindowCounts.set(key, { windowStartMs: nowMs, count: 1 });
      return true;
    }
    if (entry.count >= limit) {
      return false;
    }
    entry.count += 1;
    return true;
  }

  /**
   * Atomically claim due active orders (including legacy processing automatic orders
   * without nextSyncAt) so concurrent instances never process the same order.
   */
  async claimDueOrders(limit = 60, now = new Date()): Promise<CustomerOrderDocument[]> {
    const lockUntil = new Date(now.getTime() + CLAIM_LOCK_MS);
    const claimed: CustomerOrderDocument[] = [];

    for (let i = 0; i < limit; i++) {
      const doc = await this.orderModel
        .findOneAndUpdate(
          trustFilter({
            fulfillmentMethod: 'automatic',
            providerId: { $ne: null },
            status: { $in: ['processing', 'provider_unknown'] },
            $and: [
              {
                $or: [
                  { providerOrderId: { $type: 'string', $gt: '' } },
                  { providerOrderUuid: { $type: 'string', $gt: '' } },
                ],
              },
              { $or: [{ nextSyncAt: null }, { nextSyncAt: { $lte: now } }] },
              { $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }] },
            ],
          }),
          { $set: { lockedUntil: lockUntil } },
          { sort: { nextSyncAt: 1, createdAt: 1 }, new: true },
        )
        .exec();

      if (!doc) break;
      claimed.push(doc);
    }

    return claimed;
  }

  @Cron('*/10 * * * * *')
  async syncDueOrders(): Promise<void> {
    if (this.isRunning) return;
    this.isRunning = true;

    try {
      const now = new Date();
      const claimed = await this.claimDueOrders(60, now);
      if (claimed.length === 0) return;

      // Group by providerId so each provider is synced independently
      const byProvider = new Map<string, CustomerOrderDocument[]>();
      for (const order of claimed) {
        if (!order.providerId) continue;
        const key = order.providerId.toString();
        const list = byProvider.get(key) ?? [];
        list.push(order);
        byProvider.set(key, list);
      }

      for (const [providerKey, orders] of byProvider.entries()) {
        await this.processProviderGroup(providerKey, orders, now);
      }
    } catch (err) {
      this.logger.warn(
        `Order sync cycle error: ${err instanceof Error ? err.message : 'unknown'}`,
      );
    } finally {
      this.isRunning = false;
    }
  }

  private async processProviderGroup(
    providerKey: string,
    orders: CustomerOrderDocument[],
    now: Date,
  ): Promise<void> {
    if (!Types.ObjectId.isValid(providerKey)) {
      await this.releaseLocks(orders);
      return;
    }
    const provider = await this.providerModel.findById(providerKey).exec();

    if (!provider) {
      await this.releaseLocks(orders);
      return;
    }

    // Independent per-provider backoff: do not stall other providers
    if (provider.backoffUntil && provider.backoffUntil.getTime() > now.getTime()) {
      await this.orderModel
        .updateMany(
          trustFilter({ _id: { $in: orders.map((o) => o._id) } }),
          { $set: { lockedUntil: null, nextSyncAt: provider.backoffUntil } },
        )
        .exec();
      return;
    }

    if (!this.canCallProviderWithinRateLimit(provider)) {
      await this.releaseLocks(orders);
      return;
    }

    // Resolve unknown-state orders individually via uuid=1
    const unknownOrders = orders.filter((o) => o.status === 'provider_unknown');
    for (const uo of unknownOrders) {
      await this.fulfillmentService.resolveUnknownOrder(uo);
    }

    // Batch-check processing orders
    const processingOrders = orders.filter((o) => o.status === 'processing');
    if (processingOrders.length === 0) return;

    const batchSize = this.getBatchSize();
    const credentials =
      await this.credentialsService.getDecryptedCredentialsInternal(
        provider._id,
      );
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

    for (let i = 0; i < processingOrders.length; i += batchSize) {
      const batch = processingOrders.slice(i, i + batchSize);
      const withProviderIds = batch.filter((o) => Boolean(o.providerOrderId));
      const withUuidsOnly = batch.filter(
        (o) => !o.providerOrderId && Boolean(o.providerOrderUuid),
      );

      try {
        if (withProviderIds.length > 0) {
          const items = await adapter.checkOrderStatus(ctx, {
            orderIds: withProviderIds.map((o) => o.providerOrderId as string),
          });
          const itemMap = new Map(
            items
              .filter((it) => it.providerOrderId)
              .map((it) => [it.providerOrderId as string, it]),
          );
          for (const ord of withProviderIds) {
            const matched = itemMap.get(ord.providerOrderId as string);
            if (matched) {
              await this.fulfillmentService.applyProviderStatus(
                ord,
                matched,
                'sync',
              );
            } else {
              await this.fulfillmentService.applyProviderStatus(
                ord,
                { providerOrderId: ord.providerOrderId ?? undefined, status: 'pending', raw: {} },
                'sync',
              );
            }
          }
        }

        if (withUuidsOnly.length > 0) {
          const items = await adapter.checkOrderStatus(ctx, {
            orderUuids: withUuidsOnly.map((o) => o.providerOrderUuid as string),
          });
          const uuidMap = new Map(
            items
              .filter((it) => it.orderUuid)
              .map((it) => [it.orderUuid as string, it]),
          );
          for (const ord of withUuidsOnly) {
            const matched = uuidMap.get(ord.providerOrderUuid as string);
            if (matched) {
              await this.fulfillmentService.applyProviderStatus(
                ord,
                matched,
                'sync',
              );
            } else {
              await this.fulfillmentService.applyProviderStatus(
                ord,
                { orderUuid: ord.providerOrderUuid, status: 'pending', raw: {} },
                'sync',
              );
            }
          }
        }
      } catch (err) {
        for (const ord of batch) {
          await this.fulfillmentService.handleProviderError(ord, provider, err);
        }
      }
    }
  }

  private async releaseLocks(orders: CustomerOrderDocument[]): Promise<void> {
    if (orders.length === 0) return;
    await this.orderModel
      .updateMany(
        trustFilter({ _id: { $in: orders.map((o) => o._id) } }),
        { $set: { lockedUntil: null } },
      )
      .exec();
  }

  private getRecoveryAfterSeconds(): number {
    const raw = Number(process.env.ORDER_RECOVERY_AFTER_SECONDS || 120);
    return Number.isFinite(raw) && raw >= 0 ? raw : 120;
  }

  async claimStuckPendingOrders(
    limit = 30,
    now = new Date(),
  ): Promise<CustomerOrderDocument[]> {
    const cutoff = new Date(
      now.getTime() - this.getRecoveryAfterSeconds() * 1000,
    );
    const lockUntil = new Date(now.getTime() + CLAIM_LOCK_MS);
    const claimed: CustomerOrderDocument[] = [];

    for (let i = 0; i < limit; i++) {
      const doc = await this.orderModel
        .findOneAndUpdate(
          trustFilter({
            fulfillmentMethod: 'automatic',
            status: 'pending_review',
            providerId: { $ne: null },
            providerOrderUuid: { $type: 'string', $gt: '' },
            providerOrderId: null,
            lastProviderError: null,
            createdAt: { $lte: cutoff },
            $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }],
          }),
          { $set: { lockedUntil: lockUntil } },
          { sort: { createdAt: 1 }, new: true },
        )
        .exec();
      if (!doc) break;
      claimed.push(doc);
    }

    return claimed;
  }

  @Cron('0 * * * * *')
  async recoverStuckPendingOrders(): Promise<void> {
    if (this.isRecovering) return;
    this.isRecovering = true;

    try {
      const claimed = await this.claimStuckPendingOrders(30, new Date());
      for (const order of claimed) {
        await this.fulfillmentService.recoverPendingOrder(order);
      }
    } catch (err) {
      this.logger.warn(
        `Order recovery cycle error: ${err instanceof Error ? err.message : 'unknown'}`,
      );
    } finally {
      this.isRecovering = false;
    }
  }
}
