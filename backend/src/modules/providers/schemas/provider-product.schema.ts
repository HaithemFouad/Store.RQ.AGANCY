import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import type { ProviderProductAvailability } from './product-provider-mapping.schema';

export type ProviderProductDocument = HydratedDocument<ProviderProduct>;

@Schema({
  collection: 'provider_products',
  timestamps: true,
})
export class ProviderProduct {
  @Prop({
    type: Types.ObjectId,
    ref: 'ServiceProvider',
    required: true,
    index: true,
  })
  providerId!: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  externalId!: string;

  @Prop({ type: String, required: true, trim: true })
  name!: string;

  @Prop({ type: String, required: true, trim: true, index: true })
  categoryId!: string;

  @Prop({ type: String, required: true, trim: true })
  categoryName!: string;

  @Prop({ type: Number, default: 0, min: 0 })
  costPrice!: number;

  @Prop({ type: String, default: null, trim: true })
  costPriceRaw!: string | null;

  @Prop({ type: String, default: null, trim: true })
  currency!: string | null;

  @Prop({
    type: String,
    enum: [
      'UNIT_PRICE',
      'FIXED_PACKAGE_PRICE',
      'PER_1000_PRICE',
      'QUANTITY_BASED_PRICE',
      'CUSTOM',
    ],
    default: 'FIXED_PACKAGE_PRICE',
  })
  pricingType!:
    | 'UNIT_PRICE'
    | 'FIXED_PACKAGE_PRICE'
    | 'PER_1000_PRICE'
    | 'QUANTITY_BASED_PRICE'
    | 'CUSTOM';

  @Prop({
    type: String,
    enum: ['range', 'fixed_options', 'package', 'none'],
    default: 'none',
  })
  quantityMode!: 'range' | 'fixed_options' | 'package' | 'none';

  @Prop({
    type: String,
    enum: ['resolved', 'needs_review'],
    default: 'resolved',
    index: true,
  })
  pricingStatus!: 'resolved' | 'needs_review';

  @Prop({ type: [Number], default: [] })
  allowedQuantities!: number[];

  @Prop({ type: Object, default: null })
  secondaryPrices!: Record<string, number> | null;

  @Prop({ type: Object, default: null })
  localDisplayPrices!: Record<string, string> | null;

  @Prop({ type: Object, default: null })
  pricingOverride!: {
    pricingType?:
      | 'UNIT_PRICE'
      | 'FIXED_PACKAGE_PRICE'
      | 'PER_1000_PRICE'
      | 'QUANTITY_BASED_PRICE'
      | 'CUSTOM';
    sourceCurrency?: string | null;
  } | null;

  @Prop({ type: Number, default: null })
  minQuantity!: number | null;

  @Prop({ type: Number, default: null })
  maxQuantity!: number | null;

  @Prop({
    type: String,
    enum: ['available', 'unavailable', 'unknown'],
    default: 'unknown',
    index: true,
  })
  availability!: ProviderProductAvailability;

  @Prop({ type: [String], default: [] })
  params!: string[];

  @Prop({ type: Object, default: null })
  raw!: Record<string, unknown> | null;

  @Prop({ type: Date, default: () => new Date() })
  lastFetchedAt!: Date;

  @Prop({ type: Date, default: null })
  lastSyncedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const ProviderProductSchema =
  SchemaFactory.createForClass(ProviderProduct);

ProviderProductSchema.index({ providerId: 1, externalId: 1 }, { unique: true });
ProviderProductSchema.index({ providerId: 1, categoryId: 1 });
