import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type PendingRegistrationDocument =
  HydratedDocument<PendingRegistration>;

@Schema({
  collection: 'pending_customer_registrations',
  timestamps: true,
})
export class PendingRegistration {
  @Prop({
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true,
  })
  email!: string;

  @Prop({ type: String, required: true, trim: true })
  firstName!: string;

  @Prop({ type: String, required: true, trim: true })
  lastName!: string;

  @Prop({ type: String, required: true, lowercase: true, trim: true })
  username!: string;

  @Prop({ type: String, required: true })
  passwordHash!: string;

  @Prop({ type: String, default: 'مصر', trim: true })
  countryName!: string;

  @Prop({ type: String, required: true, trim: true })
  phone!: string;

  @Prop({ type: String, default: 'EGP', trim: true })
  currency!: string;

  @Prop({ type: String, default: '', trim: true })
  referralCode!: string;

  @Prop({ type: String, required: true })
  otpHash!: string;

  @Prop({ type: Date, required: true })
  expiresAt!: Date;

  @Prop({ type: Date, required: true })
  lastSentAt!: Date;

  @Prop({ type: Number, default: 0 })
  attempts!: number;

  createdAt!: Date;
  updatedAt!: Date;
}

export const PendingRegistrationSchema =
  SchemaFactory.createForClass(PendingRegistration);
