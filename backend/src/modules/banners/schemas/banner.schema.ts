import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type BannerDocument = HydratedDocument<Banner>;

@Schema({
  collection: 'store_banners',
  timestamps: true,
})
export class Banner {
  @Prop({ type: String, required: true, trim: true })
  imageDesktopUrl!: string;

  @Prop({ type: String, default: '', trim: true })
  imageMobileUrl!: string;

  @Prop({ type: String, default: '', trim: true, maxlength: 200 })
  altText!: string;

  @Prop({ type: String, default: '', trim: true, maxlength: 2048 })
  linkUrl!: string;

  @Prop({ type: Number, default: 0, index: true })
  order!: number;

  @Prop({ type: Boolean, default: true, index: true })
  isActive!: boolean;

  createdAt!: Date;
  updatedAt!: Date;
}

export const BannerSchema = SchemaFactory.createForClass(Banner);
BannerSchema.index({ isActive: 1, order: 1, createdAt: 1 });
