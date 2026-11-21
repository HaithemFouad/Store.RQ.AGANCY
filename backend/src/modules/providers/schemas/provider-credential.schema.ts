import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ProviderCredentialDocument = HydratedDocument<ProviderCredential>;

export interface ProviderSecretPayload {
  apiToken?: string;
  apiKey?: string;
  apiSecret?: string;
  webhookSecret?: string;
}

@Schema({
  collection: 'provider_credentials',
  timestamps: true,
})
export class ProviderCredential {
  @Prop({
    type: Types.ObjectId,
    ref: 'ServiceProvider',
    required: true,
    unique: true,
    index: true,
  })
  providerId!: Types.ObjectId;

  @Prop({ type: String, required: true, select: false })
  encryptedPayload!: string;

  @Prop({ type: String, required: true, select: false })
  iv!: string;

  @Prop({ type: String, required: true, select: false })
  authTag!: string;

  @Prop({ type: Number, default: 1 })
  keyVersion!: number;

  @Prop({ type: Boolean, default: false })
  tokenConfigured!: boolean;

  @Prop({ type: String, default: null })
  maskedToken!: string | null;

  @Prop({ type: Boolean, default: false })
  hasApiKey!: boolean;

  @Prop({ type: Boolean, default: false })
  hasApiSecret!: boolean;

  @Prop({ type: Boolean, default: false })
  hasWebhookSecret!: boolean;

  @Prop({ type: Types.ObjectId, ref: 'Admin', default: null })
  updatedByAdminId!: Types.ObjectId | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const ProviderCredentialSchema =
  SchemaFactory.createForClass(ProviderCredential);
