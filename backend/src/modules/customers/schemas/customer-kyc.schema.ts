import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CustomerKycDocument = HydratedDocument<CustomerKyc>;
export type KycRequestStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'needs_resubmit';

@Schema({
  collection: 'customer_kyc_requests',
  timestamps: true,
})
export class CustomerKyc {
  @Prop({
    type: Types.ObjectId,
    ref: 'Customer',
    required: true,
    index: true,
  })
  customerId!: Types.ObjectId;

  @Prop({
    type: String,
    enum: ['national_id', 'passport', 'driver_license'],
    default: 'national_id',
  })
  docType!: 'national_id' | 'passport' | 'driver_license';

  @Prop({ type: String, required: true, trim: true })
  idNumber!: string;

  @Prop({ type: String, default: 'مصر', trim: true })
  country!: string;

  @Prop({
    type: String,
    enum: ['pending', 'approved', 'rejected', 'needs_resubmit'],
    default: 'pending',
    index: true,
  })
  status!: KycRequestStatus;

  @Prop({ type: String, default: null })
  reviewedBy!: string | null;

  @Prop({ type: Date, default: null })
  reviewedAt!: Date | null;

  @Prop({ type: String, default: null })
  rejectionReason!: string | null;

  @Prop({ type: String, default: null })
  frontImageUrl!: string | null;

  @Prop({ type: String, default: null })
  selfieImageUrl!: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const CustomerKycSchema = SchemaFactory.createForClass(CustomerKyc);
CustomerKycSchema.index({ customerId: 1, createdAt: -1 });
