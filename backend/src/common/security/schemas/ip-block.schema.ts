import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type SecurityIpBlockDocument = HydratedDocument<SecurityIpBlock>;

@Schema({
  collection: 'security_ip_blocks',
  timestamps: true,
})
export class SecurityIpBlock {
  @Prop({ type: String, required: true, unique: true, index: true })
  ip!: string;

  @Prop({ type: Number, default: 0 })
  strikes!: number;

  @Prop({ type: Number, default: 0 })
  blockLevel!: number;

  @Prop({ type: Date, default: null, index: true })
  blockedUntil?: Date | null;

  @Prop({ type: Date, default: Date.now })
  windowStartedAt!: Date;

  @Prop({ type: Date, default: Date.now })
  lastEventAt!: Date;

  @Prop({ type: String, default: '' })
  lastReasonCode!: string;
}

export const SecurityIpBlockSchema =
  SchemaFactory.createForClass(SecurityIpBlock);
