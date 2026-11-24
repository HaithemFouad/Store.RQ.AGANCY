import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import type { Response } from 'express';
import { Model, Types } from 'mongoose';
import {
  CustomerNotification,
  type CustomerNotificationDocument,
} from './schemas/customer-notification.schema';
import type { CustomerOrderStatus } from './schemas/customer-order.schema';

export interface OrderStatusChangedEvent {
  orderId: string;
  orderNumber: string;
  customerId: string;
  previousStatus: CustomerOrderStatus;
  newStatus: CustomerOrderStatus;
  replayApi?: string | null;
  source: 'create' | 'sync' | 'webhook' | 'manual';
}

export interface SseClientConnection {
  id: string;
  userId: string;
  orderId: string;
  res: Response;
  cleanup: () => void;
}

export function getArabicOrderStatusLabel(status: CustomerOrderStatus): string {
  switch (status) {
    case 'completed':
      return 'مكتمل';
    case 'failed':
    case 'rejected':
    case 'refunded':
      return 'فشل واسترجاع الرصيد';
    case 'pending_review':
    case 'needs_admin_review':
      return 'قيد المراجعة';
    case 'processing':
    case 'provider_unknown':
    default:
      return 'قيد التنفيذ';
  }
}

/**
 * In-memory SSE stream registry & event-emitter handlers.
 * NOTE: Multi-instance deployments require Redis pub/sub (REDIS_URL) to fan out
 * events across instances; the frontend 10s fallback polling covers multi-instance
 * until Redis pub/sub is attached.
 */
@Injectable()
export class OrderEventsService {
  private readonly logger = new Logger(OrderEventsService.name);
  private readonly connectionsByUser = new Map<string, Set<SseClientConnection>>();
  private totalConnections = 0;

  constructor(
    @InjectModel(CustomerNotification.name)
    private readonly notificationModel: Model<CustomerNotificationDocument>,
  ) {}

  getMaxConnectionsPerUser(): number {
    const raw = Number(process.env.SSE_MAX_CONNECTIONS_PER_USER || 5);
    return Number.isFinite(raw) && raw > 0 ? raw : 5;
  }

  getMaxGlobalConnections(): number {
    const raw = Number(process.env.SSE_MAX_GLOBAL_CONNECTIONS || 1000);
    return Number.isFinite(raw) && raw > 0 ? raw : 1000;
  }

  registerStream(conn: SseClientConnection): { ok: true } | { ok: false; reason: string } {
    if (this.totalConnections >= this.getMaxGlobalConnections()) {
      return { ok: false, reason: 'تم بلوغ الحد الأقصى للاتصالات المباشرة حالياً.' };
    }
    const userSet = this.connectionsByUser.get(conn.userId) ?? new Set();
    if (userSet.size >= this.getMaxConnectionsPerUser()) {
      return { ok: false, reason: 'تم بلوغ الحد الأقصى لاتصالات البث المباشر لهذا الحساب.' };
    }
    userSet.add(conn);
    this.connectionsByUser.set(conn.userId, userSet);
    this.totalConnections += 1;
    return { ok: true };
  }

  unregisterStream(conn: SseClientConnection): void {
    const userSet = this.connectionsByUser.get(conn.userId);
    if (!userSet) return;
    if (userSet.delete(conn)) {
      this.totalConnections = Math.max(0, this.totalConnections - 1);
    }
    if (userSet.size === 0) {
      this.connectionsByUser.delete(conn.userId);
    }
  }

  closeAllForUser(userId: string, reason = 'auth_revoked'): void {
    const userSet = this.connectionsByUser.get(userId);
    if (!userSet) return;
    for (const conn of Array.from(userSet)) {
      try {
        conn.res.write(
          `event: auth_revoked\ndata: ${JSON.stringify({ reason })}\n\n`,
        );
        conn.res.end();
      } catch {
        // ignore closed socket
      }
      conn.cleanup();
    }
  }

  @OnEvent('customer.sessions.revoked')
  handleCustomerSessionsRevoked(payload: { customerId?: string }): void {
    if (payload?.customerId) {
      this.closeAllForUser(payload.customerId, 'session_revoked');
    }
  }

  @OnEvent('order.status.changed')
  async handleCustomerNotification(event: OrderStatusChangedEvent): Promise<void> {
    try {
      if (!Types.ObjectId.isValid(event.customerId)) return;
      const label = getArabicOrderStatusLabel(event.newStatus);
      await this.notificationModel.create({
        audience: 'customer',
        customerId: new Types.ObjectId(event.customerId),
        orderId: event.orderId,
        orderNumber: event.orderNumber,
        title: `تحديث حالة الطلب ${event.orderNumber}`,
        message: `أصبحت حالة طلبك (${event.orderNumber}): ${label}`,
        type: 'order_status',
      });
    } catch (err) {
      // Never block other handlers or leak secrets
      this.logger.warn(
        `Customer notification failed for order ${event.orderNumber}: ${err instanceof Error ? err.message : 'unknown'}`,
      );
    }
  }

  @OnEvent('order.status.changed')
  handleSseBroadcast(event: OrderStatusChangedEvent): void {
    try {
      const userSet = this.connectionsByUser.get(event.customerId);
      if (!userSet || userSet.size === 0) return;

      const payload = JSON.stringify({
        orderId: event.orderId,
        orderNumber: event.orderNumber,
        status: event.newStatus,
        statusLabelAr: getArabicOrderStatusLabel(event.newStatus),
        replayApi:
          event.newStatus === 'completed' ? (event.replayApi ?? null) : null,
      });

      for (const conn of Array.from(userSet)) {
        if (conn.orderId !== event.orderId) continue;
        try {
          conn.res.write(`event: status\ndata: ${payload}\n\n`);
        } catch {
          conn.cleanup();
        }
      }
    } catch (err) {
      this.logger.warn(
        `SSE broadcast error for order ${event.orderNumber}: ${err instanceof Error ? err.message : 'unknown'}`,
      );
    }
  }
}
