import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CustomerOrderDocument = HydratedDocument<CustomerOrder>;

export type CustomerOrderStatus =
  | 'pending_review'
  | 'processing'
  | 'completed'
  | 'rejected'
  | 'failed'
  | 'cancelled'
  | 'refunded';

@Schema({
  collection: 'customer_orders',
  timestamps: true,
})
export class CustomerOrder {
  @Prop({ type: String, required: true, unique: true, trim: true, index: true })
  orderNumber!: string;

  @Prop({
    type: Types.ObjectId,
    ref: 'Customer',
    required: true,
    index: true,
  })
  customerId!: Types.ObjectId;

  @Prop({
    type: {
      customerCode: { type: String, required: true },
      displayName: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, default: '' },
      tier: { type: String, default: '' },
    },
    required: true,
  })
  customerSnapshot!: {
    customerCode: string;
    displayName: string;
    email: string;
    phone: string;
    tier: string;
  };

  @Prop({ type: String, required: true, trim: true, index: true })
  productId!: string;

  @Prop({ type: String, required: true, trim: true })
  productName!: string;

  @Prop({ type: String, default: 'عام', trim: true })
  category!: string;

  @Prop({ type: String, default: '', trim: true })
  packageName!: string;

  @Prop({ type: Number, default: 1, min: 1 })
  quantity!: number;

  @Prop({ type: Number, required: true, min: 0 })
  originalPrice!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  discount!: number;

  @Prop({ type: Number, required: true, min: 0 })
  finalPrice!: number;

  @Prop({ type: String, default: 'EGP', trim: true })
  currency!: string;

  @Prop({ type: String, default: 'wallet', trim: true })
  paymentMethod!: string;

  @Prop({
    type: String,
    enum: ['paid', 'unpaid', 'refunded'],
    default: 'paid',
  })
  paymentStatus!: 'paid' | 'unpaid' | 'refunded';

  @Prop({
    type: String,
    enum: [
      'pending_review',
      'processing',
      'completed',
      'rejected',
      'failed',
      'cancelled',
      'refunded',
    ],
    default: 'pending_review',
    index: true,
  })
  status!: CustomerOrderStatus;

  @Prop({
    type: String,
    enum: ['manual', 'automatic'],
    default: 'manual',
  })
  fulfillmentMethod!: 'manual' | 'automatic';

  // Optional financial cost tracking (estimated vs confirmed after provider execution)
  @Prop({ type: String, default: null, trim: true })
  providerCostAmount!: string | null;

  @Prop({ type: String, default: null, trim: true })
  providerCurrency!: string | null;

  @Prop({ type: Number, default: null, min: 0 })
  storeCostEgp!: number | null;

  @Prop({ type: String, default: null, trim: true })
  exchangeRateUsed!: string | null;

  @Prop({
    type: String,
    enum: ['estimated', 'confirmed', 'untracked'],
    default: 'untracked',
  })
  costStatus!: 'estimated' | 'confirmed' | 'untracked';

  @Prop({ type: Number, default: null })
  netProfitEgp!: number | null;

  @Prop({ type: String, default: null, trim: true })
  pricingTypeUsed!: string | null;

  @Prop({ type: [String], default: [] })
  notes!: string[];

  createdAt!: Date;
  updatedAt!: Date;
}

export const CustomerOrderSchema = SchemaFactory.createForClass(CustomerOrder);
CustomerOrderSchema.index({ customerId: 1, createdAt: -1 });
CustomerOrderSchema.index({ status: 1, createdAt: -1 });
