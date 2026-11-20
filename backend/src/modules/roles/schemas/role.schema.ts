import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type RoleDocument = HydratedDocument<Role>;

@Schema({
  collection: 'roles',
  timestamps: true,
})
export class Role {
  @Prop({
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true,
  })
  code!: string;

  @Prop({ type: String, required: true, trim: true })
  nameAr!: string;

  @Prop({ type: String, trim: true })
  nameEn?: string;

  @Prop({ type: String, default: '' })
  description!: string;

  @Prop({
    type: String,
    enum: ['active', 'inactive', 'suspended'],
    default: 'active',
  })
  status!: 'active' | 'inactive' | 'suspended';

  @Prop({ type: [String], default: [] })
  permissionIds!: string[];

  createdAt!: Date;
  updatedAt!: Date;
}

export const RoleSchema = SchemaFactory.createForClass(Role);
