import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CustomerNotificationDocument =
  HydratedDocument<CustomerNotification>;

@Schema({
  collection: 'customer_notifications',
  timestamps: { createdAt: true, updatedAt: false },
})
export class CustomerNotification {
  @Prop({
    type: String,
    enum: ['customer', 'admin'],
    default: 'customer',
    index: true,
  })
  audience!: 'customer' | 'admin';

  @Prop({
    type: Types.ObjectId,
    ref: 'Customer',
    default: null,
    index: true,
  })
  customerId?: Types.ObjectId | null;

  @Prop({ type: String, default: null, index: true })
  orderId?: string | null;

  @Prop({ type: String, default: null })
  orderNumber?: string | null;

  @Prop({ type: String, required: true, trim: true })
  title!: string;

  @Prop({ type: String, required: true, trim: true })
  message!: string;

  @Prop({ type: String, default: 'order_status', trim: true })
  type!: string;

  @Prop({ type: String, default: null, index: true })
  dedupeKey?: string | null;

  @Prop({ type: Boolean, default: false })
  read!: boolean;

  createdAt!: Date;
}

export const CustomerNotificationSchema =
  SchemaFactory.createForClass(CustomerNotification);
CustomerNotificationSchema.index({ customerId: 1, createdAt: -1 });
CustomerNotificationSchema.index({ audience: 1, dedupeKey: 1, createdAt: -1 });
