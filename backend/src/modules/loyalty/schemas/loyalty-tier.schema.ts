import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type LoyaltyTierDocument = HydratedDocument<LoyaltyTier>;

@Schema({
  collection: 'loyalty_tiers',
  timestamps: true,
})
export class LoyaltyTier {
  @Prop({ type: String, required: true, trim: true })
  nameAr!: string;

  @Prop({ type: String, default: '', trim: true })
  nameEn!: string;

  @Prop({ type: Number, required: true, unique: true, min: 0 })
  minSpendingUsd!: number;

  @Prop({ type: Number, default: 0, min: 0, max: 50 })
  extraDiscountPct!: number;

  @Prop({ type: Number, default: 0, min: 0, max: 25 })
  walletCashbackPct!: number;

  @Prop({ type: String, default: '', trim: true })
  executionSpeed!: string;

  @Prop({ type: String, default: '', trim: true })
  supportTier!: string;

  @Prop({ type: String, default: 'verified', trim: true })
  icon!: string;

  @Prop({ type: Boolean, default: true, index: true })
  isActive!: boolean;

  createdAt!: Date;
  updatedAt!: Date;
}

export const LoyaltyTierSchema = SchemaFactory.createForClass(LoyaltyTier);
