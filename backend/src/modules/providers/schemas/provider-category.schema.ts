import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ProviderCategoryDocument = HydratedDocument<ProviderCategory>;

@Schema({
  collection: 'provider_categories',
  timestamps: true,
})
export class ProviderCategory {
  @Prop({
    type: Types.ObjectId,
    ref: 'ServiceProvider',
    required: true,
    index: true,
  })
  providerId!: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  externalCategoryId!: string;

  @Prop({ type: String, required: true, trim: true })
  name!: string;

  @Prop({ type: Number, default: 0, min: 0 })
  productCount!: number;

  @Prop({ type: Boolean, default: false })
  isDefault!: boolean;

  @Prop({ type: Date, default: () => new Date() })
  lastFetchedAt!: Date;

  createdAt!: Date;
  updatedAt!: Date;
}

export const ProviderCategorySchema =
  SchemaFactory.createForClass(ProviderCategory);

ProviderCategorySchema.index(
  { providerId: 1, externalCategoryId: 1 },
  { unique: true },
);
