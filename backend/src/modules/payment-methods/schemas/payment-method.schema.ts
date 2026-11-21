import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type PaymentMethodDocument = HydratedDocument<PaymentMethod>;

export type ReceiverIdentifierType =
  | 'ipa'
  | 'binance_uid'
  | 'address'
  | 'phone';

export interface ReceiverWalletSubdoc {
  id: string;
  title: string;
  accountValue: string;
  identifierType: ReceiverIdentifierType;
  status: 'active' | 'backup';
}

export interface PaymentMethodNoteSubdoc {
  id: string;
  title: string;
  content: string;
  style: 'info' | 'warning' | 'success' | 'important';
  position: 'top' | 'before_transfer' | 'before_form' | 'bottom';
  visible: boolean;
}

export interface PaymentBuilderFieldSubdoc {
  id: string;
  sectionId: 'section_1' | 'section_2';
  type:
    | 'short_text'
    | 'textarea'
    | 'amount'
    | 'phone'
    | 'reference_code'
    | 'receipt_image'
    | 'pdf_document'
    | 'dropdown'
    | 'checkbox';
  variableKey: string;
  label: string;
  helperText: string;
  required: boolean;
  width: '100%' | '50%' | '33%';
  allowedExtensions?: string[];
  maxFileSizeMb?: number;
  conditionalRule?: string;
}

export interface PaymentVerificationConfigSubdoc {
  providerType: 'binance_pay' | 'instapay' | 'manual';
  timeWindowMinutes: number;
  amountTolerancePct: number;
  autoApproveEnabled: boolean;
}

@Schema({
  collection: 'payment_methods',
  timestamps: true,
})
export class PaymentMethod {
  @Prop({ type: String, required: true, unique: true, trim: true, index: true })
  code!: string;

  @Prop({ type: String, required: true, trim: true })
  nameAr!: string;

  @Prop({ type: String, default: '', trim: true })
  nameEn!: string;

  @Prop({ type: String, default: '', trim: true })
  description!: string;

  @Prop({
    type: String,
    enum: ['local_wallet', 'bank_instapay', 'crypto', 'global_gateway'],
    default: 'local_wallet',
    index: true,
  })
  category!: 'local_wallet' | 'bank_instapay' | 'crypto' | 'global_gateway';

  @Prop({
    type: String,
    enum: ['EGP', 'USD', 'USDT'],
    default: 'EGP',
  })
  currency!: 'EGP' | 'USD' | 'USDT';

  @Prop({ type: Number, default: 1, min: 0.0001 })
  conversionRate!: number;

  @Prop({ type: Number, default: 50, min: 0 })
  minAmount!: number;

  @Prop({ type: Number, default: 10000, min: 0 })
  maxAmount!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  feePercentage!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  fixedFee!: number;

  @Prop({ type: String, default: '0% مجاني', trim: true })
  feeText!: string;

  @Prop({ type: String, default: 'فوري (1 - 5 دقائق)', trim: true })
  processingTimeLabel!: string;

  @Prop({ type: String, default: '', trim: true })
  badgeText!: string;

  @Prop({
    type: String,
    enum: ['gold', 'mint', 'purple', 'neutral'],
    default: 'neutral',
  })
  badgeTone!: 'gold' | 'mint' | 'purple' | 'neutral';

  @Prop({ type: String, default: 'payments', trim: true })
  icon!: string;

  @Prop({ type: String, default: null })
  imageUrl!: string | null;

  @Prop({ type: String, default: null })
  imageKey!: string | null;

  @Prop({ type: String, default: 'bg-primary-container/15 text-primary-container border-primary-container/30', trim: true })
  iconWrapperClass!: string;

  @Prop({ type: Boolean, default: false })
  featuredGradient!: boolean;

  @Prop({ type: Boolean, default: false, index: true })
  isActive!: boolean;

  @Prop({ type: Boolean, default: false, index: true })
  isArchived!: boolean;

  @Prop({ type: Date, default: null })
  archivedAt!: Date | null;

  @Prop({ type: Number, default: 0, index: true })
  displayOrder!: number;

  @Prop({ type: Boolean, default: true })
  receiptUploadEnabled!: boolean;

  @Prop({ type: String, default: 'v1.0', trim: true })
  versionLabel!: string;

  @Prop({ type: String, default: '', trim: true })
  warningText!: string;

  @Prop({ type: String, default: '', trim: true })
  alertNotice!: string;

  @Prop({ type: String, default: '', trim: true })
  smartRotationLimitText!: string;

  @Prop({ type: Array, default: [] })
  statsGrid!: Array<{
    label: string;
    value: string;
    valueTone?: 'default' | 'mint' | 'gold' | 'purple' | 'error';
  }>;

  @Prop({ type: Array, default: [] })
  notes!: PaymentMethodNoteSubdoc[];

  @Prop({ type: Array, default: [] })
  receiverWallets!: ReceiverWalletSubdoc[];

  @Prop({ type: Array, default: [] })
  fields!: PaymentBuilderFieldSubdoc[];

  @Prop({
    type: Object,
    default: () => ({
      providerType: 'manual',
      timeWindowMinutes: 60,
      amountTolerancePct: 0,
      autoApproveEnabled: false,
    }),
  })
  verificationConfig!: PaymentVerificationConfigSubdoc;

  createdAt!: Date;
  updatedAt!: Date;
}

export const PaymentMethodSchema = SchemaFactory.createForClass(PaymentMethod);
PaymentMethodSchema.index({ isArchived: 1, isActive: 1, displayOrder: 1 });
