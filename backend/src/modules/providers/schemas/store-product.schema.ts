import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import type { ProviderProductAvailability } from './product-provider-mapping.schema';

export type StoreProductDocument = HydratedDocument<StoreProduct>;

@Schema({
  collection: 'store_products',
  timestamps: true,
})
export class StoreProduct {
  @Prop({ type: String, required: true, trim: true })
  name!: string;

  @Prop({ type: String, default: 'general', trim: true, index: true })
  sectionId!: string;

  @Prop({ type: String, default: '', trim: true })
  nameEn!: string;

  @Prop({ type: String, default: '', trim: true })
  sku!: string;

  @Prop({ type: String, default: '', trim: true })
  description!: string;

  @Prop({ type: String, default: 'inventory_2', trim: true })
  logo!: string;

  @Prop({ type: String, default: '', trim: true })
  banner!: string;

  @Prop({
    type: Types.ObjectId,
    ref: 'ServiceProvider',
    default: null,
    index: true,
  })
  providerId!: Types.ObjectId | null;

  @Prop({
    type: Types.ObjectId,
    ref: 'ProviderProduct',
    default: null,
    index: true,
  })
  providerProductId!: Types.ObjectId | null;

  @Prop({ type: String, default: '', trim: true })
  externalProductId!: string;

  @Prop({ type: String, default: '', trim: true })
  providerCategoryName!: string;

  @Prop({ type: String, default: '', trim: true })
  providerLabel!: string;

  @Prop({
    type: String,
    enum: ['packages_page', 'direct_modal', 'server_first', 'custom'],
    default: 'packages_page',
  })
  openingType!: 'packages_page' | 'direct_modal' | 'server_first' | 'custom';

  @Prop({
    type: String,
    enum: ['single', 'packages'],
    default: 'single',
  })
  pricingType!: 'single' | 'packages';

  @Prop({
    type: String,
    enum: ['auto', 'manual', 'api'],
    default: 'manual',
  })
  fulfillment!: 'auto' | 'manual' | 'api';

  @Prop({ type: Number, required: true, default: 0, min: 0 })
  costPrice!: number;

  @Prop({ type: Number, required: true, default: 0, min: 0 })
  profitMarginPct!: number;

  @Prop({
    type: String,
    enum: ['MARKUP', 'MARGIN', 'FIXED_USD'],
    default: 'MARKUP',
  })
  profitMode!: 'MARKUP' | 'MARGIN' | 'FIXED_USD';

  @Prop({ type: String, default: null, trim: true })
  rateSnapshot!: string | null;

  @Prop({ type: Number, required: true, default: 0, min: 0 })
  sellPrice!: number;

  @Prop({ type: String, default: 'EGP', trim: true })
  currency!: string;

  @Prop({ type: Number, default: 0 })
  order!: number;

  @Prop({ type: Number, default: 0 })
  monthlySalesCount!: number;

  @Prop({ type: Boolean, default: false })
  hasOrders!: boolean;

  @Prop({ type: Array, default: [] })
  fields!: Record<string, unknown>[];

  @Prop({ type: Object, default: null })
  singlePrice!: { sellPrice: number; costPrice: number } | null;

  @Prop({ type: Array, default: [] })
  packages!: Record<string, unknown>[];

  @Prop({ type: Array, default: [] })
  servers!: Record<string, unknown>[];

  @Prop({
    type: String,
    enum: ['available', 'unavailable', 'unknown'],
    default: 'available',
    index: true,
  })
  availability!: ProviderProductAvailability;

  @Prop({ type: Boolean, default: true, index: true })
  isAvailableForPurchase!: boolean;

  @Prop({ type: Boolean, default: true, index: true })
  isActive!: boolean;

  @Prop({ type: Boolean, default: true, index: true })
  isVisible!: boolean;

  @Prop({ type: Boolean, default: false, index: true })
  isArchived!: boolean;

  @Prop({ type: Date, default: null })
  lastSyncedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const StoreProductSchema = SchemaFactory.createForClass(StoreProduct);

StoreProductSchema.index(
  { providerId: 1, externalProductId: 1 },
  {
    unique: true,
    partialFilterExpression: { externalProductId: { $gt: '' } },
  },
);
StoreProductSchema.index({ isVisible: 1, isArchived: 1, _id: -1 });
StoreProductSchema.index({ isVisible: 1, isArchived: 1, sectionId: 1, _id: -1 });
StoreProductSchema.index({
  isVisible: 1,
  isArchived: 1,
  availability: 1,
  createdAt: -1,
});
StoreProductSchema.index({ name: 1 });
StoreProductSchema.index({ nameEn: 1 });
