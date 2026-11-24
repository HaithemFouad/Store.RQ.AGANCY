import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type CustomerDocument = HydratedDocument<Customer>;

export type CustomerStatus = 'active' | 'restricted' | 'suspended' | 'banned';
export type CustomerRole = 'CUSTOMER' | 'WHOLESALE' | 'VIP';
export type CustomerTier = string;

export interface CustomerNoteItem {
  id: string;
  content: string;
  author: string;
  createdAt: string;
}

export interface CustomerRestrictionItem {
  id: string;
  type: 'orders' | 'wallet' | 'deposits' | 'promotions' | 'login';
  reason: string;
  active: boolean;
  createdAt: string;
  createdBy: string;
}

export interface WholesaleDiscountItem {
  productId: string;
  productName: string;
  discountPercent: number;
}

@Schema({
  collection: 'customers',
  timestamps: true,
})
export class Customer {
  @Prop({
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
    index: true,
  })
  customerCode!: string;

  @Prop({ type: String, required: true, trim: true })
  displayName!: string;

  @Prop({ type: String, default: '', trim: true })
  firstName!: string;

  @Prop({ type: String, default: '', trim: true })
  lastName!: string;

  @Prop({ type: String, default: '', trim: true })
  avatarUrl!: string;

  @Prop({
    type: String,
    lowercase: true,
    trim: true,
    sparse: true,
    unique: true,
  })
  username?: string;

  @Prop({ type: String, default: null, select: false })
  passwordHash?: string | null;

  @Prop({ type: Boolean, default: false })
  emailVerified!: boolean;

  @Prop({ type: String, default: null, trim: true })
  googleId?: string | null;

  @Prop({
    type: String,
    enum: ['local', 'google', 'both'],
    default: 'local',
  })
  authProvider!: 'local' | 'google' | 'both';

  @Prop({ type: String, default: '', trim: true })
  countryName!: string;

  @Prop({ type: String, default: '', trim: true })
  referralCode!: string;

  @Prop({
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true,
  })
  email!: string;

  @Prop({ type: String, default: '', trim: true, index: true })
  phone!: string;

  @Prop({
    type: String,
    enum: ['active', 'restricted', 'suspended', 'banned'],
    default: 'active',
    index: true,
  })
  status!: CustomerStatus;

  @Prop({
    type: String,
    enum: ['CUSTOMER', 'WHOLESALE', 'VIP'],
    default: 'CUSTOMER',
    index: true,
  })
  role!: CustomerRole;

  @Prop({
    type: String,
    default: '',
    trim: true,
    index: true,
  })
  tier!: string;

  @Prop({ type: String, default: 'EGP', trim: true })
  currency!: string;

  @Prop({ type: String, default: null, uppercase: true, trim: true })
  secondaryCurrency?: string | null;

  @Prop({ type: Boolean, default: false, index: true })
  kycVerified!: boolean;

  @Prop({ type: Date, default: null, index: true })
  securityBanUntil?: Date | null;

  @Prop({ type: Boolean, default: false })
  securityBanPermanent?: boolean;

  @Prop({ type: String, default: null })
  securityBanReason?: string | null;

  @Prop({ type: String, default: null })
  securityBanEndpoint?: string | null;

  @Prop({ type: Date, default: null })
  securityBanAt?: Date | null;

  @Prop({ type: Number, default: 0 })
  securityBanCount?: number;

  @Prop({ type: Number, default: 0 })
  tokenVersion!: number;

  @Prop({ type: Number, default: 0 })
  securityStrikes!: number;

  @Prop({ type: Number, default: 0 })
  securityLowStrikes!: number;

  @Prop({ type: Date, default: null })
  securityStrikesUpdatedAt?: Date | null;

  @Prop({ type: Date, default: null, index: true })
  lockedUntil?: Date | null;

  @Prop({ type: [Date], default: [] })
  highSeverityTimestamps!: Date[];

  @Prop({ type: Number, default: 0, min: 0, max: 90 })
  wholesaleDiscountPercent!: number;

  @Prop({ type: [String], default: [] })
  tags!: string[];

  @Prop({ type: [String], default: [] })
  segmentIds!: string[];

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
  customProductDiscounts!: WholesaleDiscountItem[];

  @Prop({
    type: [
      {
        id: { type: String, required: true },
        content: { type: String, required: true },
        author: { type: String, required: true },
        createdAt: { type: String, required: true },
      },
    ],
    default: [],
  })
  notes!: CustomerNoteItem[];

  @Prop({
    type: [
      {
        id: { type: String, required: true },
        type: {
          type: String,
          enum: ['orders', 'wallet', 'deposits', 'promotions', 'login'],
          required: true,
        },
        reason: { type: String, required: true },
        active: { type: Boolean, default: true },
        createdAt: { type: String, required: true },
        createdBy: { type: String, required: true },
      },
    ],
    default: [],
  })
  restrictions!: CustomerRestrictionItem[];

  @Prop({
    type: {
      apiEnabled: { type: Boolean, default: false },
      maskedApiToken: { type: String, default: null },
      apiTokenHash: { type: String, default: null, select: false },
      apiTokenEncrypted: { type: String, default: null, select: false },
      allowedIps: { type: String, default: '' },
      webhookUrl: { type: String, default: '' },
      allowAllIps: { type: Boolean, default: false },
      lastUpdatedAt: { type: String, default: null },
    },
    default: () => ({
      apiEnabled: false,
      maskedApiToken: null,
      apiTokenHash: null,
      apiTokenEncrypted: null,
      allowedIps: '',
      webhookUrl: '',
      allowAllIps: false,
      lastUpdatedAt: null,
    }),
  })
  apiSettings!: {
    apiEnabled: boolean;
    maskedApiToken: string | null;
    apiTokenHash?: string | null;
    apiTokenEncrypted?: string | null;
    allowedIps: string;
    webhookUrl: string;
    allowAllIps: boolean;
    lastUpdatedAt?: string | null;
  };

  @Prop({ type: Date, default: null })
  lastLoginAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const CustomerSchema = SchemaFactory.createForClass(Customer);
CustomerSchema.index({ status: 1, role: 1, tier: 1 });
CustomerSchema.index({ createdAt: -1 });
CustomerSchema.index(
  { googleId: 1 },
  {
    unique: true,
    partialFilterExpression: { googleId: { $type: 'string', $gt: '' } },
  },
);
