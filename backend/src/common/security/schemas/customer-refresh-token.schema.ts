import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CustomerRefreshTokenDocument =
  HydratedDocument<CustomerRefreshToken>;

@Schema({
  collection: 'customer_refresh_tokens',
  timestamps: { createdAt: true, updatedAt: false },
})
export class CustomerRefreshToken {
  @Prop({ type: Types.ObjectId, ref: 'Customer', required: true, index: true })
  customerId!: Types.ObjectId;

  @Prop({ type: String, required: true, unique: true, index: true })
  tokenHash!: string;

  @Prop({ type: String, required: true, index: true })
  familyId!: string;

  @Prop({ type: Number, required: true, default: 0 })
  tokenVersion!: number;

  @Prop({ type: Date, required: true })
  expiresAt!: Date;

  @Prop({ type: Date, default: null })
  revokedAt?: Date | null;

  createdAt!: Date;
}

export const CustomerRefreshTokenSchema =
  SchemaFactory.createForClass(CustomerRefreshToken);
CustomerRefreshTokenSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0, name: 'ttl_customer_refresh_tokens' },
);
