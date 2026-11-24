import { BrandOneCardAdapter } from '../providers/adapters/brand-one-card.adapter';
import { ClientApiV1Adapter } from '../providers/adapters/client-api-v1.adapter';
import {
  CustomRestAdapter,
  SmmV2Adapter,
  Top1StoreAdapter,
} from '../providers/adapters/generic-rest.adapter';
import { ManualProviderAdapter } from '../providers/adapters/manual.adapter';
import { ProviderAdapterRegistry } from '../providers/adapters/provider-adapter.registry';
import { maskProviderResponse } from './order-fulfillment.service';
import {
  canTransitionOrderStatus,
  computeNextSyncAt,
  isFinalOrderStatus,
} from './order-state-machine';

describe('OrderStateMachine & Catalog Adapter Regression', () => {
  it('computes adaptive sync schedule and flags needs_admin_review after maxAge', () => {
    const start = new Date('2026-11-24T00:00:00.000Z');
    const maxAge = 24 * 60 * 60 * 1000;

    // 30s elapsed -> +10s
    expect(
      computeNextSyncAt(start, new Date(start.getTime() + 30_000), maxAge)?.getTime(),
    ).toBe(start.getTime() + 40_000);

    // 5m elapsed -> +30s
    expect(
      computeNextSyncAt(start, new Date(start.getTime() + 5 * 60_000), maxAge)?.getTime(),
    ).toBe(start.getTime() + 5 * 60_000 + 30_000);

    // 30m elapsed -> +2m
    expect(
      computeNextSyncAt(start, new Date(start.getTime() + 30 * 60_000), maxAge)?.getTime(),
    ).toBe(start.getTime() + 32 * 60_000);

    // 3h elapsed -> +15m
    expect(
      computeNextSyncAt(start, new Date(start.getTime() + 3 * 3600_000), maxAge)?.getTime(),
    ).toBe(start.getTime() + 3 * 3600_000 + 15 * 60_000);

    // >= 24h -> null (needs_admin_review)
    expect(
      computeNextSyncAt(start, new Date(start.getTime() + maxAge), maxAge),
    ).toBeNull();
  });

  it('enforces allowed transitions and locks final states', () => {
    expect(canTransitionOrderStatus('processing', 'completed')).toBe(true);
    expect(canTransitionOrderStatus('provider_unknown', 'processing')).toBe(true);
    expect(isFinalOrderStatus('completed')).toBe(true);
    expect(isFinalOrderStatus('failed')).toBe(true);
    expect(canTransitionOrderStatus('completed', 'failed')).toBe(false);
    expect(canTransitionOrderStatus('failed', 'completed')).toBe(false);
    expect(canTransitionOrderStatus('refunded', 'processing')).toBe(false);
  });

  it('masks sensitive keys in provider responses', () => {
    const masked = maskProviderResponse({
      status: 'OK',
      'api-token': 'secret',
      replay_api: 'PIN-1234',
      playerId: '9988',
      order_id: 'ID_1',
    });
    expect(masked).toEqual({
      status: 'OK',
      'api-token': '[REDACTED]',
      replay_api: '[REDACTED]',
      playerId: '[REDACTED]',
      order_id: 'ID_1',
    });
  });

  it('preserves Top1StoreAdapter and BrandOneCardAdapter for catalog sync regression', () => {
    const top1 = new Top1StoreAdapter();
    const brand = new BrandOneCardAdapter();
    const clientV1 = new ClientApiV1Adapter();
    const registry = new ProviderAdapterRegistry(
      brand,
      top1,
      new SmmV2Adapter(),
      new CustomRestAdapter(),
      new ManualProviderAdapter(),
      clientV1,
    );

    expect(registry.getAdapter('top1store')).toBe(top1);
    expect(registry.getAdapter('technorex_compatible')).toBe(brand);
    expect(registry.resolveOrderAdapter('top1store')).toBe(clientV1);
  });
});
