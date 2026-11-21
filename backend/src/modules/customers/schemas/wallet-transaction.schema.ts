import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type WalletTransactionDocument = HydratedDocument<WalletTransaction>;

export type TransactionDirection = 'credit' | 'debit';
export type WalletTransactionType =
  | 'deposit'
  | 'withdrawal'
  | 'purchase'
  | 'refund'
  | 'adjustment';

@Schema({
  collection: 'wallet_transactions',
  timestamps: { createdAt: true, updatedAt: false },
})
export class WalletTransaction {
  @Prop({
    type: Types.ObjectId,
    ref: 'Customer',
    required: true,
    index: true,
  })
  customerId!: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'CustomerWallet',
    required: true,
    index: true,
  })
  walletId!: Types.ObjectId;

  @Prop({ type: String, enum: ['credit', 'debit'], required: true })
  direction!: TransactionDirection;

  @Prop({
    type: String,
    enum: ['deposit', 'withdrawal', 'purchase', 'refund', 'adjustment'],
    required: true,
    index: true,
  })
  type!: WalletTransactionType;

  @Prop({ type: Number, required: true, min: 0.01 })
  amount!: number;

  @Prop({ type: Number, required: true, min: 0 })
  balanceBefore!: number;

  @Prop({ type: Number, required: true, min: 0 })
  balanceAfter!: number;

  @Prop({ type: String, default: null, trim: true })
  referenceId!: string | null;

  @Prop({ type: String, default: null, trim: true })
  idempotencyKey!: string | null;

  @Prop({ type: String, default: '', trim: true })
  description!: string;

  @Prop({ type: String, default: 'system', trim: true })
  performedBy!: string;

  createdAt!: Date;
}

export const WalletTransactionSchema =
  SchemaFactory.createForClass(WalletTransaction);

WalletTransactionSchema.index({ customerId: 1, createdAt: -1 });
WalletTransactionSchema.index(
  { idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string', $gt: '' } },
  },
);
