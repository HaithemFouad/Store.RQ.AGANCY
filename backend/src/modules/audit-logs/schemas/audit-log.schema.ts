import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type AuditLogDocument = HydratedDocument<AuditLog>;

@Schema({
  collection: 'audit_logs',
  timestamps: { createdAt: true, updatedAt: false },
})
export class AuditLog {
  @Prop({ type: Types.ObjectId, ref: 'Admin', default: null, index: true })
  actorId!: Types.ObjectId | null;

  @Prop({ type: String, default: '' })
  actorEmail!: string;

  @Prop({ type: String, required: true, index: true })
  module!: string;

  @Prop({ type: String, required: true, index: true })
  action!: string;

  @Prop({ type: String, default: '' })
  entityId!: string;

  @Prop({ type: String, required: true })
  summary!: string;

  @Prop({ type: String, enum: ['success', 'failed'], required: true })
  result!: 'success' | 'failed';

  @Prop({ type: String, default: '' })
  ipAddress!: string;

  @Prop({ type: String, default: '' })
  userAgent!: string;

  createdAt!: Date;
}

export const AuditLogSchema = SchemaFactory.createForClass(AuditLog);
AuditLogSchema.index({ createdAt: -1 });
