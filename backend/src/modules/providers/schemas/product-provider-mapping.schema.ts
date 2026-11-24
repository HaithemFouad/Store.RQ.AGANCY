import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ProductProviderMappingDocument =
  HydratedDocument<ProductProviderMapping>;

export type ProviderBindingRole = 'primary' | 'fallback';
export type ProviderProductAvailability = 'available' | 'unavailable' | 'unknown';

@Schema({
  collection: 'product_provider_mappings',
  timestamps: true,
})
export class ProductProviderMapping {
  @Prop({ type: String, required: true, trim: true, index: true })
  productId!: string;

  @Prop({ type: String, default: '', trim: true })
  productName!: string;

  @Prop({ type: String, default: '', trim: true, index: true })
  sectionId!: string;

  @Prop({
    type: Types.ObjectId,
    ref: 'ServiceProvider',
    required: true,
    index: true,
  })
  providerId!: Types.ObjectId;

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

  @Prop({ type: Number, default: 0, min: 0 })
  providerCost!: number;

  @Prop({ type: String, default: null, trim: true })
  providerCostRaw!: string | null;

  @Prop({ type: String, default: null, trim: true })
  providerCurrency!: string | null;

  @Prop({ type: String, default: null, trim: true })
  pricingType!: string | null;

  @Prop({ type: String, default: null, trim: true })
  exchangeRateUsed!: string | null;

  @Prop({ type: String, default: null, trim: true })
  rateSnapshot!: string | null;

  @Prop({
    type: String,
    enum: ['MARKUP', 'MARGIN', 'FIXED_USD'],
    default: 'MARKUP',
  })
  profitMode!: 'MARKUP' | 'MARGIN' | 'FIXED_USD';

  @Prop({ type: Number, default: null })
  minProfitEgp!: number | null;

  @Prop({ type: Number, default: 0, min: 0 })
  profitMarginPct!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  calculatedSellPrice!: number;

  @Prop({
    type: String,
    enum: ['available', 'unavailable', 'unknown'],
    default: 'unknown',
    index: true,
  })
  availability!: ProviderProductAvailability;

  @Prop({ type: Boolean, default: true, index: true })
  isAvailableForPurchase!: boolean;

  @Prop({ type: Date, default: null })
  lastSyncedAt!: Date | null;

  @Prop({
    type: String,
    enum: ['primary', 'fallback'],
    default: 'primary',
  })
  role!: ProviderBindingRole;

  @Prop({ type: Number, default: 1, min: 1 })
  priority!: number;

  @Prop({ type: Boolean, default: true })
  isEnabled!: boolean;

  @Prop({
    type: String,
    enum: ['mapped', 'unmapped'],
    default: 'unmapped',
  })
  mappingStatus!: 'mapped' | 'unmapped';

  createdAt!: Date;
  updatedAt!: Date;
}

export const ProductProviderMappingSchema = SchemaFactory.createForClass(
  ProductProviderMapping,
);

// Prevent duplicate binding of the same product to the same provider
ProductProviderMappingSchema.index(
  { productId: 1, providerId: 1 },
  { unique: true },
);
// Optimize ordered lookup for routing (Primary first, then Fallback by priority)
ProductProviderMappingSchema.index({ productId: 1, isEnabled: 1, priority: 1 });
// Prevent adding the same external provider product twice
ProductProviderMappingSchema.index(
  { providerId: 1, externalProductId: 1 },
  {
    unique: true,
    partialFilterExpression: { externalProductId: { $gt: '' } },
  },
);
