import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  StoreProduct,
  type StoreProductDocument,
} from '../providers/schemas/store-product.schema';
import {
  ServiceProvider,
  type ServiceProviderDocument,
} from '../providers/schemas/service-provider.schema';
import {
  BulkUpdateProductStatusDto,
  CreateStoreProductDto,
  CreateStoreSectionDto,
  ReorderStoreSectionsDto,
  UpdateProductStatusDto,
  UpdateStoreProductDto,
  UpdateStoreSectionDto,
} from './dto/store.dto';
import {
  StoreSection,
  type StoreSectionDocument,
} from './schemas/store-section.schema';

interface RequestContextMeta {
  actorId?: string;
  actorEmail?: string;
  ipAddress?: string;
  userAgent?: string;
}

const PUBLIC_PRODUCT_SELECT =
  '_id name nameEn description logo banner sectionId openingType pricingType fulfillment sellPrice currency order monthlySalesCount availability isAvailableForPurchase fields singlePrice packages servers createdAt';

@Injectable()
export class StoreService {
  constructor(
    @InjectModel(StoreSection.name)
    private readonly sectionModel: Model<StoreSectionDocument>,
    @InjectModel(StoreProduct.name)
    private readonly productModel: Model<StoreProductDocument>,
    @InjectModel(ServiceProvider.name)
    private readonly providerModel: Model<ServiceProviderDocument>,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  private serializeSection(
    doc: StoreSectionDocument,
    counts?: { total: number; active: number },
  ) {
    return {
      id: doc._id.toString(),
      name: doc.name,
      description: doc.description || '',
      icon: doc.icon || 'category',
      order: doc.order ?? 0,
      isActive: Boolean(doc.isActive),
      isArchived: Boolean(doc.isArchived),
      badgeText: doc.badgeText || undefined,
      popularityPct: doc.popularityPct || 0,
      productsCount: counts?.total ?? 0,
      activeProductsCount: counts?.active ?? 0,
    };
  }

  private serializeProduct(doc: StoreProductDocument) {
    return {
      id: doc._id.toString(),
      sectionId: doc.sectionId,
      sku: doc.sku || undefined,
      name: doc.name,
      nameEn: doc.nameEn || undefined,
      description: doc.description || '',
      logo: doc.logo || 'inventory_2',
      banner: doc.banner || undefined,
      isActive: Boolean(doc.isActive),
      isArchived: Boolean(doc.isArchived),
      order: doc.order ?? 0,
      openingType: doc.openingType || 'packages_page',
      pricingType: doc.pricingType || 'single',
      fulfillment: doc.fulfillment || 'manual',
      providerId: doc.providerId ? doc.providerId.toString() : undefined,
      providerLabel: doc.providerLabel || undefined,
      externalProviderId: doc.externalProductId || undefined,
      monthlySalesCount: doc.monthlySalesCount ?? 0,
      hasOrders: Boolean(doc.hasOrders),
      fields: Array.isArray(doc.fields) ? doc.fields : [],
      singlePrice: doc.singlePrice ?? undefined,
      packages:
        Array.isArray(doc.packages) && doc.packages.length > 0
          ? doc.packages
          : undefined,
      servers:
        Array.isArray(doc.servers) && doc.servers.length > 0
          ? doc.servers
          : undefined,
      costPrice: doc.costPrice ?? 0,
      sellPrice: doc.sellPrice ?? 0,
      profitMarginPct: doc.profitMarginPct ?? 0,
      currency: doc.currency || 'EGP',
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  private computeBasePricing(input: {
    openingType?: string;
    pricingType?: string;
    singlePrice?: { sellPrice: number; costPrice: number } | null;
    packages?: Array<{ sellPrice: number; costPrice: number }>;
    servers?: Array<{ packages?: Array<{ sellPrice: number; costPrice: number }> }>;
  }): { costPrice: number; sellPrice: number; profitMarginPct: number } {
    let costPrice = 0;
    let sellPrice = 0;

    if (input.openingType === 'server_first' && input.servers?.length) {
      const allPackages = input.servers.flatMap((s) => s.packages ?? []);
      if (allPackages.length > 0) {
        costPrice = Math.min(...allPackages.map((p) => Number(p.costPrice) || 0));
        sellPrice = Math.min(...allPackages.map((p) => Number(p.sellPrice) || 0));
      }
    } else if (input.pricingType === 'packages' && input.packages?.length) {
      costPrice = Math.min(...input.packages.map((p) => Number(p.costPrice) || 0));
      sellPrice = Math.min(...input.packages.map((p) => Number(p.sellPrice) || 0));
    } else if (input.singlePrice) {
      costPrice = Number(input.singlePrice.costPrice) || 0;
      sellPrice = Number(input.singlePrice.sellPrice) || 0;
    }

    const profitMarginPct =
      costPrice > 0 && sellPrice >= costPrice
        ? Number((((sellPrice - costPrice) / costPrice) * 100).toFixed(2))
        : 0;

    return { costPrice, sellPrice, profitMarginPct };
  }

  private async resolveProviderObjectId(
    providerId?: string,
    providerLabel?: string,
  ): Promise<{ providerObjectId: Types.ObjectId | null; resolvedLabel: string }> {
    if (providerId && Types.ObjectId.isValid(providerId)) {
      const found = await this.providerModel
        .findById(providerId)
        .select('name')
        .exec();
      if (found) {
        return {
          providerObjectId: found._id,
          resolvedLabel: providerLabel?.trim() || found.name,
        };
      }
    }

    if (providerLabel?.trim()) {
      const foundByName = await this.providerModel
        .findOne({ name: providerLabel.trim() })
        .select('name')
        .exec();
      if (foundByName) {
        return {
          providerObjectId: foundByName._id,
          resolvedLabel: foundByName.name,
        };
      }
    }

    return {
      providerObjectId: null,
      resolvedLabel: providerLabel?.trim() || '',
    };
  }

  private serializePublicProduct(doc: Record<string, unknown>) {
    const rawSinglePrice = doc.singlePrice as
      | { sellPrice?: number }
      | null
      | undefined;
    const rawPackages = Array.isArray(doc.packages)
      ? (doc.packages as Array<Record<string, unknown>>)
      : [];
    const rawServers = Array.isArray(doc.servers)
      ? (doc.servers as Array<Record<string, unknown>>)
      : [];

    const pickPublicPackage = (pkg: Record<string, unknown>) => ({
      id: String(pkg.id || ''),
      name: String(pkg.name || ''),
      amount: String(pkg.amount || ''),
      ...(pkg.bonus ? { bonus: String(pkg.bonus) } : {}),
      sellPrice: Number(pkg.sellPrice ?? 0),
      fulfillment: String(pkg.fulfillment || 'manual'),
      isActive: Boolean(pkg.isActive ?? true),
      order: Number(pkg.order ?? 0),
    });

    const pickPublicServer = (srv: Record<string, unknown>) => ({
      id: String(srv.id || ''),
      name: String(srv.name || ''),
      deliveryType: String(srv.deliveryType || 'manual'),
      packages: Array.isArray(srv.packages)
        ? (srv.packages as Array<Record<string, unknown>>).map(pickPublicPackage)
        : [],
    });

    return {
      id: String(doc._id),
      sectionId: String(doc.sectionId || 'general'),
      name: String(doc.name || ''),
      nameEn: doc.nameEn ? String(doc.nameEn) : undefined,
      description: String(doc.description || ''),
      logo: String(doc.logo || 'inventory_2'),
      banner: doc.banner ? String(doc.banner) : undefined,
      order: Number(doc.order ?? 0),
      openingType: String(doc.openingType || 'packages_page'),
      pricingType: String(doc.pricingType || 'single'),
      fulfillment: String(doc.fulfillment || 'manual'),
      sellPrice: Number(doc.sellPrice ?? 0),
      currency: String(doc.currency || 'EGP'),
      monthlySalesCount: Number(doc.monthlySalesCount ?? 0),
      availability: String(doc.availability || 'available'),
      isAvailableForPurchase: Boolean(doc.isAvailableForPurchase ?? true),
      fields: Array.isArray(doc.fields) ? doc.fields : [],
      singlePrice: rawSinglePrice
        ? { sellPrice: Number(rawSinglePrice.sellPrice ?? 0) }
        : undefined,
      packages:
        rawPackages.length > 0
          ? rawPackages.map(pickPublicPackage)
          : undefined,
      servers:
        rawServers.length > 0 ? rawServers.map(pickPublicServer) : undefined,
      createdAt: doc.createdAt ?? undefined,
    };
  }

  // ==================== SECTIONS ====================

  async listPublicSections() {
    const [sections, activeProducts] = await Promise.all([
      this.sectionModel
        .find({ isActive: true, isArchived: false })
        .sort({ order: 1, createdAt: 1 })
        .lean()
        .exec(),
      this.productModel
        .find({ isActive: true, isArchived: false })
        .select('sectionId')
        .lean()
        .exec(),
    ]);

    const countMap = new Map<string, number>();
    for (const p of activeProducts) {
      countMap.set(p.sectionId, (countMap.get(p.sectionId) ?? 0) + 1);
    }

    return sections.map((sec) => {
      const activeCount = countMap.get(sec._id.toString()) ?? 0;
      return this.serializeSection(sec as unknown as StoreSectionDocument, {
        total: activeCount,
        active: activeCount,
      });
    });
  }

  async listPublicProducts(params: {
    cursor?: string;
    limit?: number;
    sectionId?: string;
  }) {
    const limit = Math.min(Math.max(Number(params.limit) || 20, 1), 50);
    const filter: Record<string, unknown> = {
      isActive: true,
      isArchived: false,
    };

    const sectionId = params.sectionId?.trim();
    if (sectionId) {
      if (sectionId !== 'general' && !Types.ObjectId.isValid(sectionId)) {
        throw new BadRequestException('معرف القسم (sectionId) غير صالح.');
      }
      filter.sectionId = sectionId;
    }

    const cursor = params.cursor?.trim();
    if (cursor) {
      if (!Types.ObjectId.isValid(cursor)) {
        throw new BadRequestException('مؤشر الصفحة (cursor) غير صالح.');
      }
      filter._id = { $lt: new Types.ObjectId(cursor) };
    }

    const docs = await this.productModel
      .find(filter)
      .sort({ _id: -1 })
      .limit(limit + 1)
      .select(PUBLIC_PRODUCT_SELECT)
      .lean()
      .exec();

    const hasMore = docs.length > limit;
    const sliced = hasMore ? docs.slice(0, limit) : docs;
    const nextCursor =
      hasMore && sliced.length > 0
        ? String(sliced[sliced.length - 1]._id)
        : null;

    return {
      items: sliced.map((doc) =>
        this.serializePublicProduct(doc as unknown as Record<string, unknown>),
      ),
      nextCursor,
      hasMore,
    };
  }

  async searchPublicProducts(params: {
    q: string;
    sectionId?: string;
    limit?: number;
  }) {
    const queryText = params.q?.trim() || '';
    if (queryText.length < 2) {
      throw new BadRequestException('يجب إدخال حرفين على الأقل للبحث.');
    }

    const limit = Math.min(Math.max(Number(params.limit) || 20, 1), 50);
    const escaped = queryText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');

    const filter: Record<string, unknown> = {
      isActive: true,
      isArchived: false,
      $or: [{ name: regex }, { nameEn: regex }],
    };

    const sectionId = params.sectionId?.trim();
    if (sectionId) {
      if (sectionId !== 'general' && !Types.ObjectId.isValid(sectionId)) {
        throw new BadRequestException('معرف القسم (sectionId) غير صالح.');
      }
      filter.sectionId = sectionId;
    }

    const docs = await this.productModel
      .find(filter)
      .sort({ monthlySalesCount: -1, _id: -1 })
      .limit(limit)
      .select(PUBLIC_PRODUCT_SELECT)
      .lean()
      .exec();

    return {
      items: docs.map((doc) =>
        this.serializePublicProduct(doc as unknown as Record<string, unknown>),
      ),
    };
  }

  async listSections() {
    const [sections, productCounts] = await Promise.all([
      this.sectionModel.find().sort({ order: 1, createdAt: 1 }).exec(),
      this.productModel
        .aggregate<{ _id: string; total: number; active: number }>([
          { $match: { isArchived: { $ne: true } } },
          {
            $group: {
              _id: '$sectionId',
              total: { $sum: 1 },
              active: {
                $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] },
              },
            },
          },
        ])
        .exec(),
    ]);

    const countMap = new Map(
      productCounts.map((c) => [c._id, { total: c.total, active: c.active }]),
    );

    return sections.map((sec) =>
      this.serializeSection(sec, countMap.get(sec._id.toString())),
    );
  }

  async getSectionById(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('القسم غير موجود.');
    }
    const section = await this.sectionModel.findById(id).exec();
    if (!section) {
      throw new NotFoundException('القسم غير موجود.');
    }

    const [total, active] = await Promise.all([
      this.productModel
        .countDocuments({ sectionId: section._id.toString(), isArchived: { $ne: true } })
        .exec(),
      this.productModel
        .countDocuments({
          sectionId: section._id.toString(),
          isArchived: { $ne: true },
          isActive: true,
        })
        .exec(),
    ]);

    return this.serializeSection(section, { total, active });
  }

