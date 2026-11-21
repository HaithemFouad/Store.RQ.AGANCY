import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CustomerDepositDocument = HydratedDocument<CustomerDeposit>;
export type CustomerDepositStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'cancelled';

@Schema({
  collection: 'customer_deposits',
  timestamps: true,
})
export class CustomerDeposit {
  @Prop({
    type: Types.ObjectId,
    ref: 'Customer',
    required: true,
    index: true,
  })
  customerId!: Types.ObjectId;

  @Prop({ type: Number, required: true, min: 0.01 })
  amount!: number;

  @Prop({ type: String, required: true, trim: true })
  paymentMethod!: string;

  @Prop({
    type: String,
    enum: ['pending', 'approved', 'rejected', 'cancelled'],
    default: 'pending',
    index: true,
  })
  status!: CustomerDepositStatus;

  @Prop({ type: String, default: '', trim: true })
  transactionReference!: string;

  @Prop({ type: String, default: null })
  receiptUrl!: string | null;

  @Prop({ type: String, default: null })
  reviewedBy!: string | null;

  @Prop({ type: Date, default: null })
  reviewedAt!: Date | null;

  @Prop({ type: String, default: null })
  rejectionReason!: string | null;

  @Prop({ type: String, default: '' })
  internalNotes!: string;

  createdAt!: Date;
  updatedAt!: Date;
}

export const CustomerDepositSchema =
  SchemaFactory.createForClass(CustomerDeposit);
CustomerDepositSchema.index({ customerId: 1, createdAt: -1 });
CustomerDepositSchema.index({ status: 1, createdAt: -1 });
