import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ProductChangeHistoryDocument =
  HydratedDocument<ProductChangeHistory>;

export type ProductChangeType = 'price_change' | 'availability_change';

@Schema({
  collection: 'product_change_histories',
  timestamps: false,
})
export class ProductChangeHistory {
  @Prop({
    type: Types.ObjectId,
    ref: 'ServiceProvider',
    required: true,
    index: true,
  })
  providerId!: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  providerName!: string;

  @Prop({ type: String, default: null, index: true })
  productId!: string | null;

  @Prop({
    type: Types.ObjectId,
    ref: 'ProviderProduct',
    required: true,
    index: true,
  })
  providerProductId!: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  productName!: string;

  @Prop({
    type: String,
    enum: ['price_change', 'availability_change'],
    required: true,
    index: true,
  })
  changeType!: ProductChangeType;

  @Prop({ type: Number, default: null })
  oldPrice!: number | null;

  @Prop({ type: Number, default: null })
  newPrice!: number | null;

  @Prop({ type: Number, default: null })
  profitMarginPct!: number | null;

  @Prop({ type: Number, default: null })
  oldSellPrice!: number | null;

  @Prop({ type: Number, default: null })
  newSellPrice!: number | null;

  @Prop({ type: String, default: null })
  oldAvailability!: string | null;

  @Prop({ type: String, default: null })
  newAvailability!: string | null;

  @Prop({ type: Date, default: () => new Date(), index: true })
  changedAt!: Date;
}

export const ProductChangeHistorySchema =
  SchemaFactory.createForClass(ProductChangeHistory);

ProductChangeHistorySchema.index({ providerId: 1, changedAt: -1 });
ProductChangeHistorySchema.index({ changedAt: -1 });