  async createSection(dto: CreateStoreSectionDto, meta: RequestContextMeta) {
    const maxOrderDoc = await this.sectionModel
      .findOne()
      .sort({ order: -1 })
      .select('order')
      .exec();
    const nextOrder = (maxOrderDoc?.order ?? 0) + 1;

    const created = await this.sectionModel.create({
      name: dto.name.trim(),
      description: dto.description?.trim() ?? '',
      icon: dto.icon?.trim() || 'category',
      order: nextOrder,
      isActive: dto.isActive ?? true,
      isArchived: false,
      badgeText: dto.badgeText?.trim() ?? '',
    });

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'store',
      action: 'store.section.create',
      entityId: created._id.toString(),
      summary: `إنشاء قسم متجر جديد: ${created.name}`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serializeSection(created, { total: 0, active: 0 });
  }

  async updateSection(
    id: string,
    dto: UpdateStoreSectionDto,
    meta: RequestContextMeta,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('القسم غير موجود.');
    }
    const section = await this.sectionModel.findById(id).exec();
    if (!section) {
      throw new NotFoundException('القسم غير موجود.');
    }

    if (dto.name !== undefined) section.name = dto.name.trim();
    if (dto.description !== undefined) section.description = dto.description.trim();
    if (dto.icon !== undefined) section.icon = dto.icon.trim() || 'category';
    if (dto.isActive !== undefined) section.isActive = dto.isActive;
    if (dto.isArchived !== undefined) section.isArchived = dto.isArchived;
    if (dto.badgeText !== undefined) section.badgeText = dto.badgeText.trim();

