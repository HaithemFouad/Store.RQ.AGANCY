import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import type { SecuritySeverity } from '../security-policy.config';

export type SecurityEventDocument = HydratedDocument<SecurityEvent>;

export type SecurityEventType =
  | 'input_rejection'
  | 'idor_attempt'
  | 'forbidden_admin_access'
  | 'state_transition_abuse'
  | 'ip_block'
  | 'admin_action';

@Schema({
  collection: 'security_events',
  timestamps: { createdAt: true, updatedAt: false },
})
export class SecurityEvent {
  @Prop({ type: String, required: true, index: true })
  type!: SecurityEventType;

  @Prop({
    type: String,
    enum: ['low', 'medium', 'high'],
    required: true,
    index: true,
  })
  severity!: SecuritySeverity;

  @Prop({ type: Types.ObjectId, default: null, index: true })
  userId?: Types.ObjectId | null;

  @Prop({ type: String, required: true, index: true })
  ip!: string;

  @Prop({ type: String, required: true })
  route!: string;

  @Prop({ type: String, default: 'GET' })
  method!: string;

  @Prop({ type: String, default: '' })
  field!: string;

  @Prop({ type: String, required: true, index: true })
  reasonCode!: string;

  @Prop({ type: String, default: '' })
  truncatedValue!: string;

  @Prop({ type: Date, default: Date.now })
  createdAt!: Date;
}

export const SecurityEventSchema = SchemaFactory.createForClass(SecurityEvent);
SecurityEventSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 90 * 24 * 60 * 60, name: 'ttl_security_events_90d' },
);
SecurityEventSchema.index({ userId: 1, createdAt: -1 });
SecurityEventSchema.index({ ip: 1, createdAt: -1 });
