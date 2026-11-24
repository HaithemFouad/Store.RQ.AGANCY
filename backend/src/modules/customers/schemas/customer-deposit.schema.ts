import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import type {
  DepositRequestStatus,
  DepositStatusHistoryEntry,
} from '../deposit-state-machine';

export type CustomerDepositDocument = HydratedDocument<CustomerDeposit>;
export type CustomerDepositStatus = DepositRequestStatus;

@Schema({
  collection: 'customer_deposits',
  timestamps: true,
})
export class CustomerDeposit {
  @Prop({
    type: String,
    unique: true,
    sparse: true,
    index: true,
    trim: true,
    match: /^\d{6}$/,
  })
  depositNumber?: string;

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

  @Prop({ type: String, default: '', trim: true })
  senderNumber!: string;

  @Prop({
    type: String,
    enum: [
      'pending',
      'under_review',
      'confirmed',
      'approved',
      'expired',
      'cancelled',
      'rejected',
    ],
    default: 'pending',
    index: true,
  })
  status!: CustomerDepositStatus;

  @Prop({ type: Date, default: null })
  expiresAt?: Date | null;

  @Prop({ type: Date, default: null })
  confirmedAt?: Date | null;

  @Prop({ type: String, default: '', trim: true })
  transactionReference!: string;

  @Prop({ type: String, default: null })
  receiptUrl!: string | null;

  @Prop({ type: Date, default: null })
  receiptUploadedAt?: Date | null;

  @Prop({ type: String, default: null })
  ocrText?: string | null;

  @Prop({ type: Number, default: null })
  ocrConfidence?: number | null;

  @Prop({
    type: String,
    enum: ['pending', 'completed', 'failed', 'not_applicable'],
    default: 'not_applicable',
  })
  ocrStatus?: 'pending' | 'completed' | 'failed' | 'not_applicable';

  @Prop({ type: String, default: null })
  receiptSha256?: string | null;

  @Prop({ type: String, default: null })
  reviewedBy!: string | null;

  @Prop({ type: Date, default: null })
  reviewedAt!: Date | null;

  @Prop({ type: String, default: null })
  reviewNote?: string | null;

  @Prop({ type: String, default: null })
  rejectionReason!: string | null;

  @Prop({ type: String, default: '' })
  internalNotes!: string;

  @Prop({ type: Types.ObjectId, default: null })
  walletTransactionId?: Types.ObjectId | null;

  @Prop({ type: Boolean, default: false })
  lateMatch?: boolean;

  @Prop({
    type: [
      {
        from: { type: String, default: null },
        to: { type: String, required: true },
        actor: { type: String, required: true },
        at: { type: Date, required: true },
        note: { type: String },
      },
    ],
    default: [],
  })
  statusHistory!: DepositStatusHistoryEntry[];

  createdAt!: Date;
  updatedAt!: Date;
}

export const CustomerDepositSchema =
  SchemaFactory.createForClass(CustomerDeposit);

CustomerDepositSchema.index({ customerId: 1, createdAt: -1 });
CustomerDepositSchema.index({ status: 1, createdAt: -1 });
CustomerDepositSchema.index({ status: 1, expiresAt: 1 });
CustomerDepositSchema.index(
  { customerId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['pending', 'under_review'] },
    },
    name: 'uniq_active_deposit_per_customer',
  },
);
CustomerDepositSchema.index(
  { walletTransactionId: 1 },
  { unique: true, sparse: true, name: 'uniq_deposit_wallet_tx_id' },
);