    await section.save();

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'store',
      action: 'store.section.update',
      entityId: section._id.toString(),
      summary: `تحديث قسم المتجر: ${section.name}`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.getSectionById(section._id.toString());
  }

  async deleteOrArchiveSection(id: string, meta: RequestContextMeta) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('القسم غير موجود.');
    }
    const section = await this.sectionModel.findById(id).exec();
    if (!section) {
      throw new NotFoundException('القسم غير موجود.');
    }

    const productsCount = await this.productModel
      .countDocuments({ sectionId: section._id.toString() })
      .exec();

    if (productsCount > 0) {
      section.isArchived = true;
      section.isActive = false;
      await section.save();
      await this.auditLogsService.record({
        actorId: meta.actorId,
        actorEmail: meta.actorEmail,
        module: 'store',
        action: 'store.section.archive',
        entityId: section._id.toString(),
        summary: `أرشفة قسم المتجر (${section.name}) لوجود منتجات مرتبطة به.`,
        result: 'success',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      return { archived: true };
    }

    await this.sectionModel.deleteOne({ _id: section._id }).exec();
    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'store',
      action: 'store.section.delete',
      entityId: section._id.toString(),
      summary: `حذف قسم المتجر: ${section.name}`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { archived: false };
  }

  async reorderSections(
    dto: ReorderStoreSectionsDto,
    meta: RequestContextMeta,
  ) {
    await Promise.all(
      dto.orderedIds.map((id, index) => {
        if (!Types.ObjectId.isValid(id)) return Promise.resolve();
        return this.sectionModel
          .updateOne({ _id: id }, { $set: { order: index + 1 } })
          .exec();
      }),
    );

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'store',
      action: 'store.section.reorder',
      summary: 'إعادة ترتيب أقسام المتجر.',
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.listSections();
  }

  // ==================== PRODUCTS ====================

  async listProducts(sectionId?: string) {
    const filter: Record<string, unknown> = {
      isArchived: { $ne: true },
    };
    if (sectionId?.trim()) {
      filter.sectionId = sectionId.trim();
    }

    const docs = await this.productModel
      .find(filter)
      .sort({ order: 1, createdAt: -1 })
      .exec();

    return docs.map((doc) => this.serializeProduct(doc));
  }

  async getProductById(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('المنتج غير موجود.');
    }
    const product = await this.productModel.findById(id).exec();
    if (!product) {
      throw new NotFoundException('المنتج غير موجود.');
    }
    return this.serializeProduct(product);
  }

  async createProduct(dto: CreateStoreProductDto, meta: RequestContextMeta) {
    if (Types.ObjectId.isValid(dto.sectionId)) {
      const sectionExists = await this.sectionModel
        .exists({ _id: dto.sectionId })
        .exec();
      if (!sectionExists) {
        throw new BadRequestException('القسم المحدد غير موجود.');
      }
    }

    const maxOrderDoc = await this.productModel
      .findOne({ sectionId: dto.sectionId })
      .sort({ order: -1 })
      .select('order')
      .exec();
    const nextOrder = (maxOrderDoc?.order ?? 0) + 1;

    const { providerObjectId, resolvedLabel } =
      dto.fulfillment === 'manual'
        ? { providerObjectId: null, resolvedLabel: 'تنفيذ يدوي عبر المشرف' }
        : await this.resolveProviderObjectId(dto.providerId, dto.providerLabel);

    const pricing = this.computeBasePricing({
      openingType: dto.openingType,
      pricingType: dto.pricingType,
      singlePrice: dto.singlePrice,
      packages: dto.packages,
      servers: dto.servers,
    });

    const created = await this.productModel.create({
      sectionId: dto.sectionId.trim(),
      name: dto.name.trim(),
      nameEn: dto.nameEn?.trim() ?? '',
      sku: dto.sku?.trim() ?? '',
      description:
        dto.description?.trim() || `شحن وتوفير ${dto.name.trim()} بأفضل سعر.`,
      logo: dto.logo?.trim() || 'inventory_2',
      banner: dto.banner?.trim() ?? '',
      isActive: dto.isActive ?? true,
      isArchived: false,
      order: nextOrder,
      openingType: dto.openingType,
      pricingType:
        dto.openingType === 'server_first' ? 'packages' : dto.pricingType,
      fulfillment: dto.fulfillment,
      providerId: providerObjectId,
      providerLabel: resolvedLabel,
      externalProductId:
        dto.fulfillment === 'manual'
          ? ''
          : (dto.externalProviderId?.trim() ?? ''),
      fields: (dto.fields ?? []) as unknown as Record<string, unknown>[],
      singlePrice:
        dto.openingType !== 'server_first' && dto.pricingType === 'single'
          ? (dto.singlePrice ?? null)
          : null,
      packages:
        dto.openingType !== 'server_first' && dto.pricingType === 'packages'
          ? ((dto.packages ?? []) as unknown as Record<string, unknown>[])
          : [],
      servers:
        dto.openingType === 'server_first'
          ? ((dto.servers ?? []) as unknown as Record<string, unknown>[])
          : [],
      costPrice: pricing.costPrice,
      sellPrice: pricing.sellPrice,
      profitMarginPct: pricing.profitMarginPct,
      currency: 'EGP',
      availability: 'available',
      isAvailableForPurchase: true,
    });

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'store',
      action: 'store.product.create',
      entityId: created._id.toString(),
      summary: `إضافة منتج جديد للمتجر: ${created.name}`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serializeProduct(created);
  }

  async updateProduct(
    id: string,
    dto: UpdateStoreProductDto,
    meta: RequestContextMeta,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('المنتج غير موجود.');
    }
    const product = await this.productModel.findById(id).exec();
    if (!product) {
      throw new NotFoundException('المنتج غير موجود.');
    }

    if (dto.sectionId !== undefined) product.sectionId = dto.sectionId.trim();
    if (dto.name !== undefined) product.name = dto.name.trim();
    if (dto.nameEn !== undefined) product.nameEn = dto.nameEn.trim();
    if (dto.sku !== undefined) product.sku = dto.sku.trim();
    if (dto.description !== undefined)
      product.description = dto.description.trim();
    if (dto.logo !== undefined)
      product.logo = dto.logo.trim() || 'inventory_2';
    if (dto.banner !== undefined) product.banner = dto.banner.trim();
    if (dto.isActive !== undefined) product.isActive = dto.isActive;
    if (dto.isArchived !== undefined) product.isArchived = dto.isArchived;
    if (dto.openingType !== undefined) product.openingType = dto.openingType;
    if (dto.pricingType !== undefined) {
      product.pricingType =
        (dto.openingType ?? product.openingType) === 'server_first'
          ? 'packages'
          : dto.pricingType;
    }

    if (dto.fulfillment !== undefined) {
      product.fulfillment = dto.fulfillment;
    }

    if (product.fulfillment === 'manual') {
      product.providerId = null;
      product.providerLabel = 'تنفيذ يدوي عبر المشرف';
      product.externalProductId = '';
    } else if (
      dto.providerId !== undefined ||
      dto.providerLabel !== undefined
    ) {
      const { providerObjectId, resolvedLabel } =
        await this.resolveProviderObjectId(dto.providerId, dto.providerLabel);
      product.providerId = providerObjectId;
      product.providerLabel = resolvedLabel;
    }

    if (
      product.fulfillment !== 'manual' &&
      dto.externalProviderId !== undefined
    ) {
      product.externalProductId = dto.externalProviderId.trim();
    }

    if (dto.fields !== undefined) {
      product.fields = dto.fields as unknown as Record<string, unknown>[];
    }
    if (dto.singlePrice !== undefined) {
      product.singlePrice = dto.singlePrice;
    }
    if (dto.packages !== undefined) {
      product.packages = dto.packages as unknown as Record<string, unknown>[];
    }
    if (dto.servers !== undefined) {
      product.servers = dto.servers as unknown as Record<string, unknown>[];
    }

    const pricing = this.computeBasePricing({
      openingType: product.openingType,
      pricingType: product.pricingType,
      singlePrice: product.singlePrice,
      packages: product.packages as unknown as Array<{
        sellPrice: number;
        costPrice: number;
      }>,
      servers: product.servers as unknown as Array<{
        packages?: Array<{ sellPrice: number; costPrice: number }>;
      }>,
    });
    product.costPrice = pricing.costPrice;
    product.sellPrice = pricing.sellPrice;
    product.profitMarginPct = pricing.profitMarginPct;

    await product.save();

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'store',
      action: 'store.product.update',
      entityId: product._id.toString(),
      summary: `تعديل المنتج: ${product.name}`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serializeProduct(product);
  }

  async updateProductStatus(
    id: string,
    dto: UpdateProductStatusDto,
    meta: RequestContextMeta,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('المنتج غير موجود.');
    }
    const product = await this.productModel.findById(id).exec();
    if (!product) {
      throw new NotFoundException('المنتج غير موجود.');
    }

    product.isActive = dto.isActive;
    await product.save();

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'store',
      action: 'store.product.status',
      entityId: product._id.toString(),
      summary: `${dto.isActive ? 'تفعيل' : 'إيقاف'} المنتج: ${product.name}`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serializeProduct(product);
  }

  async bulkUpdateProductStatus(
    dto: BulkUpdateProductStatusDto,
    meta: RequestContextMeta,
  ) {
    const validIds = dto.productIds
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id));

    if (validIds.length === 0) {
      return { updatedCount: 0 };
    }

    const isActive = dto.action === 'activate';
    const result = await this.productModel
      .updateMany({ _id: { $in: validIds } }, { $set: { isActive } })
      .exec();

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'store',
      action: 'store.product.bulk_status',
      summary: `${isActive ? 'تفعيل' : 'إيقاف'} ${result.modifiedCount} منتجات بشكل جماعي.`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { updatedCount: result.modifiedCount ?? 0 };
  }

  async deleteOrArchiveProduct(id: string, meta: RequestContextMeta) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('المنتج غير موجود.');
    }
    const product = await this.productModel.findById(id).exec();
    if (!product) {
      throw new NotFoundException('المنتج غير موجود.');
    }

    if (product.hasOrders) {
      product.isArchived = true;
      product.isActive = false;
      await product.save();

      await this.auditLogsService.record({
        actorId: meta.actorId,
        actorEmail: meta.actorEmail,
        module: 'store',
        action: 'store.product.archive',
        entityId: product._id.toString(),
        summary: `أرشفة المنتج (${product.name}) لوجود طلبات مرتبطة به.`,
        result: 'success',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return { archived: true };
    }

    await this.productModel.deleteOne({ _id: product._id }).exec();

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'store',
      action: 'store.product.delete',
      entityId: product._id.toString(),
      summary: `حذف المنتج: ${product.name}`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { archived: false };
  }
}
