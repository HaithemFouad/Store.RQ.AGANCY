import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CustomerWalletDocument = HydratedDocument<CustomerWallet>;
export type WalletStatus = 'active' | 'frozen';

@Schema({
  collection: 'customer_wallets',
  timestamps: true,
})
export class CustomerWallet {
  @Prop({
    type: Types.ObjectId,
    ref: 'Customer',
    required: true,
    unique: true,
    index: true,
  })
  customerId!: Types.ObjectId;

  @Prop({ type: Number, default: 0, min: 0 })
  balance!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  totalDeposits!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  totalWithdrawals!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  totalSpending!: number;

  @Prop({
    type: String,
    enum: ['active', 'frozen'],
    default: 'active',
    index: true,
  })
  status!: WalletStatus;

  @Prop({ type: Date, default: null })
  lastTransactionAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const CustomerWalletSchema =
  SchemaFactory.createForClass(CustomerWallet);
