import type { CustomerOrderStatus } from './schemas/customer-order.schema';

export const FINAL_ORDER_STATUSES: ReadonlySet<CustomerOrderStatus> = new Set([
  'completed',
  'failed',
  'rejected',
  'cancelled',
  'refunded',
]);

export const ALLOWED_ORDER_TRANSITIONS: Record<
  CustomerOrderStatus,
  readonly CustomerOrderStatus[]
> = {
  pending_review: [
    'processing',
    'provider_unknown',
    'needs_admin_review',
    'completed',
    'rejected',
    'failed',
    'cancelled',
    'refunded',
  ],
  processing: [
    'provider_unknown',
    'needs_admin_review',
    'completed',
    'rejected',
    'failed',
    'refunded',
  ],
  provider_unknown: [
    'processing',
    'needs_admin_review',
    'completed',
    'rejected',
    'failed',
    'refunded',
  ],
  needs_admin_review: [
    'processing',
    'completed',
    'rejected',
    'failed',
    'cancelled',
    'refunded',
  ],
  completed: [],
  rejected: [],
  failed: [],
  cancelled: [],
  refunded: [],
};

export function isFinalOrderStatus(status: CustomerOrderStatus): boolean {
  return FINAL_ORDER_STATUSES.has(status);
}

export function canTransitionOrderStatus(
  from: CustomerOrderStatus,
  to: CustomerOrderStatus,
): boolean {
  if (from === to) return false;
  return ALLOWED_ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * Adaptive sync schedule:
 * - < 1m: every 10s
 * - 1m .. 10m: every 30s
 * - 10m .. 60m: every 2m
 * - 60m .. maxAgeMs (default 24h): every 15m
 * - >= maxAgeMs: null (flag needs_admin_review)
 */
export function computeNextSyncAt(
  syncStartedAt: Date,
  now: Date = new Date(),
  maxAgeMs = 24 * 60 * 60 * 1000,
): Date | null {
  const elapsedMs = Math.max(0, now.getTime() - syncStartedAt.getTime());
  if (elapsedMs >= maxAgeMs) {
    return null;
  }
  if (elapsedMs < 60 * 1000) {
    return new Date(now.getTime() + 10 * 1000);
  }
  if (elapsedMs < 10 * 60 * 1000) {
    return new Date(now.getTime() + 30 * 1000);
  }
  if (elapsedMs < 60 * 60 * 1000) {
    return new Date(now.getTime() + 2 * 60 * 1000);
  }
  return new Date(now.getTime() + 15 * 60 * 1000);
}
