import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CustomerFavoriteDocument = HydratedDocument<CustomerFavorite>;

@Schema({
  collection: 'customer_favorites',
  timestamps: true,
})
export class CustomerFavorite {
  @Prop({
    type: Types.ObjectId,
    ref: 'Customer',
    required: true,
    index: true,
  })
  customerId!: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'StoreProduct',
    required: true,
    index: true,
  })
  productId!: Types.ObjectId;

  createdAt!: Date;
  updatedAt!: Date;
}

export const CustomerFavoriteSchema =
  SchemaFactory.createForClass(CustomerFavorite);
CustomerFavoriteSchema.index({ customerId: 1, productId: 1 }, { unique: true });
