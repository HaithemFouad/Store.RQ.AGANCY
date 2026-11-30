import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type AdminSessionDocument = HydratedDocument<AdminSession>;

@Schema({
  collection: 'admin_sessions',
  timestamps: true,
})
export class AdminSession {
  @Prop({
    type: Types.ObjectId,
    ref: 'Admin',
    required: true,
    index: true,
  })
  adminId!: Types.ObjectId;

  @Prop({ type: String, required: true, select: false })
  refreshTokenHash!: string;

  @Prop({ type: Boolean, default: true })
  rememberMe!: boolean;

  @Prop({ type: Date, required: true, index: true })
  expiresAt!: Date;

  @Prop({ type: Date, default: null, index: true })
  revokedAt!: Date | null;

  @Prop({ type: Date, required: true })
  lastUsedAt!: Date;

  @Prop({ type: String, default: '' })
  userAgent!: string;

  @Prop({ type: String, default: '' })
  ipAddress!: string;

  createdAt!: Date;
  updatedAt!: Date;
}

export const AdminSessionSchema = SchemaFactory.createForClass(AdminSession);
AdminSessionSchema.index({ adminId: 1, revokedAt: 1, expiresAt: 1 });
AdminSessionSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0, name: 'ttl_admin_sessions_expires' },
);
