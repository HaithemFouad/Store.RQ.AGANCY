import {
  BadRequestException,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { randomUUID } from 'crypto';
import { type ClientSession, Connection, Model, Types } from 'mongoose';
import { trustFilter } from '../../common/utils/trusted-filter.util';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  ProviderAdapterError,
  type IProviderAdapter,
  type ProviderAdapterContext,
  type ProviderOrderStatusItem,
} from '../providers/adapters/provider-adapter.interface';
import { ProviderAdapterRegistry } from '../providers/adapters/provider-adapter.registry';
import { CredentialsService } from '../providers/credentials.service';
import {
  ProductProviderMapping,
  type ProductProviderMappingDocument,
} from '../providers/schemas/product-provider-mapping.schema';
import {
  ServiceProvider,
  type ServiceProviderDocument,
} from '../providers/schemas/service-provider.schema';
import {
  StoreProduct,
  type StoreProductDocument,
} from '../providers/schemas/store-product.schema';
import {
  canTransitionOrderStatus,
  computeNextSyncAt,
  isFinalOrderStatus,
} from './order-state-machine';
import {
  CustomerNotification,
  type CustomerNotificationDocument,
} from './schemas/customer-notification.schema';
import {
  CustomerOrder,
  type CustomerOrderDocument,
  type CustomerOrderStatus,
} from './schemas/customer-order.schema';
import {
  CustomerWallet,
  type CustomerWalletDocument,
} from './schemas/customer-wallet.schema';
import { Customer, type CustomerDocument } from './schemas/customer.schema';
import {
  WalletTransaction,
  type WalletTransactionDocument,
} from './schemas/wallet-transaction.schema';

const DEFINITIVE_FAILOVER_CODES = new Set([100, 105, 106, 109, 110, 112, 113]);
const UNKNOWN_STATE_CODES = new Set([114, 500]);
const RETRY_BACKOFF_CODES = new Set([111, 130]);
const ADMIN_ALERT_CODES = new Set([100, 120, 121, 122, 123]);

const BALANCE_CACHE_TTL_MS = 30_000;

export function maskProviderResponse(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;
  const redactKeys = new Set([
    'api-token',
    'apitoken',
    'token',
    'secret',
    'webhooksecret',
    'password',
    'replay_api',
    'playerid',
  ]);
  const clean = (val: unknown, depth = 0): unknown => {
    if (depth > 4 || val === null || val === undefined) return val;
    if (Array.isArray(val)) return val.slice(0, 20).map((v) => clean(v, depth + 1));
    if (typeof val === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        if (redactKeys.has(k.toLowerCase())) {
          out[k] = '[REDACTED]';
        } else {
          out[k] = clean(v, depth + 1);
        }
      }
      return out;
    }
    return val;
  };
  return clean(raw) as Record<string, unknown>;
}

