import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomUUID } from 'crypto';
import * as fs from 'fs/promises';
import { Model, Types } from 'mongoose';
import { trustFilter } from '../../common/utils/trusted-filter.util';
import * as path from 'path';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  CreatePaymentMethodDto,
  ReorderPaymentMethodsDto,
  TogglePaymentMethodStatusDto,
  UpdatePaymentMethodDto,
} from './dto/payment-method.dto';
import {
  mimeFromImageKey,
  sanitizeAndReencodePaymentMethodImage,
  sanitizeImageKey,
} from './payment-method-image.util';
import {
  PaymentMethod,
  type PaymentMethodDocument,
} from './schemas/payment-method.schema';

interface RequestContextMeta {
  actorId?: string;
  actorEmail?: string;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class PaymentMethodsService {
  private readonly storageDir = path.resolve(
    process.cwd(),
    'storage',
    'payment-methods',
  );

  constructor(
    @InjectModel(PaymentMethod.name)
    private readonly paymentMethodModel: Model<PaymentMethodDocument>,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  private serializeAdmin(doc: PaymentMethodDocument) {
    return {
      id: doc._id.toString(),
      code: doc.code,
      nameAr: doc.nameAr,
      nameEn: doc.nameEn || '',
      description: doc.description || '',
      category: doc.category,
      currency: doc.currency || 'EGP',
      conversionRate: doc.conversionRate ?? 1,
      minAmount: doc.minAmount ?? 0,
      maxAmount: doc.maxAmount ?? 0,
      feePercentage: doc.feePercentage ?? 0,
      fixedFee: doc.fixedFee ?? 0,
      feeText: doc.feeText || '0% مجاني',
      processingTimeLabel: doc.processingTimeLabel || 'فوري (1 - 5 دقائق)',
      badgeText: doc.badgeText || undefined,
      badgeTone: doc.badgeTone || 'neutral',
      icon: doc.icon || 'payments',
      imageUrl: doc.imageUrl ?? null,
      imageKey: doc.imageKey ?? null,
      iconWrapperClass:
        doc.iconWrapperClass ||
        'bg-primary-container/15 text-primary-container border-primary-container/30',
      featuredGradient: Boolean(doc.featuredGradient),
      isActive: Boolean(doc.isActive),
      isArchived: Boolean(doc.isArchived),
      archivedAt: doc.archivedAt ?? null,
      displayOrder: doc.displayOrder ?? 0,
      receiptUploadEnabled: doc.receiptUploadEnabled ?? true,
      versionLabel: doc.versionLabel || 'v1.0',
      lastModifiedText: doc.updatedAt
        ? new Date(doc.updatedAt).toLocaleDateString('ar-EG')
        : 'الآن',
      minLimitText: `${(doc.minAmount ?? 0).toLocaleString('en-US')} ${doc.currency || 'EGP'}`,
      maxLimitText: `${(doc.maxAmount ?? 0).toLocaleString('en-US')} ${doc.currency || 'EGP'}`,
      warningText: doc.warningText || undefined,
      alertNotice: doc.alertNotice || '',
      smartRotationLimitText: doc.smartRotationLimitText || '',
      statsGrid: Array.isArray(doc.statsGrid) ? doc.statsGrid : [],
      notes: Array.isArray(doc.notes) ? doc.notes : [],
      receiverWallets: Array.isArray(doc.receiverWallets)
        ? doc.receiverWallets
        : [],
      fields: Array.isArray(doc.fields) ? doc.fields : [],
      verificationConfig: doc.verificationConfig ?? {
        providerType: 'manual',
        timeWindowMinutes: 60,
        amountTolerancePct: 0,
        autoApproveEnabled: false,
      },
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  /**
   * Customer-facing projection: strips verificationConfig, isArchived, archivedAt,
   * inactive/backup wallets (only active receiver wallets are exposed), and hidden notes.
   */
  private serializeCustomer(doc: PaymentMethodDocument) {
    const activeWallets = (doc.receiverWallets ?? []).filter(
      (w) => w.status === 'active',
    );
    const visibleNotes = (doc.notes ?? []).filter((n) => n.visible !== false);

    return {
      id: doc._id.toString(),
      slug: doc.code,
      name: doc.nameAr,
      subtitle: doc.nameEn || '',
      description: doc.description || '',
      category: doc.category,
      icon: doc.icon || 'payments',
      imageUrl: doc.imageKey
        ? `/api/v1/payment-methods/image/${encodeURIComponent(doc.imageKey)}`
        : null,
      accentColorClass: doc.iconWrapperClass || '',
      badgeText: doc.badgeText || undefined,
      badgeTone: doc.badgeTone || 'neutral',
      displayOrder: doc.displayOrder ?? 0,
      receiptUploadEnabled: doc.receiptUploadEnabled ?? true,
      financialSettings: {
        paymentCurrency: doc.currency || 'EGP',
        conversionRateToStore: doc.conversionRate ?? 1,
        minAmount: doc.minAmount ?? 0,
        maxAmount: doc.maxAmount ?? 0,
        feePercentage: doc.feePercentage ?? 0,
        fixedFee: doc.fixedFee ?? 0,
        processingTimeLabel: doc.processingTimeLabel || 'فوري (1 - 5 دقائق)',
        speedOrFeeTag: doc.feeText || '',
      },
      receiverWallets: activeWallets.map((w) => ({
        id: w.id,
        title: w.title,
        accountValue: w.accountValue,
        identifierType: w.identifierType || 'phone',
      })),
      notes: visibleNotes,
      fields: Array.isArray(doc.fields) ? doc.fields : [],
    };
  }

  async listAdmin(includeArchived = false) {
    const filter = includeArchived ? {} : { isArchived: false };
    const docs = await this.paymentMethodModel
      .find(filter)
      .sort({ displayOrder: 1, createdAt: 1 })
      .exec();
    return docs.map((d) => this.serializeAdmin(d));
  }

  async getAdminById(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('وسيلة الدفع غير موجودة.');
    }
    const doc = await this.paymentMethodModel.findById(id).exec();
    if (!doc) {
      throw new NotFoundException('وسيلة الدفع غير موجودة.');
    }
    return this.serializeAdmin(doc);
  }

  async create(dto: CreatePaymentMethodDto, meta: RequestContextMeta) {
    const normalizedCode = dto.code.trim().toLowerCase();
    const existing = await this.paymentMethodModel
      .findOne({ code: normalizedCode })
      .exec();
    if (existing) {
      throw new ConflictException('كود وسيلة الدفع مستخدم بالفعل.');
    }

    const minAmount = dto.minAmount ?? 50;
    const maxAmount = dto.maxAmount ?? 10000;
    if (maxAmount < minAmount) {
      throw new BadRequestException('الحد الأقصى يجب أن يكون أكبر من أو يساوي الحد الأدنى.');
    }

    const maxOrderDoc = await this.paymentMethodModel
      .findOne()
      .sort({ displayOrder: -1 })
      .select('displayOrder')
      .exec();
    const nextOrder = dto.displayOrder ?? (maxOrderDoc?.displayOrder ?? 0) + 1;

    const created = await this.paymentMethodModel.create({
      code: normalizedCode,
      nameAr: dto.nameAr.trim(),
      nameEn: dto.nameEn?.trim() ?? '',
      description: dto.description?.trim() ?? '',
      category: dto.category,
      currency: dto.currency ?? 'EGP',
      conversionRate: dto.conversionRate ?? 1,
      minAmount,
      maxAmount,
      feePercentage: dto.feePercentage ?? 0,
      fixedFee: dto.fixedFee ?? 0,
      feeText: dto.feeText?.trim() ?? '0% مجاني',
      processingTimeLabel:
        dto.processingTimeLabel?.trim() ?? 'فوري (1 - 5 دقائق)',
      badgeText: dto.badgeText?.trim() ?? '',
      badgeTone: dto.badgeTone ?? 'neutral',
      icon: dto.icon?.trim() || 'payments',
      imageUrl: dto.imageUrl ?? null,
      imageKey: dto.imageKey ?? null,
      iconWrapperClass:
        dto.iconWrapperClass?.trim() ||
        'bg-primary-container/15 text-primary-container border-primary-container/30',
      featuredGradient: dto.featuredGradient ?? false,
      isActive: dto.isActive ?? false,
      isArchived: false,
      archivedAt: null,
      displayOrder: nextOrder,
      receiptUploadEnabled: dto.receiptUploadEnabled ?? true,
      versionLabel: dto.versionLabel?.trim() || 'v1.0',
      warningText: dto.warningText?.trim() ?? '',
      alertNotice: dto.alertNotice?.trim() ?? '',
      smartRotationLimitText: dto.smartRotationLimitText?.trim() ?? '',
      statsGrid: dto.statsGrid ?? [],
      notes: dto.notes ?? [],
      receiverWallets: (dto.receiverWallets ?? []).map((w) => ({
        ...w,
        identifierType: w.identifierType ?? 'phone',
      })),
      fields: dto.fields ?? [],
      verificationConfig: dto.verificationConfig ?? {
        providerType: 'manual',
        timeWindowMinutes: 60,
        amountTolerancePct: 0,
        autoApproveEnabled: false,
      },
    });

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'payment-methods',
      action: 'payment_method.create',
      entityId: created._id.toString(),
      summary: `إنشاء وسيلة دفع جديدة: ${created.nameAr} (${created.code})`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serializeAdmin(created);
  }

  async update(
    id: string,
    dto: UpdatePaymentMethodDto,
    meta: RequestContextMeta,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('وسيلة الدفع غير موجودة.');
    }
    const doc = await this.paymentMethodModel.findById(id).exec();
    if (!doc || doc.isArchived) {
      throw new NotFoundException('وسيلة الدفع غير موجودة.');
    }

    if (dto.code !== undefined) {
      const normalizedCode = dto.code.trim().toLowerCase();
      if (normalizedCode !== doc.code) {
        const dup = await this.paymentMethodModel
          .findOne(trustFilter({ code: normalizedCode, _id: { $ne: doc._id } }))
          .exec();
        if (dup) {
          throw new ConflictException('كود وسيلة الدفع مستخدم بالفعل.');
        }
        doc.code = normalizedCode;
      }
    }

    const nextMin = dto.minAmount ?? doc.minAmount;
    const nextMax = dto.maxAmount ?? doc.maxAmount;
    if (nextMax < nextMin) {
      throw new BadRequestException('الحد الأقصى يجب أن يكون أكبر من أو يساوي الحد الأدنى.');
    }

    if (dto.nameAr !== undefined) doc.nameAr = dto.nameAr.trim();
    if (dto.nameEn !== undefined) doc.nameEn = dto.nameEn.trim();
    if (dto.description !== undefined) doc.description = dto.description.trim();
    if (dto.category !== undefined) doc.category = dto.category;
    if (dto.currency !== undefined) doc.currency = dto.currency;
    if (dto.conversionRate !== undefined) doc.conversionRate = dto.conversionRate;
    if (dto.minAmount !== undefined) doc.minAmount = dto.minAmount;
    if (dto.maxAmount !== undefined) doc.maxAmount = dto.maxAmount;
    if (dto.feePercentage !== undefined) doc.feePercentage = dto.feePercentage;
    if (dto.fixedFee !== undefined) doc.fixedFee = dto.fixedFee;
    if (dto.feeText !== undefined) doc.feeText = dto.feeText.trim();
    if (dto.processingTimeLabel !== undefined)
      doc.processingTimeLabel = dto.processingTimeLabel.trim();
    if (dto.badgeText !== undefined) doc.badgeText = dto.badgeText.trim();
    if (dto.badgeTone !== undefined) doc.badgeTone = dto.badgeTone;
    if (dto.icon !== undefined) doc.icon = dto.icon.trim() || 'payments';
    if (dto.imageUrl !== undefined) doc.imageUrl = dto.imageUrl;
    if (dto.imageKey !== undefined) doc.imageKey = dto.imageKey;
    if (dto.iconWrapperClass !== undefined)
      doc.iconWrapperClass = dto.iconWrapperClass.trim();
    if (dto.featuredGradient !== undefined)
      doc.featuredGradient = dto.featuredGradient;
    if (dto.isActive !== undefined) doc.isActive = dto.isActive;
    if (dto.displayOrder !== undefined) doc.displayOrder = dto.displayOrder;
    if (dto.receiptUploadEnabled !== undefined)
      doc.receiptUploadEnabled = dto.receiptUploadEnabled;
    if (dto.versionLabel !== undefined)
      doc.versionLabel = dto.versionLabel.trim();
    if (dto.warningText !== undefined) doc.warningText = dto.warningText.trim();
    if (dto.alertNotice !== undefined) doc.alertNotice = dto.alertNotice.trim();
    if (dto.smartRotationLimitText !== undefined)
      doc.smartRotationLimitText = dto.smartRotationLimitText.trim();
    if (dto.statsGrid !== undefined) doc.statsGrid = dto.statsGrid;
    if (dto.notes !== undefined) doc.notes = dto.notes;
    if (dto.receiverWallets !== undefined) {
      doc.receiverWallets = dto.receiverWallets.map((w) => ({
        ...w,
        identifierType: w.identifierType ?? 'phone',
      }));
    }
    if (dto.fields !== undefined) {
      doc.fields = dto.fields.map((f) => ({
        ...f,
        helperText: f.helperText ?? '',
      }));
    }
    if (dto.verificationConfig !== undefined) {
      doc.verificationConfig = dto.verificationConfig;
    }

    await doc.save();

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'payment-methods',
      action: 'payment_method.update',
      entityId: doc._id.toString(),
      summary: `تحديث إعدادات وسيلة الدفع: ${doc.nameAr} (${doc.code})`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serializeAdmin(doc);
  }

  async toggleStatus(
    id: string,
    dto: TogglePaymentMethodStatusDto,
    meta: RequestContextMeta,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('وسيلة الدفع غير موجودة.');
    }
    const doc = await this.paymentMethodModel.findById(id).exec();
    if (!doc || doc.isArchived) {
      throw new NotFoundException('وسيلة الدفع غير موجودة.');
    }

    doc.isActive = dto.isActive;
    await doc.save();

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'payment-methods',
      action: 'payment_method.status',
      entityId: doc._id.toString(),
      summary: `${dto.isActive ? 'تفعيل' : 'تعطيل'} وسيلة الدفع: ${doc.nameAr}`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serializeAdmin(doc);
  }

  async reorder(dto: ReorderPaymentMethodsDto, meta: RequestContextMeta) {
    await Promise.all(
      dto.orderedIds.map((id, idx) => {
        if (!Types.ObjectId.isValid(id)) return Promise.resolve();
        return this.paymentMethodModel
          .updateOne(
            { _id: id, isArchived: false },
            { $set: { displayOrder: idx + 1 } },
          )
          .exec();
      }),
    );

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'payment-methods',
      action: 'payment_method.reorder',
      summary: 'إعادة ترتيب وسائل الدفع.',
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.listAdmin(false);
  }

  /**
   * Soft delete / archive ONLY so historical deposits referencing this method remain intact.
   */
  async archive(id: string, meta: RequestContextMeta) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('وسيلة الدفع غير موجودة.');
    }
    const doc = await this.paymentMethodModel.findById(id).exec();
    if (!doc) {
      throw new NotFoundException('وسيلة الدفع غير موجودة.');
    }

