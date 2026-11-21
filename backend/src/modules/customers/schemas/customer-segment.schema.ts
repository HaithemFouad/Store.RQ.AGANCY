import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import type { WholesaleDiscountItem } from './customer.schema';

export type CustomerSegmentDocument = HydratedDocument<CustomerSegment>;

@Schema({
  collection: 'customer_segments',
  timestamps: true,
})
export class CustomerSegment {
  @Prop({ type: String, required: true, trim: true })
  name!: string;

  @Prop({ type: String, default: '', trim: true })
  description!: string;

  @Prop({ type: String, enum: ['active', 'disabled'], default: 'active' })
  status!: 'active' | 'disabled';

  @Prop({
    type: String,
    enum: ['standard', 'api', 'wholesale', 'wholesale_api'],
    default: 'standard',
  })
  segmentType!: 'standard' | 'api' | 'wholesale' | 'wholesale_api';

  @Prop({ type: Boolean, default: false })
  enableApiAccess!: boolean;

  @Prop({ type: Number, default: 0, min: 0, max: 90 })
  defaultDiscountPercent!: number;

  @Prop({
    type: [
      {
        productId: { type: String, required: true },
        productName: { type: String, required: true },
        discountPercent: { type: Number, required: true, min: 0, max: 90 },
      },
    ],
    default: [],
  })
  productDiscounts!: WholesaleDiscountItem[];

  @Prop({ type: Number, default: 0, min: 0 })
  minSpending!: number;

  @Prop({ type: String, default: 'all' })
  statusFilter!: string;

  @Prop({ type: String, default: 'all' })
  roleFilter!: string;

  @Prop({ type: String, default: '' })
  criteria!: string;

  createdAt!: Date;
  updatedAt!: Date;
}

export const CustomerSegmentSchema =
  SchemaFactory.createForClass(CustomerSegment);
