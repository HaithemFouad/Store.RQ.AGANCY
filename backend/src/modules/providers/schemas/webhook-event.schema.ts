import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type WebhookEventDocument = HydratedDocument<WebhookEvent>;

@Schema({
  collection: 'webhook_events',
  timestamps: { createdAt: true, updatedAt: false },
})
export class WebhookEvent {
  @Prop({
    type: Types.ObjectId,
    ref: 'ServiceProvider',
    required: true,
    index: true,
  })
  providerId!: Types.ObjectId;

  @Prop({ type: String, required: true })
  method!: string;

  @Prop({ type: String, required: true })
  path!: string;

  @Prop({ type: Object, default: () => ({}) })
  query!: Record<string, unknown>;

  @Prop({ type: Object, default: () => ({}) })
  headers!: Record<string, unknown>;

  @Prop({ type: String, default: '' })
  rawBody!: string;

  @Prop({ type: String, default: '' })
  contentType!: string;

  @Prop({ type: String, default: '' })
  sourceIp!: string;

  @Prop({ type: [String], default: [] })
  detectedKeys!: string[];

  @Prop({ type: [String], default: [] })
  detectedOrderIds!: string[];

  @Prop({ type: [String], default: [] })
  detectedOrderUuids!: string[];

  @Prop({ type: String, default: 'ignored_no_match' })
  processingResult!: string;

  @Prop({ type: String, default: undefined })
  eventId?: string;

  createdAt!: Date;
}

export const WebhookEventSchema = SchemaFactory.createForClass(WebhookEvent);
WebhookEventSchema.index({ providerId: 1, createdAt: -1 });
WebhookEventSchema.index(
  { providerId: 1, eventId: 1 },
  {
    unique: true,
    partialFilterExpression: { eventId: { $type: 'string' } },
  },
);
WebhookEventSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 30 * 24 * 60 * 60 },
);
