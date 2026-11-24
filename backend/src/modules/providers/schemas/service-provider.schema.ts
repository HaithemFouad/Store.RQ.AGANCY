import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ServiceProviderDocument = HydratedDocument<ServiceProvider>;

export type ProviderStatus =
  | 'active'
  | 'inactive'
  | 'configuration_required'
  | 'error';

export type ProviderIntegrationType = 'api' | 'manual';

export type ProviderAdapterType =
  | 'client-api-v1'
  | 'top1store'
  | 'technorex_compatible'
  | 'smm_v2'
  | 'custom_rest'
  | 'manual';

export type ProviderAuthType =
  | 'api-token'
  | 'bearer'
  | 'query'
  | 'key_secret'
  | 'hmac';

export type ProviderSyncStatus = 'idle' | 'running' | 'success' | 'failed';

export interface ProviderSyncStats {
  reviewedCount: number;
  priceChangedCount: number;
  becameUnavailableCount: number;
  becameAvailableCount: number;
}

@Schema({
  collection: 'service_providers',
  timestamps: true,
})
export class ServiceProvider {
  @Prop({ type: String, required: true, trim: true })
  name!: string;

  @Prop({
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
    index: true,
  })
  code!: string;

  @Prop({ type: String, default: '', trim: true })
  baseUrl!: string;

  @Prop({
    type: String,
    enum: ['api', 'manual'],
    default: 'api',
    index: true,
  })
  integrationType!: ProviderIntegrationType;

  @Prop({
    type: String,
    enum: [
      'client-api-v1',
      'top1store',
      'technorex_compatible',
      'smm_v2',
      'custom_rest',
      'manual',
    ],
    default: 'client-api-v1',
    index: true,
  })
  adapterType!: ProviderAdapterType;

  @Prop({
    type: String,
    trim: true,
    lowercase: true,
    default: undefined,
  })
  slug?: string;

  @Prop({
    type: String,
    trim: true,
    default: 'client-api-v1',
  })
  adapterKey?: string;

  @Prop({ type: String, default: undefined, select: false })
  webhookSecret?: string;

  @Prop({ type: [String], default: [] })
  ipAllowList!: string[];

  @Prop({ type: Object, default: null })
  signatureConfig?: Record<string, unknown> | null;

  @Prop({ type: Number, default: 0, min: 0 })
  lowBalanceThreshold!: number;

  @Prop({ type: Number, default: 60, min: 1, max: 6000 })
  rateLimitPerMinute!: number;

  @Prop({ type: Object, default: () => ({}) })
  settings!: Record<string, unknown>;

  @Prop({ type: Date, default: null })
  backoffUntil?: Date | null;

  @Prop({ type: Number, default: 0, min: 0 })
  consecutiveFailures!: number;

  @Prop({
    type: String,
    enum: ['api-token', 'bearer', 'query', 'key_secret', 'hmac'],
    default: 'bearer',
  })
  authType!: ProviderAuthType;

  @Prop({ type: String, default: 'Authorization', trim: true })
  authParamName!: string;

  @Prop({ type: String, default: '', trim: true })
  profileEndpoint!: string;

  @Prop({ type: String, default: '', trim: true })
  productsEndpoint!: string;

  @Prop({ type: String, default: '', trim: true })
  orderEndpoint!: string;

  @Prop({ type: String, enum: ['GET', 'POST'], default: 'POST' })
  orderMethod!: 'GET' | 'POST';

  @Prop({ type: String, default: '', trim: true })
  statusEndpoint!: string;

  @Prop({
    type: String,
    enum: ['active', 'inactive', 'configuration_required', 'error'],
    default: 'configuration_required',
    index: true,
  })
  status!: ProviderStatus;

  @Prop({ type: String, default: '', trim: true })
  description!: string;

  @Prop({ type: String, default: '', trim: true })
  notes!: string;

  @Prop({ type: Number, default: 15000, min: 1000, max: 120000 })
  timeoutMs!: number;

  @Prop({ type: String, default: null, uppercase: true, trim: true })
  defaultSourceCurrency!: string | null;

  @Prop({
    type: String,
    enum: [
      'AUTO_FROM_PRODUCT',
      'UNIT_PRICE',
      'FIXED_PACKAGE_PRICE',
      'PER_1000_PRICE',
      'QUANTITY_BASED_PRICE',
      'CUSTOM',
    ],
    default: 'AUTO_FROM_PRODUCT',
  })
  defaultPricingMode!:
    | 'AUTO_FROM_PRODUCT'
    | 'UNIT_PRICE'
    | 'FIXED_PACKAGE_PRICE'
    | 'PER_1000_PRICE'
    | 'QUANTITY_BASED_PRICE'
    | 'CUSTOM';

  @Prop({ type: Boolean, default: false })
  webhookEnabled!: boolean;

  @Prop({ type: String, default: null })
  lastBalance!: string | null;

  @Prop({ type: Date, default: null })
  lastConnectionCheck!: Date | null;

  @Prop({ type: String, default: null })
  lastError!: string | null;

  @Prop({ type: Boolean, default: true, index: true })
  autoSyncEnabled!: boolean;

  @Prop({ type: Date, default: null })
  lastCatalogFetchAt!: Date | null;

  @Prop({ type: Date, default: null })
  lastSyncedAt!: Date | null;

  @Prop({
    type: String,
    enum: ['idle', 'running', 'success', 'failed'],
    default: 'idle',
  })
  syncStatus!: ProviderSyncStatus;

  @Prop({ type: String, default: null })
  syncError!: string | null;

  @Prop({ type: Date, default: null })
  syncLockUntil!: Date | null;

  @Prop({
    type: {
      reviewedCount: { type: Number, default: 0 },
      priceChangedCount: { type: Number, default: 0 },
      becameUnavailableCount: { type: Number, default: 0 },
      becameAvailableCount: { type: Number, default: 0 },
    },
    default: () => ({
      reviewedCount: 0,
      priceChangedCount: 0,
      becameUnavailableCount: 0,
      becameAvailableCount: 0,
    }),
  })
  lastSyncStats!: ProviderSyncStats;

  createdAt!: Date;
  updatedAt!: Date;
}

export const ServiceProviderSchema =
  SchemaFactory.createForClass(ServiceProvider);
ServiceProviderSchema.index({ status: 1, adapterType: 1 });
ServiceProviderSchema.index(
  { slug: 1 },
  {
    unique: true,
    partialFilterExpression: { slug: { $type: 'string', $gt: '' } },
  },
);
ServiceProviderSchema.index(
  { webhookSecret: 1 },
  {
    unique: true,
    partialFilterExpression: { webhookSecret: { $type: 'string', $gt: '' } },
  },
);