    doc.isArchived = true;
    doc.isActive = false;
    doc.archivedAt = new Date();
    await doc.save();

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'payment-methods',
      action: 'payment_method.archive',
      entityId: doc._id.toString(),
      summary: `أرشفة وسيلة الدفع: ${doc.nameAr} (${doc.code})`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { archived: true };
  }

  // ==================== PRIVATE IMAGE STORAGE ====================

  async uploadImage(
    fileBuffer: Buffer,
    previousImageKey: string | undefined,
    meta: RequestContextMeta,
  ) {
    const sanitized = await sanitizeAndReencodePaymentMethodImage(fileBuffer);
    await fs.mkdir(this.storageDir, { recursive: true });

    const imageKey = `pm-${Date.now()}-${randomUUID()}.${sanitized.ext}`;
    const targetPath = path.join(this.storageDir, imageKey);
    await fs.writeFile(targetPath, sanitized.buffer);

    if (previousImageKey?.trim()) {
      await this.deleteStoredFileQuietly(previousImageKey.trim());
    }

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'payment-methods',
      action: 'payment_method.image.upload',
      entityId: imageKey,
      summary: `رفع صورة لوسيلة دفع (${sanitized.ext}, ${sanitized.buffer.length} bytes).`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      imageKey,
      imageUrl: `/api/v1/admin/payment-methods/image/${encodeURIComponent(imageKey)}`,
    };
  }

  async readPrivateImage(rawImageKey: string): Promise<{
    buffer: Buffer;
    mimeType: string;
  }> {
    const safeKey = sanitizeImageKey(rawImageKey);
    const fullPath = path.resolve(this.storageDir, safeKey);
    if (!fullPath.startsWith(this.storageDir + path.sep)) {
      throw new BadRequestException('مسار الصورة غير مسموح.');
    }

    try {
      const buffer = await fs.readFile(fullPath);
      return { buffer, mimeType: mimeFromImageKey(safeKey) };
    } catch {
      throw new NotFoundException('الصورة غير موجودة.');
    }
  }

  async deleteImage(rawImageKey: string, meta: RequestContextMeta) {
    const safeKey = sanitizeImageKey(rawImageKey);
    await this.deleteStoredFileQuietly(safeKey);

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'payment-methods',
      action: 'payment_method.image.delete',
      entityId: safeKey,
      summary: `حذف صورة وسيلة دفع (${safeKey}).`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { deleted: true };
  }

  private async deleteStoredFileQuietly(rawKey: string): Promise<void> {
    try {
      const safeKey = sanitizeImageKey(rawKey);
      const fullPath = path.resolve(this.storageDir, safeKey);
      if (fullPath.startsWith(this.storageDir + path.sep)) {
        await fs.unlink(fullPath);
      }
    } catch {
      // Ignore if file already missing
    }
  }

  // ==================== CUSTOMER-FACING READ ====================

  async listActiveForCustomer() {
    const docs = await this.paymentMethodModel
      .find({ isActive: true, isArchived: false })
      .sort({ displayOrder: 1, createdAt: 1 })
      .exec();
    return docs.map((d) => this.serializeCustomer(d));
  }

  async readCustomerActiveImage(rawImageKey: string): Promise<{
    buffer: Buffer;
    mimeType: string;
  }> {
    const safeKey = sanitizeImageKey(rawImageKey);
    const owner = await this.paymentMethodModel
      .findOne({
        imageKey: safeKey,
        isActive: true,
        isArchived: false,
      })
      .select('_id')
      .exec();
    if (!owner) {
      throw new NotFoundException('الصورة غير متاحة.');
    }
    return this.readPrivateImage(safeKey);
  }
}
