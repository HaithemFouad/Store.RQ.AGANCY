import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

export type StoreCurrencyDocument = HydratedDocument<StoreCurrency>;
export type StoreCurrencySettingsDocument =
  HydratedDocument<StoreCurrencySettings>;
export type CurrencyRateHistoryDocument =
  HydratedDocument<CurrencyRateHistory>;

@Schema({
  collection: 'store_currencies',
  timestamps: true,
})
export class StoreCurrency {
  @Prop({
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
    index: true,
  })
  code!: string;

  @Prop({ type: String, required: true, trim: true })
  nameAr!: string;

  @Prop({ type: String, required: true, trim: true })
  nameEn!: string;

  @Prop({ type: String, required: true, trim: true })
  symbol!: string;

  @Prop({ type: String, default: '', trim: true })
  countryNameAr!: string;

  @Prop({ type: Number, required: true, min: 0, max: 4, default: 2 })
  decimals!: number;

  @Prop({ type: SchemaTypes.Decimal128, required: true })
  ratePerUsd!: Types.Decimal128;

  @Prop({ type: Boolean, default: true, index: true })
  isActive!: boolean;

  @Prop({ type: Number, default: 0, index: true })
  order!: number;

  @Prop({ type: String, default: null })
  updatedBy!: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const StoreCurrencySchema =
  SchemaFactory.createForClass(StoreCurrency);
StoreCurrencySchema.index({ isActive: 1, order: 1, code: 1 });

@Schema({
  collection: 'store_currency_settings',
  timestamps: true,
})
export class StoreCurrencySettings {
  @Prop({
    type: String,
    required: true,
    unique: true,
    default: 'default',
  })
  singletonKey!: string;

  @Prop({
    type: String,
    required: true,
    uppercase: true,
    trim: true,
    default: 'EGP',
  })
  storeCurrencyCode!: string;

  @Prop({ type: SchemaTypes.Decimal128, default: null })
  ratePerUsd!: Types.Decimal128 | null;

  @Prop({ type: Number, default: 2, min: 0, max: 4 })
  decimals!: number;

  @Prop({ type: String, default: null })
  updatedBy!: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const StoreCurrencySettingsSchema = SchemaFactory.createForClass(
  StoreCurrencySettings,
);

@Schema({
  collection: 'currency_rate_history',
  timestamps: true,
})
export class CurrencyRateHistory {
  @Prop({
    type: String,
    required: true,
    uppercase: true,
    trim: true,
    index: true,
  })
  code!: string;

  @Prop({
    type: String,
    enum: ['create', 'update_rate', 'toggle_active', 'update_store_rate'],
    required: true,
  })
  action!: 'create' | 'update_rate' | 'toggle_active' | 'update_store_rate';

  @Prop({ type: String, default: null })
  oldRatePerUsd!: string | null;

  @Prop({ type: String, required: true })
  newRatePerUsd!: string;

  @Prop({ type: Boolean, default: null })
  isActive!: boolean | null;

  @Prop({ type: String, default: null })
  adminId!: string | null;

  @Prop({ type: String, default: null })
  adminEmail!: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const CurrencyRateHistorySchema =
  SchemaFactory.createForClass(CurrencyRateHistory);
CurrencyRateHistorySchema.index({ code: 1, createdAt: -1 });
