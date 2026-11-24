import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type CbeReferenceRateDocument = HydratedDocument<CbeReferenceRate>;

export type CbeRateStatus = 'ok' | 'stale' | 'failed' | 'not_configured';

@Schema({
  collection: 'cbe_reference_rates',
  timestamps: true,
})
export class CbeReferenceRate {
  @Prop({
    type: String,
    required: true,
    unique: true,
    default: 'USD_EGP',
    trim: true,
  })
  singletonKey!: string;

  @Prop({ type: String, default: null, trim: true })
  rate!: string | null;

  @Prop({ type: String, default: 'buy', trim: true })
  rateType!: string;

  @Prop({ type: String, default: null, trim: true })
  rateDate!: string | null;

  @Prop({ type: String, default: 'AllRatesToday (CBE)', trim: true })
  source!: string;

  @Prop({ type: Date, default: null })
  fetchedAt!: Date | null;

  @Prop({ type: String, default: null, trim: true })
  previousRate!: string | null;

  @Prop({
    type: String,
    enum: ['ok', 'stale', 'failed', 'not_configured'],
    default: 'stale',
  })
  status!: CbeRateStatus;

  @Prop({ type: String, default: null, trim: true })
  lastWarning!: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const CbeReferenceRateSchema =
  SchemaFactory.createForClass(CbeReferenceRate);
