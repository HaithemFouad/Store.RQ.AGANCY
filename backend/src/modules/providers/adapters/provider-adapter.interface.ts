import type {
  ProviderPricingMode,
  ProviderPricingStatus,
  ProviderPricingType,
  ProviderQuantityMode,
} from '../../../common/utils/provider-pricing-decimal.util';
import type {
  ProviderAdapterType,
  ProviderAuthType,
} from '../schemas/service-provider.schema';
import type { ProviderSecretPayload } from '../schemas/provider-credential.schema';

export interface ProviderAdapterContext {
  providerId: string;
  code: string;
  baseUrl: string;
  timeoutMs: number;
  authType: ProviderAuthType;
  authParamName: string;
  defaultSourceCurrency?: string | null;
  defaultPricingMode?: ProviderPricingMode;
  endpoints: {
    profile?: string;
    products?: string;
    order?: string;
    status?: string;
  };
  credentials: ProviderSecretPayload;
}

export interface ProviderProfileResult {
  email?: string;
  username?: string;
  balance: string;
  currency?: string;
  raw: unknown;
}

export interface ProviderBalanceResult {
  balance: string;
  currency?: string;
  raw: unknown;
}

export interface ProviderCatalogProduct {
  externalId: string;
  name: string;
  categoryId?: string;
  categoryLabel?: string;
  price?: number;
  costPriceRaw?: string | null;
  currency?: string;
  pricingType?: ProviderPricingType;
  quantityMode?: ProviderQuantityMode;
  pricingStatus?: ProviderPricingStatus;
  allowedQuantities?: number[];
  secondaryPrices?: Record<string, number>;
  localDisplayPrices?: Record<string, string>;
  minQuantity?: number | null;
  maxQuantity?: number | null;
  available?: boolean;
  availability?: 'available' | 'unavailable' | 'unknown';
  params?: string[];
  raw: unknown;
}

export interface ProviderCreateOrderInput {
  externalProductId: string;
  qty: number;
  orderUuid?: string;
  params?: Record<string, string | number | boolean>;
}

export type NormalizedProviderOrderStatus = 'accepted' | 'rejected' | 'pending';

export interface ProviderCreateOrderResult {
  ok: boolean;
  orderUuid: string;
  providerOrderId?: string;
  status: NormalizedProviderOrderStatus;
  message?: string;
  raw: unknown;
}

export interface ProviderOrderStatusItem {
  providerOrderId?: string;
  orderUuid?: string;
  status: NormalizedProviderOrderStatus;
  message?: string;
  deliveredCode?: string;
  raw: unknown;
}

export interface ProviderWebhookEvent {
  eventId?: string;
  providerOrderId?: string;
  orderUuid?: string;
  status: NormalizedProviderOrderStatus;
  message?: string;
  raw: unknown;
}

export class ProviderAdapterError extends Error {
  readonly statusCode: number;
  readonly isRetryable: boolean;
  readonly isRateLimit: boolean;
  readonly isTimeout: boolean;
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    options?: {
      statusCode?: number;
      isRetryable?: boolean;
      isRateLimit?: boolean;
      isTimeout?: boolean;
      retryAfterSeconds?: number;
    },
  ) {
    super(message);
    this.name = 'ProviderAdapterError';
    this.statusCode = options?.statusCode ?? 502;
    this.isRetryable = options?.isRetryable ?? false;
    this.isRateLimit = options?.isRateLimit ?? false;
    this.isTimeout = options?.isTimeout ?? false;
    this.retryAfterSeconds = options?.retryAfterSeconds;
  }
}

export interface IProviderAdapter {
  readonly adapterType: ProviderAdapterType;

  checkConnection(ctx: ProviderAdapterContext): Promise<{
    ok: boolean;
    message: string;
    balance?: string;
    currency?: string;
  }>;

  fetchProfile(ctx: ProviderAdapterContext): Promise<ProviderProfileResult>;

  fetchBalance(ctx: ProviderAdapterContext): Promise<ProviderBalanceResult>;

  fetchCatalog(ctx: ProviderAdapterContext): Promise<ProviderCatalogProduct[]>;

  fetchProductDetails?(
    ctx: ProviderAdapterContext,
    categoryOrProductId: string,
  ): Promise<ProviderCatalogProduct[]>;

  createOrder(
    ctx: ProviderAdapterContext,
    input: ProviderCreateOrderInput,
  ): Promise<ProviderCreateOrderResult>;

  checkOrderStatus(
    ctx: ProviderAdapterContext,
    query: { orderIds?: string[]; orderUuids?: string[] },
  ): Promise<ProviderOrderStatusItem[]>;

  verifyWebhookSignature(
    headers: Record<string, string | string[] | undefined>,
    rawBody: Buffer | string,
    webhookSecret: string,
  ): boolean;

  parseWebhookEvent(body: unknown): ProviderWebhookEvent;
}
