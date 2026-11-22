import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type RewardCampaignDocument = HydratedDocument<RewardCampaign>;

export type RewardType = 'cashback' | 'deposit_bonus' | 'points_multiplier';

@Schema({
  collection: 'reward_campaigns',
  timestamps: true,
})
export class RewardCampaign {
  @Prop({ type: String, required: true, trim: true })
  title!: string;

  @Prop({ type: String, default: '', trim: true })
  description!: string;

  @Prop({
    type: Types.ObjectId,
    ref: 'LoyaltyTier',
    default: null,
    index: true,
  })
  targetTier!: Types.ObjectId | null;

  @Prop({
    type: String,
    enum: ['cashback', 'deposit_bonus', 'points_multiplier'],
    required: true,
  })
  rewardType!: RewardType;

  @Prop({ type: Number, required: true, min: 0.0001 })
  rewardValue!: number;

  @Prop({ type: Boolean, default: true, index: true })
  isActive!: boolean;

  @Prop({ type: Number, default: 0, min: 0 })
  claimsCount!: number;

  createdAt!: Date;
  updatedAt!: Date;
}

export const RewardCampaignSchema =
  SchemaFactory.createForClass(RewardCampaign);
RewardCampaignSchema.index({ createdAt: -1 });
