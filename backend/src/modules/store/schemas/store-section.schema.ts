import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type StoreSectionDocument = HydratedDocument<StoreSection>;

@Schema({
  collection: 'store_sections',
  timestamps: true,
})
export class StoreSection {
  @Prop({ type: String, required: true, trim: true })
  name!: string;

  @Prop({ type: String, default: '', trim: true })
  nameEn!: string;

  @Prop({ type: String, trim: true, lowercase: true })
  slug?: string;

  @Prop({ type: [String], default: [], index: true })
  previousSlugs!: string[];

  @Prop({ type: String, default: '', trim: true })
  description!: string;

  @Prop({ type: String, default: 'category', trim: true })
  icon!: string;

  @Prop({ type: Number, default: 0 })
  order!: number;

  @Prop({ type: Boolean, default: true, index: true })
  isActive!: boolean;

  @Prop({ type: Boolean, default: true, index: true })
  isVisible!: boolean;

  @Prop({ type: Boolean, default: false, index: true })
  isArchived!: boolean;

  @Prop({ type: String, default: '', trim: true })
  badgeText!: string;

  @Prop({ type: Number, default: 0 })
  popularityPct!: number;

  createdAt!: Date;
  updatedAt!: Date;
}

export const StoreSectionSchema = SchemaFactory.createForClass(StoreSection);
StoreSectionSchema.index({ isVisible: 1, isArchived: 1, order: 1, createdAt: 1 });
StoreSectionSchema.index(
  { slug: 1 },
  {
    unique: true,
    partialFilterExpression: { slug: { $type: 'string', $gt: '' } },
  },
);