@Injectable()
export class OrderFulfillmentService {
  private readonly logger = new Logger(OrderFulfillmentService.name);
  private readonly balanceCache = new Map<
    string,
    { balance: number; fetchedAt: number }
  >();

  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(CustomerOrder.name)
    private readonly orderModel: Model<CustomerOrderDocument>,
    @InjectModel(Customer.name)
    private readonly customerModel: Model<CustomerDocument>,
    @InjectModel(CustomerWallet.name)
    private readonly walletModel: Model<CustomerWalletDocument>,
    @InjectModel(WalletTransaction.name)
    private readonly txModel: Model<WalletTransactionDocument>,
    @InjectModel(ServiceProvider.name)
    private readonly providerModel: Model<ServiceProviderDocument>,
    @InjectModel(StoreProduct.name)
    private readonly storeProductModel: Model<StoreProductDocument>,
    @InjectModel(ProductProviderMapping.name)
    private readonly mappingModel: Model<ProductProviderMappingDocument>,
    private readonly adapterRegistry: ProviderAdapterRegistry,
    private readonly credentialsService: CredentialsService,
    @Optional() private readonly auditLogsService?: AuditLogsService,
    @Optional() private readonly eventEmitter?: EventEmitter2,
    @Optional()
    @InjectModel(CustomerNotification.name)
    private readonly notificationModel?: Model<CustomerNotificationDocument>,
  ) {}

  private emitOrderStatusChanged(
    previousStatus: CustomerOrderStatus,
    updated: CustomerOrderDocument | null,
    source: 'create' | 'sync' | 'webhook' | 'manual',
  ): void {
    if (!updated || previousStatus === updated.status) return;
    this.eventEmitter?.emit('order.status.changed', {
      orderId: updated._id.toString(),
      orderNumber: updated.orderNumber,
      customerId: updated.customerId.toString(),
      previousStatus,
      newStatus: updated.status,
      replayApi: updated.status === 'completed' ? (updated.replayApi ?? null) : null,
      source,
    });
  }

  private async recordDeduplicatedAdminAlert(
    provider: ServiceProviderDocument,
    code: number | string,
    summary: string,
  ): Promise<void> {
    if (!this.notificationModel) return;
    const dedupeKey = `provider_alert:${provider._id.toString()}:${code}`;
    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
    const recent = await this.notificationModel
      .findOne(
        trustFilter({
          audience: 'admin',
          dedupeKey,
          createdAt: { $gte: fiveMinAgo },
        }),
      )
      .lean()
      .exec();
    if (recent) return;

    await this.notificationModel.create({
      audience: 'admin',
      title: `تنبيه مزود: ${provider.name} (${code})`,
      message: summary,
      type: 'provider_alert',
      dedupeKey,
    });
  }

  private isFailoverEnabled(): boolean {
    return process.env.ENABLE_PROVIDER_FAILOVER === 'true';
  }

  private getMaxSyncAgeMs(): number {
    const hours = Number(process.env.ORDER_SYNC_MAX_AGE_HOURS || 24);
    return (Number.isFinite(hours) && hours > 0 ? hours : 24) * 60 * 60 * 1000;
  }

  async runWithOptionalTransaction<T>(
    work: (session: ClientSession | null) => Promise<T>,
  ): Promise<T> {
    const session = await this.connection.startSession();
    try {
      let result!: T;
      await session.withTransaction(async () => {
        result = await work(session);
      });
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (
        msg.includes('Transaction numbers are only allowed') ||
        msg.includes('replica set')
      ) {
        return work(null);
      }
      throw err;
    } finally {
      await session.endSession();
    }
  }

  private async buildProviderContext(
    provider: ServiceProviderDocument,
  ): Promise<{ ctx: ProviderAdapterContext; adapter: IProviderAdapter }> {
    const credentials =
      await this.credentialsService.getDecryptedCredentialsInternal(
        provider._id,
      );
    const adapterKey = provider.adapterKey || provider.adapterType;
    const adapter = this.adapterRegistry.resolveOrderAdapter(adapterKey);
    return {
      adapter,
      ctx: {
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
      },
    };
  }

  async checkProviderSufficientBalance(
    provider: ServiceProviderDocument,
    requiredCost = 0,
  ): Promise<boolean> {
    const key = provider._id.toString();
    const cached = this.balanceCache.get(key);
    let balanceNum: number | null = null;

    if (cached && Date.now() - cached.fetchedAt < BALANCE_CACHE_TTL_MS) {
      balanceNum = cached.balance;
    } else {
      try {
        const { ctx, adapter } = await this.buildProviderContext(provider);
        const bal = await adapter.fetchBalance(ctx);
        const parsed = Number.parseFloat(bal.balance);
        if (Number.isFinite(parsed)) {
          balanceNum = parsed;
          this.balanceCache.set(key, {
            balance: parsed,
            fetchedAt: Date.now(),
          });
        }
      } catch {
        // If balance probe fails transiently, don't falsely block checkout unless cached 0
        return true;
      }
    }

    if (balanceNum === null) return true;
    const sufficient = balanceNum >= Math.max(0, requiredCost);
    if (!sufficient) {
      this.logger.warn(
        `Provider ${provider.code} insufficient balance: balance=${balanceNum}, required=${requiredCost}`,
      );
    }
    return sufficient;
  }

  private async creditRefundIdempotently(
    order: CustomerOrderDocument,
    reason: string,
    session: ClientSession | null,
  ): Promise<boolean> {
    if (order.finalPrice <= 0) return false;
    const idempotencyKey = `refund_${order._id.toString()}`;

    const existing = await this.txModel
      .findOne({ idempotencyKey })
      .session(session)
      .lean()
      .exec();
    if (existing) {
      return false;
    }

    let wallet = await this.walletModel
      .findOne({ customerId: order.customerId })
      .session(session)
      .exec();
    if (!wallet) {
      const [created] = await this.walletModel.create(
        [{ customerId: order.customerId, balance: 0 }],
        session ? { session } : undefined,
      );
      wallet = created;
    }

    const before = wallet.balance;
    const after = Number((before + order.finalPrice).toFixed(4));

    // Create unique idempotency transaction FIRST; duplicate key prevents double-credit
    try {
      await this.txModel.create(
        [
          {
            customerId: order.customerId,
            walletId: wallet._id,
            direction: 'credit',
            type: 'refund',
            amount: order.finalPrice,
            balanceBefore: before,
            balanceAfter: after,
            referenceId: order.orderNumber,
            idempotencyKey,
            description: reason,
            performedBy: 'system',
          },
        ],
        session ? { session } : undefined,
      );
    } catch (err: unknown) {
      const code = (err as { code?: number })?.code;
      if (code === 11000) {
        return false;
      }
      throw err;
    }

    await this.walletModel
      .updateOne(
        { _id: wallet._id },
        {
          $inc: { balance: order.finalPrice, totalRefunded: order.finalPrice },
        },
        session ? { session } : undefined,
      )
      .exec();

    return true;
  }

  /**
   * SINGLE source of truth for transitioning an order from provider status.
   */
  async applyProviderStatus(
    orderOrId: CustomerOrderDocument | string,
    item: ProviderOrderStatusItem,
    source: 'create' | 'sync' | 'webhook' | 'manual' = 'sync',
  ): Promise<CustomerOrderDocument | null> {
    const order =
      typeof orderOrId === 'string'
        ? await this.orderModel.findById(orderOrId).exec()
        : orderOrId;
    if (!order || isFinalOrderStatus(order.status)) {
      return order;
    }

    const now = new Date();
    const masked = maskProviderResponse(item.raw);

    if (item.status === 'pending') {
      const startedAt = order.syncStartedAt ?? order.createdAt ?? now;
      const nextSyncAt = computeNextSyncAt(
        startedAt,
        now,
        this.getMaxSyncAgeMs(),
      );
      const nextStatus: CustomerOrderStatus =
        nextSyncAt === null ? 'needs_admin_review' : 'processing';

      const targetStatus =
        order.status === nextStatus ||
        canTransitionOrderStatus(order.status, nextStatus)
          ? nextStatus
          : order.status;

      const updated = await this.orderModel
        .findOneAndUpdate(
          { _id: order._id, status: order.status },
          {
            $set: {
              status: targetStatus,
              providerOrderId: item.providerOrderId ?? order.providerOrderId,
              providerStatus: 'wait',
              lastSyncAt: now,
              nextSyncAt,
              lockedUntil: null,
              lastProviderResponse: masked,
            },
            $inc: { syncAttempts: 1 },
          },
          { new: true },
        )
        .exec();
      this.emitOrderStatusChanged(order.status, updated, source);
      return updated;
    }

    if (item.status === 'accepted') {
      if (!canTransitionOrderStatus(order.status, 'completed')) {
        return order;
      }
      const updateSet: Record<string, unknown> = {
        status: 'completed',
        providerOrderId: item.providerOrderId ?? order.providerOrderId,
        providerStatus: 'accept',
        lastSyncAt: now,
        nextSyncAt: null,
        lockedUntil: null,
        lastProviderResponse: masked,
      };
      if (item.deliveredCode) {
        updateSet.replayApi = item.deliveredCode;
      }
      const updated = await this.orderModel
        .findOneAndUpdate(
          { _id: order._id, status: order.status },
          { $set: updateSet, $inc: { syncAttempts: 1 } },
          { new: true },
        )
        .exec();
      this.emitOrderStatusChanged(order.status, updated, source);
      return updated;
    }

    // item.status === 'rejected' -> check optional failover ONLY on confirmed reject
    if (
      this.isFailoverEnabled() &&
      (await this.trySecondaryFailover(order, { reason: 'rejected' }))
    ) {
      return this.orderModel.findById(order._id).exec();
    }

    if (!canTransitionOrderStatus(order.status, 'failed')) {
      return order;
    }

    // Refund inside transaction (or in standalone: credit FIRST with idempotencyKey, THEN set failed)
    const updated = await this.runWithOptionalTransaction(async (session) => {
      await this.creditRefundIdempotently(
        order,
        `استرداد تلقائي للطلب ${order.orderNumber} (${source})`,
        session,
      );

      return this.orderModel
        .findOneAndUpdate(
          { _id: order._id, status: order.status },
          {
            $set: {
              status: 'failed',
              paymentStatus: 'refunded',
              providerOrderId: item.providerOrderId ?? order.providerOrderId,
              providerStatus: 'reject',
              lastSyncAt: now,
              nextSyncAt: null,
              lockedUntil: null,
              lastProviderResponse: masked,
              lastProviderError: item.message || 'رفض المزود تنفيذ الطلب.',
            },
            $inc: { syncAttempts: 1 },
          },
          { new: true, session: session ?? undefined },
        )
        .exec();
    });

    this.emitOrderStatusChanged(order.status, updated, source);
    return updated;
  }

  async resolveUnknownOrder(order: CustomerOrderDocument): Promise<void> {
    if (!order.providerId || !order.providerOrderUuid) return;
    const provider = await this.providerModel.findById(order.providerId).exec();
    if (!provider) return;

    const { ctx, adapter } = await this.buildProviderContext(provider);
    try {
      const results = await adapter.checkOrderStatus(ctx, {
        orderUuids: [order.providerOrderUuid],
      });
      if (results.length > 0) {
        await this.applyProviderStatus(order, results[0], 'sync');
        return;
      }

      // Provider confirmed no order exists for this UUID -> retry creation with SAME UUID
      if (!order.providerProductId) return;
      const created = await adapter.createOrder(ctx, {
        externalProductId: order.providerProductId,
        qty: order.quantity ?? 1,
        orderUuid: order.providerOrderUuid,
        params: order.providerParams ?? undefined,
      });

      await this.applyProviderStatus(
        order,
        {
          providerOrderId: created.providerOrderId,
          orderUuid: created.orderUuid,
          status: created.status,
          message: created.message,
          raw: created.raw,
        },
        'create',
      );
    } catch (err) {
      await this.handleProviderError(order, provider, err);
    }
  }

  private async trySecondaryFailover(
    order: CustomerOrderDocument,
    failure: { code?: number; reason: string },
  ): Promise<boolean> {
    if (!this.isFailoverEnabled()) return false;
    if (
      failure.code !== undefined &&
      !DEFINITIVE_FAILOVER_CODES.has(failure.code)
    ) {
      return false;
    }

    const triedProviderIds = new Set(
      (order.attemptChain ?? []).map((a) => a.providerId),
    );
    if (order.providerId) {
      triedProviderIds.add(order.providerId.toString());
    }

    const fallbackMappings = await this.mappingModel
      .find({
        productId: order.productId,
        role: 'fallback',
        isAvailableForPurchase: true,
      })
      .sort({ priority: 1 })
      .exec();

    const nextMapping = fallbackMappings.find(
      (m) => !triedProviderIds.has(m.providerId.toString()),
    );
    if (!nextMapping) return false;

    const secondaryProvider = await this.providerModel
      .findById(nextMapping.providerId)
      .exec();
    if (!secondaryProvider || secondaryProvider.status !== 'active') {
      return false;
    }

    const newUuid = randomUUID();
    const { ctx, adapter } = await this.buildProviderContext(secondaryProvider);

    await this.orderModel
      .updateOne(
        { _id: order._id },
        {
          $set: {
            providerId: secondaryProvider._id,
            providerSlug: secondaryProvider.slug || secondaryProvider.code.toLowerCase(),
            providerProductId: nextMapping.externalProductId,
            providerOrderUuid: newUuid,
            providerOrderId: null,
            status: 'processing',
          },
          $push: {
            attemptChain: {
              attempt: (order.attemptChain?.length ?? 0) + 1,
              providerId: secondaryProvider._id.toString(),
              providerSlug:
                secondaryProvider.slug || secondaryProvider.code.toLowerCase(),
              externalProductId: nextMapping.externalProductId,
              orderUuid: newUuid,
              outcome: 'failover_dispatched',
              code: failure.code,
              at: new Date(),
            },
          },
        },
      )
      .exec();

    const refreshed = await this.orderModel.findById(order._id).exec();
    if (!refreshed) return true;

    try {
      const res = await adapter.createOrder(ctx, {
        externalProductId: nextMapping.externalProductId,
        qty: refreshed.quantity ?? 1,
        orderUuid: newUuid,
        params: refreshed.providerParams ?? undefined,
      });
      await this.applyProviderStatus(
        refreshed,
        {
          providerOrderId: res.providerOrderId,
          orderUuid: res.orderUuid,
          status: res.status,
          message: res.message,
          raw: res.raw,
        },
        'create',
      );
    } catch (err) {
      await this.handleProviderError(refreshed, secondaryProvider, err);
    }

    return true;
  }

  async handleProviderError(
    order: CustomerOrderDocument,
    provider: ServiceProviderDocument,
    err: unknown,
  ): Promise<CustomerOrderDocument | null> {
    const now = new Date();
    const adapterErr = err instanceof ProviderAdapterError ? err : null;
    const code = adapterErr?.providerCode;
    const isUnknown =
      Boolean(adapterErr?.isTimeout) ||
      adapterErr?.errorCategory === 'unknown' ||
      (code !== undefined && UNKNOWN_STATE_CODES.has(code));

    // 1. Timeout / network / 114 / 500 -> provider_unknown, NO refund
    if (isUnknown) {
      const updated = await this.orderModel
        .findOneAndUpdate(
          trustFilter({
            _id: order._id,
            status: { $in: ['pending_review', 'processing', 'provider_unknown'] },
          }),
          {
            $set: {
              status: 'provider_unknown',
              nextSyncAt: new Date(now.getTime() + 10_000),
              lockedUntil: null,
              lastSyncAt: now,
              lastProviderError: 'ambiguous_or_timeout',
            },
            $inc: { syncAttempts: 1 },
          },
          { new: true },
        )
        .exec();
      this.emitOrderStatusChanged(order.status, updated, 'create');
      return updated;
    }

    // 2. 111 / 130 -> bounded retry with per-provider backoff
    if (
      adapterErr?.errorCategory === 'retry' ||
      (code !== undefined && RETRY_BACKOFF_CODES.has(code))
    ) {
      const backoffSec = adapterErr?.retryAfterSeconds ?? 60;
      const backoffUntil = new Date(now.getTime() + backoffSec * 1000);
      const updatedProv = await this.providerModel
        .findOneAndUpdate(
          { _id: provider._id },
          { $set: { backoffUntil }, $inc: { consecutiveFailures: 1 } },
          { new: true },
        )
        .exec();
      if (code === 130 && (updatedProv?.consecutiveFailures ?? 0) >= 3) {
        await this.recordDeduplicatedAdminAlert(
          provider,
          130,
          `المزود ${provider.code} في وضع الصيانة المتكرر (130).`,
        );
      }

      return this.orderModel
        .findOneAndUpdate(
          trustFilter({
            _id: order._id,
            status: { $in: ['pending_review', 'processing'] },
          }),
          {
            $set: {
              status: 'processing',
              nextSyncAt: backoffUntil,
              lockedUntil: null,
              lastSyncAt: now,
            },
            $inc: { syncAttempts: 1 },
          },
          { new: true },
        )
        .exec();
    }

    // 3. 100 / 120 / 121 / 122 / 123 -> admin alert, order stays pending_review (pending-manual)
    if (
      adapterErr?.errorCategory === 'admin_alert' ||
      (code !== undefined && ADMIN_ALERT_CODES.has(code))
    ) {
      if (this.isFailoverEnabled() && code === 100) {
        const switched = await this.trySecondaryFailover(order, {
          code,
          reason: 'insufficient_provider_balance',
        });
        if (switched) return this.orderModel.findById(order._id).exec();
      }

      const alertSummary = `المزود ${provider.code} أرجع رمز خطأ ${code ?? 'unknown'} للطلب ${order.orderNumber}.`;
      await this.recordDeduplicatedAdminAlert(
        provider,
        code ?? 'alert',
        alertSummary,
      );

      if (this.auditLogsService) {
        await this.auditLogsService.record({
          actorId: 'system',
          actorEmail: 'system@roknrawqan.local',
          module: 'المزودين',
          action: 'تنبيه مزود حرج أثناء الطلب',
          entityId: provider._id.toString(),
          summary: alertSummary,
          result: 'failed',
        });
      }

      const updated = await this.orderModel
        .findOneAndUpdate(
          trustFilter({
            _id: order._id,
            status: { $in: ['pending_review', 'processing'] },
          }),
          {
            $set: {
              status: 'pending_review',
              nextSyncAt: null,
              lockedUntil: null,
              lastSyncAt: now,
              lastProviderError: `provider_alert_${code ?? 'unknown'}`,
            },
          },
          { new: true },
        )
        .exec();
      this.emitOrderStatusChanged(order.status, updated, 'create');
      return updated;
    }

    // 4. Definitive failure (105, 106, 107, 108, 109, 110, 112, 113)
    if (
      this.isFailoverEnabled() &&
      code !== undefined &&
      DEFINITIVE_FAILOVER_CODES.has(code)
    ) {
      const switched = await this.trySecondaryFailover(order, {
        code,
        reason: adapterErr?.message || 'definitive_failure',
      });
      if (switched) return this.orderModel.findById(order._id).exec();
    }

    const failedOrder = await this.runWithOptionalTransaction(async (session) => {
      await this.creditRefundIdempotently(
        order,
        `استرداد تلقائي للطلب ${order.orderNumber} بعد رفض المزود`,
        session,
      );
      return this.orderModel
        .findOneAndUpdate(
          trustFilter({
            _id: order._id,
            status: { $in: ['pending_review', 'processing', 'provider_unknown'] },
          }),
          {
            $set: {
              status: 'failed',
              paymentStatus: 'refunded',
              nextSyncAt: null,
              lockedUntil: null,
              lastSyncAt: now,
              lastProviderError: `provider_rejected_${code ?? 'final'}`,
            },
          },
          { new: true, session: session ?? undefined },
        )
        .exec();
    });
    this.emitOrderStatusChanged(order.status, failedOrder, 'create');
    return failedOrder;
  }

  /**
   * Customer-facing safe order creation with pre-generated UUIDv4 and balance guard.
   */
  async createProviderOrder(input: {
    customerId: string;
    storeProductId: string;
    quantity?: number;
    params?: Record<string, string | number | boolean>;
    serverId?: string;
    packageId?: string;
  }): Promise<{ order: CustomerOrderDocument; customerMessageAr: string }> {
    const qty = Math.max(1, Math.floor(input.quantity ?? 1));
    const product = await this.storeProductModel
      .findById(input.storeProductId)
      .exec();
    if (!product) {
      throw new BadRequestException('المنتج غير موجود.');
    }

    const serversList = Array.isArray(product.servers)
      ? (product.servers as Array<Record<string, unknown>>)
      : [];
    const selectedServer = input.serverId
      ? serversList.find((s) => String(s.id ?? '') === input.serverId)
      : undefined;
    const packagesSource = selectedServer
      ? Array.isArray(selectedServer.packages)
        ? (selectedServer.packages as Array<Record<string, unknown>>)
        : []
      : Array.isArray(product.packages)
        ? (product.packages as Array<Record<string, unknown>>)
        : [];
    const selectedPackage = input.packageId
      ? packagesSource.find((p) => String(p.id ?? '') === input.packageId)
      : undefined;

    const resolvedProviderId =
      (typeof selectedPackage?.providerId === 'string' &&
      selectedPackage.providerId.trim()
        ? selectedPackage.providerId.trim()
        : undefined) ||
      (typeof selectedServer?.providerId === 'string' &&
      selectedServer.providerId.trim()
        ? selectedServer.providerId.trim()
        : undefined) ||
      product.providerId?.toString();

    const resolvedExternalProductId =
      (typeof selectedPackage?.externalProductId === 'string' &&
      selectedPackage.externalProductId.trim()
        ? selectedPackage.externalProductId.trim()
        : undefined) ||
      (typeof selectedServer?.externalProductId === 'string' &&
      selectedServer.externalProductId.trim()
        ? selectedServer.externalProductId.trim()
        : undefined) ||
      product.externalProductId;

    const isManualOrder =
      product.fulfillment === 'manual' ||
      selectedServer?.deliveryType === 'manual' ||
      selectedPackage?.fulfillment === 'manual' ||
      !resolvedProviderId ||
      !resolvedExternalProductId;

    let provider: ServiceProviderDocument | null = null;
    if (!isManualOrder) {
      provider = await this.providerModel
        .findById(resolvedProviderId)
        .exec();
      if (!provider || provider.status !== 'active') {
        throw new BadRequestException(
          'الخدمة غير متاحة مؤقتاً، يرجى المحاولة لاحقاً.',
        );
      }
    }

    const effectiveCostPrice = Number(
      selectedPackage?.costPrice ?? product.costPrice ?? 0,
    );
    const effectiveSellPrice = Number(
      selectedPackage?.sellPrice ?? product.sellPrice ?? 0,
    );
    const resolvedPackageName = [
      typeof selectedServer?.name === 'string' ? selectedServer.name.trim() : '',
      typeof selectedPackage?.name === 'string' ? selectedPackage.name.trim() : '',
    ]
      .filter(Boolean)
      .join(' - ');

    const customer = await this.customerModel.findById(input.customerId).exec();
    if (!customer || customer.status !== 'active') {
      throw new BadRequestException('الحساب غير مؤهل لإتمام الطلب.');
    }

    const finalPrice = Number((effectiveSellPrice * qty).toFixed(4));
    if (finalPrice > 0) {
      const walletPrecheck = await this.walletModel
        .findOne({ customerId: customer._id })
        .select('balance')
        .lean()
        .exec();
      if (!walletPrecheck || walletPrecheck.balance <= 0 || walletPrecheck.balance < finalPrice) {
        throw new BadRequestException(
          'رصيدك الحالي غير كافي، الرجاء إعادة إضافة رصيد ثم المحاولة مرة أخرى.',
        );
      }
    }

    if (provider) {
      let requiredProviderCost = effectiveCostPrice * qty;
      if (
        (provider.defaultSourceCurrency || 'USD').toUpperCase() === 'USD' &&
        (product.currency || 'EGP').toUpperCase() === 'EGP'
      ) {
        const mapping = await this.mappingModel
          .findOne({
            productId: product._id.toString(),
            providerId: provider._id,
          })
          .select('exchangeRateUsed rateSnapshot')
          .lean()
          .exec();
        const rate = Number(
          mapping?.exchangeRateUsed ?? mapping?.rateSnapshot ?? 0,
        );
        if (Number.isFinite(rate) && rate > 0) {
          requiredProviderCost = requiredProviderCost / rate;
        }
      }
      const hasBalance = await this.checkProviderSufficientBalance(
        provider,
        requiredProviderCost,
      );
      if (!hasBalance) {
        throw new BadRequestException(
          'الخدمة غير متاحة مؤقتاً، يرجى المحاولة لاحقاً.',
        );
      }
    }

    const orderNumber = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    const providerOrderUuid = randomUUID();
    const now = new Date();

    // Crash-safe standalone & transactional creation:
    // 1. Persist order FIRST as pending_review/unpaid with providerOrderUuid
    // 2. Debit wallet with unique idempotencyKey
    // 3. Transition order to processing/paid
    const order = await this.runWithOptionalTransaction(async (session) => {
      const [created] = await this.orderModel.create(
        [
          {
            orderNumber,
            customerId: customer._id,
            customerSnapshot: {
              customerCode: customer.customerCode,
              displayName: customer.displayName,
              email: customer.email,
              phone: customer.phone,
              tier: customer.tier,
            },
            productId: product._id.toString(),
            productName: product.name,
            category: product.providerCategoryName || 'عام',
            packageName: resolvedPackageName,
            quantity: qty,
            originalPrice: finalPrice,
            finalPrice,
            currency: customer.currency || 'EGP',
            paymentMethod: 'wallet',
            paymentStatus: finalPrice > 0 ? 'unpaid' : 'paid',
            status:
              isManualOrder || finalPrice > 0 ? 'pending_review' : 'processing',
            fulfillmentMethod: isManualOrder ? 'manual' : 'automatic',
            ...(provider && resolvedExternalProductId
              ? {
                  providerId: provider._id,
                  providerSlug: provider.slug || provider.code.toLowerCase(),
                  providerProductId: resolvedExternalProductId,
                  providerOrderUuid,
                  syncStartedAt: now,
                  nextSyncAt: computeNextSyncAt(
                    now,
                    now,
                    this.getMaxSyncAgeMs(),
                  ),
                  attemptChain: [
                    {
                      attempt: 1,
                      providerId: provider._id.toString(),
                      providerSlug:
                        provider.slug || provider.code.toLowerCase(),
                      externalProductId: resolvedExternalProductId,
                      orderUuid: providerOrderUuid,
                      outcome: 'dispatched' as const,
                      at: now,
                    },
                  ],
                }
              : {}),
            providerParams: input.params ?? null,
          },
        ],
        session ? { session } : undefined,
      );

      if (finalPrice > 0) {
        try {
          const wallet = await this.walletModel
            .findOne({ customerId: customer._id })
            .session(session)
            .exec();
          if (!wallet || wallet.balance < finalPrice) {
            throw new BadRequestException(
              'رصيدك الحالي غير كافي، الرجاء إعادة إضافة رصيد ثم المحاولة مرة أخرى.',
            );
          }
          const before = wallet.balance;
          const after = Number((before - finalPrice).toFixed(4));
          const debited = await this.walletModel
            .findOneAndUpdate(
              trustFilter({ _id: wallet._id, balance: { $gte: finalPrice } }),
              { $inc: { balance: -finalPrice, totalSpent: finalPrice } },
              { new: true, session: session ?? undefined },
            )
            .exec();
          if (!debited) {
            throw new BadRequestException(
              'رصيدك الحالي غير كافي، الرجاء إعادة إضافة رصيد ثم المحاولة مرة أخرى.',
            );
          }

          await this.txModel.create(
            [
              {
                customerId: customer._id,
                walletId: wallet._id,
                direction: 'debit',
                type: 'purchase',
                amount: finalPrice,
                balanceBefore: before,
                balanceAfter: after,
                referenceId: orderNumber,
                idempotencyKey: `order_${orderNumber}`,
                description: `شراء ${product.name} (${orderNumber})`,
                performedBy: 'customer',
              },
            ],
            session ? { session } : undefined,
          );

          const paidOrder = await this.orderModel
            .findOneAndUpdate(
              { _id: created._id, status: 'pending_review' },
              {
                $set: {
                  status: isManualOrder ? 'pending_review' : 'processing',
                  paymentStatus: 'paid',
                },
              },
              { new: true, session: session ?? undefined },
            )
            .exec();
          return paidOrder ?? created;
        } catch (debitErr) {
          if (!session) {
            await this.orderModel.deleteOne({ _id: created._id, paymentStatus: 'unpaid' }).exec();
          }
          throw debitErr;
        }
      }

      return created;
    });

    if (isManualOrder || !provider || !resolvedExternalProductId) {
      return {
        order,
        customerMessageAr:
          'تم استلام طلبك بنجاح وجاري مراجعته وتنفيذه يدوياً عبر الإدارة.',
      };
    }

    try {
      const { ctx, adapter } = await this.buildProviderContext(provider);
      const res = await adapter.createOrder(ctx, {
        externalProductId: resolvedExternalProductId,
        qty,
        orderUuid: providerOrderUuid,
        params: input.params,
      });

      const updated = await this.applyProviderStatus(
        order,
        {
          providerOrderId: res.providerOrderId,
          orderUuid: res.orderUuid,
          status: res.status,
          message: res.message,
          raw: res.raw,
        },
        'create',
      );

      return {
        order: updated ?? order,
        customerMessageAr:
          updated?.status === 'completed'
            ? 'تم تنفيذ طلبك بنجاح.'
            : 'طلبك قيد التنفيذ وسيتم تحديث حالته تلقائياً.',
      };
    } catch (err) {
      const updated = await this.handleProviderError(order, provider, err);
      return {
        order: updated ?? order,
        customerMessageAr:
          updated?.status === 'failed'
            ? 'تعذر تنفيذ الطلب وتم إرجاع المبلغ إلى محفظتك.'
            : 'طلبك قيد المراجعة والتحقق، يرجى الانتظار.',
      };
    }
  }

  /**
   * Recovers a `pending_review` automatic order left behind by a crash between
   * order creation, wallet debit, and provider submission.
   */
  async recoverPendingOrder(
    order: CustomerOrderDocument,
  ): Promise<CustomerOrderDocument | null> {
    if (order.status !== 'pending_review' || !order.providerOrderUuid) {
      return order;
    }

    const debitTx =
      order.finalPrice > 0
        ? await this.txModel
            .findOne({ idempotencyKey: `order_${order.orderNumber}` })
            .lean()
            .exec()
        : null;

    // Never debited -> cancel orphan order cleanly without moving money
    if (order.finalPrice > 0 && !debitTx) {
      return this.orderModel
        .findOneAndUpdate(
          {
            _id: order._id,
            status: 'pending_review',
            paymentStatus: 'unpaid',
          },
          {
            $set: {
              status: 'cancelled',
              nextSyncAt: null,
              lockedUntil: null,
              lastProviderError: 'orphan_unpaid_cancelled',
            },
          },
          { new: true },
        )
        .exec();
    }

    // Debited -> transition conditionally to processing/paid, then check uuid=1 first
    const now = new Date();
    const processingOrder = await this.orderModel
      .findOneAndUpdate(
        { _id: order._id, status: 'pending_review' },
        {
          $set: {
            status: 'processing',
            paymentStatus: 'paid',
            syncStartedAt: order.syncStartedAt ?? now,
          },
        },
        { new: true },
      )
      .exec();

    if (!processingOrder || !processingOrder.providerId) {
      return processingOrder;
    }

    const provider = await this.providerModel
      .findById(processingOrder.providerId)
      .exec();
    if (!provider) {
      await this.orderModel
        .updateOne({ _id: processingOrder._id }, { $set: { lockedUntil: null } })
        .exec();
      return processingOrder;
    }

    const { ctx, adapter } = await this.buildProviderContext(provider);

    try {
      const existing = await adapter.checkOrderStatus(ctx, {
        orderUuids: [processingOrder.providerOrderUuid!],
      });
      if (existing.length > 0) {
        return this.applyProviderStatus(processingOrder, existing[0], 'sync');
      }

      if (!processingOrder.providerProductId) {
        return processingOrder;
      }

      const created = await adapter.createOrder(ctx, {
        externalProductId: processingOrder.providerProductId,
        qty: processingOrder.quantity ?? 1,
        orderUuid: processingOrder.providerOrderUuid,
        params: processingOrder.providerParams ?? undefined,
      });

      return this.applyProviderStatus(
        processingOrder,
        {
          providerOrderId: created.providerOrderId,
          orderUuid: created.orderUuid,
          status: created.status,
          message: created.message,
          raw: created.raw,
        },
        'create',
      );
    } catch (err) {
      const adapterErr = err instanceof ProviderAdapterError ? err : null;
      const code = adapterErr?.providerCode;
      const isDefinitiveRefusal =
        adapterErr?.errorCategory === 'final_refund' ||
        (code !== undefined && DEFINITIVE_FAILOVER_CODES.has(code));

      if (isDefinitiveRefusal) {
        const failed = await this.runWithOptionalTransaction(async (session) => {
          await this.creditRefundIdempotently(
            processingOrder,
            `استرداد تلقائي للطلب ${processingOrder.orderNumber} (recovery)`,
            session,
          );
          return this.orderModel
            .findOneAndUpdate(
              { _id: processingOrder._id, status: 'processing' },
              {
                $set: {
                  status: 'failed',
                  paymentStatus: 'refunded',
                  nextSyncAt: null,
                  lockedUntil: null,
                  lastSyncAt: new Date(),
                  lastProviderError: `recovery_rejected_${code ?? 'final'}`,
                },
              },
              { new: true, session: session ?? undefined },
            )
            .exec();
        });
        this.emitOrderStatusChanged(processingOrder.status, failed, 'sync');
        return failed;
      }

      return this.handleProviderError(processingOrder, provider, err);
    }
  }

  /**
   * Admin manual "sync now" action: checks provider via the single applyProviderStatus path.
   */
  async syncOrderNow(orderId: string): Promise<CustomerOrderDocument | null> {
    if (!Types.ObjectId.isValid(orderId)) return null;
    const order = await this.orderModel.findById(orderId).exec();
    if (!order || !order.providerId || isFinalOrderStatus(order.status)) {
      return order;
    }

    if (order.status === 'provider_unknown') {
      await this.resolveUnknownOrder(order);
      return this.orderModel.findById(order._id).exec();
    }

    const provider = await this.providerModel.findById(order.providerId).exec();
    if (!provider) return order;

    const { ctx, adapter } = await this.buildProviderContext(provider);
    const items = await adapter.checkOrderStatus(
      ctx,
      order.providerOrderId
        ? { orderIds: [order.providerOrderId] }
        : order.providerOrderUuid
          ? { orderUuids: [order.providerOrderUuid] }
          : {},
    );
    if (items.length > 0) {
      return this.applyProviderStatus(order, items[0], 'manual');
    }
    return this.applyProviderStatus(
      order,
      {
        providerOrderId: order.providerOrderId ?? undefined,
        orderUuid: order.providerOrderUuid,
        status: 'pending',
        raw: {},
      },
      'manual',
    );
  }
}
