import { CACHE_MANAGER } from '@nestjs/cache-manager';
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Cache } from 'cache-manager';
import { InjectModel } from '@nestjs/mongoose';
import { Model, trusted, Types } from 'mongoose';
import {
  deleteStoreImageVariants,
  processAndStoreImage,
} from '../../common/utils/image-upload.util';
import {
  generateUniqueSectionSlug,
  validateSectionSlug,
} from '../../common/utils/section-slug.util';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  ProductProviderMapping,
  type ProductProviderMappingDocument,
} from '../providers/schemas/product-provider-mapping.schema';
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
  '_id name nameEn description logo banner sectionId openingType pricingType fulfillment sellPrice currency order monthlySalesCount availability isAvailableForPurchase isActive isVisible isArchived fields singlePrice packages servers createdAt';
const STOREFRONT_CACHE_VERSION_KEY = 'storefront:cache:version';
const STOREFRONT_CACHE_TTL_MS = 120_000;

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
    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
    @Optional()
    @InjectModel(ProductProviderMapping.name)
    private readonly mappingModel?: Model<ProductProviderMappingDocument>,
  ) {}

  private async getStorefrontCacheVersion(): Promise<number> {
    const version = await this.cacheManager.get<number>(
      STOREFRONT_CACHE_VERSION_KEY,
    );
    return typeof version === 'number' && version > 0 ? version : 1;
  }

  async invalidateStorefrontCache(): Promise<void> {
    const current = await this.getStorefrontCacheVersion();
    await this.cacheManager.set(
      STOREFRONT_CACHE_VERSION_KEY,
      current + 1,
      0,
    );
  }

  async uploadStoreImage(
    kind: 'product' | 'section',
    buffer: Buffer,
    meta: RequestContextMeta,
  ): Promise<{ thumbUrl: string; fullUrl: string }> {
    const subDir = kind === 'product' ? 'products' : 'sections';
    const urls = await processAndStoreImage({
      buffer,
      subDir,
      maxSizeBytes: 5 * 1024 * 1024, // 5 MB
      variants: [
        { suffix: 'thumb', maxWidth: 300, maxHeight: 300, fit: 'inside', quality: 85 },
        { suffix: 'full', maxWidth: 1000, maxHeight: 1000, fit: 'inside', quality: 85 },
      ],
    });

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'store',
      action: `store.${kind}.image_upload`,
      summary: `رفع صورة ${kind === 'product' ? 'منتج' : 'قسم'} (${urls.full})`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      thumbUrl: urls.thumb,
      fullUrl: urls.full,
    };
  }

  private async deleteStoreImageIfUnreferenced(
    publicUrl?: string | null,
  ): Promise<void> {
    if (!publicUrl || !publicUrl.startsWith('/uploads/')) {
      return;
    }

    const variantBase = publicUrl.replace(/(-thumb|-full)\.webp$/, '');
    const candidateUrls = Array.from(
      new Set([
        publicUrl,
        `${variantBase}-thumb.webp`,
        `${variantBase}-full.webp`,
      ]),
    );

    const [sectionRefs, productLogoRefs, productBannerRefs] = await Promise.all([
      this.sectionModel
        .countDocuments({ icon: trusted({ $in: candidateUrls }) })
        .exec(),
      this.productModel
        .countDocuments({ logo: trusted({ $in: candidateUrls }) })
        .exec(),
      this.productModel
        .countDocuments({ banner: trusted({ $in: candidateUrls }) })
        .exec(),
    ]);

    if (
      sectionRefs === 0 &&
      productLogoRefs === 0 &&
      productBannerRefs === 0
    ) {
      deleteStoreImageVariants(publicUrl);
    }
  }

  private resolveIsVisible(doc: {
    isVisible?: unknown;
    isActive?: unknown;
  }): boolean {
    if (typeof doc.isVisible === 'boolean') {
      return doc.isVisible;
    }
    return Boolean(doc.isActive);
  }

  isPurchasable(
    product: {
      isActive?: unknown;
      isVisible?: unknown;
      isArchived?: unknown;
      isAvailableForPurchase?: unknown;
      availability?: unknown;
    },
    section?: {
      isActive?: unknown;
      isVisible?: unknown;
      isArchived?: unknown;
    } | null,
  ): boolean {
    const productVisible = this.resolveIsVisible(product);
    if (!productVisible || Boolean(product.isArchived)) return false;
    if (!Boolean(product.isActive)) return false;
    if (product.isAvailableForPurchase === false) return false;
    if (product.availability === 'unavailable') return false;

    if (section) {
      const sectionVisible = this.resolveIsVisible(section);
      if (
        !sectionVisible ||
        Boolean(section.isArchived) ||
        !Boolean(section.isActive)
      ) {
        return false;
      }
    }

    return true;
  }

  private serializeSection(
    doc: StoreSectionDocument,
    counts?: { total: number; active: number },
  ) {
    return {
      id: doc._id.toString(),
      name: doc.name,
      nameEn: doc.nameEn || undefined,
      slug: doc.slug || undefined,
      previousSlugs: Array.isArray(doc.previousSlugs) ? doc.previousSlugs : [],
      description: doc.description || '',
      icon: doc.icon || 'category',
      order: doc.order ?? 0,
      isActive: Boolean(doc.isActive),
      isVisible: this.resolveIsVisible(doc),
      isArchived: Boolean(doc.isArchived),
      badgeText: doc.badgeText || undefined,
      popularityPct: doc.popularityPct || 0,
      productsCount: counts?.total ?? 0,
      activeProductsCount: counts?.active ?? 0,
    };
  }

  private async collectTakenSectionSlugs(
    excludeSectionId?: Types.ObjectId,
  ): Promise<Set<string>> {
    const filter: Record<string, unknown> = excludeSectionId
      ? { _id: trusted({ $ne: excludeSectionId }) }
      : {};
    const docs = await this.sectionModel
      .find(filter)
      .select('slug previousSlugs')
      .lean()
      .exec();

    const taken = new Set<string>();
    for (const d of docs) {
      if (typeof d.slug === 'string' && d.slug.trim()) {
        taken.add(d.slug.trim().toLowerCase());
      }
      if (Array.isArray(d.previousSlugs)) {
        for (const prev of d.previousSlugs) {
          if (typeof prev === 'string' && prev.trim()) {
            taken.add(prev.trim().toLowerCase());
          }
        }
      }
    }
    return taken;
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
      isVisible: this.resolveIsVisible(doc),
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

  private serializePublicProduct(
    doc: Record<string, unknown>,
    section?: {
      isActive?: unknown;
      isVisible?: unknown;
      isArchived?: unknown;
    } | null,
  ) {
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

    const pickPublicField = (field: Record<string, unknown>) => ({
      id: String(field.id || ''),
      label: String(field.label || ''),
      kind: String(field.kind || 'text'),
      placeholder: field.placeholder ? String(field.placeholder) : '',
      required: Boolean(field.required ?? false),
      ...(typeof field.min === 'number' ? { min: field.min } : {}),
      ...(typeof field.max === 'number' ? { max: field.max } : {}),
      ...(field.validationPattern
        ? { validationPattern: String(field.validationPattern) }
        : {}),
      ...(Array.isArray(field.options)
        ? { options: field.options.map((o) => String(o)) }
        : {}),
      order: Number(field.order ?? 0),
    });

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
      isActive: Boolean(doc.isActive ?? true),
      isVisible: this.resolveIsVisible(doc),
      isAvailableForPurchase: Boolean(doc.isAvailableForPurchase ?? true),
      isPurchasable: this.isPurchasable(doc, section),
      fields: Array.isArray(doc.fields)
        ? (doc.fields as Array<Record<string, unknown>>).map(pickPublicField)
        : [],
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

  private async loadSectionMapForProducts(
    docs: Array<Record<string, unknown>>,
  ): Promise<Map<string, Record<string, unknown>>> {
    const sectionIds = Array.from(
      new Set(
        docs
          .map((d) => String(d.sectionId || ''))
          .filter((id) => Types.ObjectId.isValid(id)),
      ),
    ).map((id) => new Types.ObjectId(id));

    if (sectionIds.length === 0) {
      return new Map();
    }

    const sections = await this.sectionModel
      .find({ _id: trusted({ $in: sectionIds }) })
      .select('_id isActive isVisible isArchived')
      .lean()
      .exec();

    return new Map(
      sections.map((s) => [
        String(s._id),
        s as unknown as Record<string, unknown>,
      ]),
    );
  }

  async listPublicSections() {
    const version = await this.getStorefrontCacheVersion();
    const cacheKey = `storefront:v${version}:sections`;
    const cached =
      await this.cacheManager.get<ReturnType<StoreService['serializeSection']>[]>(
        cacheKey,
      );
    if (cached) {
      return cached;
    }

    const [sections, nonArchivedProducts] = await Promise.all([
      this.sectionModel
        .find({ isArchived: false })
        .sort({ order: 1, createdAt: 1 })
        .lean()
        .exec(),
      this.productModel
        .find({ isArchived: false })
        .select('sectionId isActive isVisible')
        .lean()
        .exec(),
    ]);

    const visibleSections = sections.filter((sec) =>
      this.resolveIsVisible(sec as unknown as Record<string, unknown>),
    );

    const totalMap = new Map<string, number>();
    const activeMap = new Map<string, number>();
    for (const p of nonArchivedProducts) {
      if (!this.resolveIsVisible(p as unknown as Record<string, unknown>)) {
        continue;
      }
      totalMap.set(p.sectionId, (totalMap.get(p.sectionId) ?? 0) + 1);
      if (p.isActive) {
        activeMap.set(p.sectionId, (activeMap.get(p.sectionId) ?? 0) + 1);
      }
    }

    const result = visibleSections.map((sec) => {
      const idStr = sec._id.toString();
      return this.serializeSection(sec as unknown as StoreSectionDocument, {
        total: totalMap.get(idStr) ?? 0,
        active: activeMap.get(idStr) ?? 0,
      });
    });

    await this.cacheManager.set(cacheKey, result, STOREFRONT_CACHE_TTL_MS);
    return result;
  }

  async getPublicSectionBySlugOrId(slugOrId: string) {
    const rawParam = slugOrId?.trim() ?? '';
    if (!rawParam) {
      throw new NotFoundException('القسم غير موجود.');
    }

    const version = await this.getStorefrontCacheVersion();
    const normalizedParam = rawParam.toLowerCase();
    const cacheKey = `storefront:v${version}:section-resolve:${normalizedParam}`;
    const cached = await this.cacheManager.get<{
      section: ReturnType<StoreService['serializeSection']>;
      canonicalSlug: string | null;
      isCanonical: boolean;
      matchedBy: 'slug' | 'previousSlug' | 'objectId';
    }>(cacheKey);
    if (cached) {
      return cached;
    }

    // 1. Exact match by current canonical slug
    let doc = await this.sectionModel
      .findOne({ slug: normalizedParam, isArchived: false })
      .lean()
      .exec();
    let matchedBy: 'slug' | 'previousSlug' | 'objectId' = 'slug';

    // 2. Exact match in previousSlugs
    if (!doc) {
      doc = await this.sectionModel
        .findOne({ previousSlugs: normalizedParam, isArchived: false })
        .lean()
        .exec();
      matchedBy = 'previousSlug';
    }

    // 3. Legacy fallback: exact match by MongoDB ObjectId
    if (!doc && Types.ObjectId.isValid(rawParam)) {
      doc = await this.sectionModel
        .findOne({ _id: new Types.ObjectId(rawParam), isArchived: false })
        .lean()
        .exec();
      matchedBy = 'objectId';
    }

    if (
      !doc ||
      !this.resolveIsVisible(doc as unknown as Record<string, unknown>)
    ) {
      throw new NotFoundException('القسم غير موجود.');
    }

    const idStr = doc._id.toString();
    const sectionProducts = await this.productModel
      .find({ sectionId: idStr, isArchived: false })
      .select('isActive isVisible')
      .lean()
      .exec();

    let total = 0;
    let active = 0;
    for (const p of sectionProducts) {
      if (!this.resolveIsVisible(p as unknown as Record<string, unknown>)) {
        continue;
      }
      total += 1;
      if (p.isActive) {
        active += 1;
      }
    }

    const serialized = this.serializeSection(
      doc as unknown as StoreSectionDocument,
      { total, active },
    );
    const canonicalSlug = serialized.slug ?? null;
    const isCanonical = canonicalSlug
      ? matchedBy === 'slug' && normalizedParam === canonicalSlug
      : matchedBy === 'objectId' && rawParam === idStr;

    const result = {
      section: serialized,
      canonicalSlug,
      isCanonical,
      matchedBy,
    };

    await this.cacheManager.set(cacheKey, result, STOREFRONT_CACHE_TTL_MS);
    return result;
  }

  async listPublicProducts(params: {
    cursor?: string;
    limit?: number;
    sectionId?: string;
  }) {
    const limit = Math.min(Math.max(Number(params.limit) || 20, 1), 50);
    const filter: Record<string, unknown> = {
      isArchived: false,
      $or: [
        { isVisible: true },
        { isVisible: trusted({ $exists: false }), isActive: true },
      ],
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
      filter._id = trusted({ $lt: new Types.ObjectId(cursor) });
    }

    const version = await this.getStorefrontCacheVersion();
    const cacheKey = `storefront:v${version}:products:section=${sectionId || 'all'}:cursor=${cursor || 'first'}:limit=${limit}`;
    const cached = await this.cacheManager.get<{
      items: ReturnType<StoreService['serializePublicProduct']>[];
      nextCursor: string | null;
      hasMore: boolean;
    }>(cacheKey);
    if (cached) {
      return cached;
    }

    const docs = await this.productModel
      .find(trusted(filter))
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

    const sectionMap = await this.loadSectionMapForProducts(
      sliced as unknown as Array<Record<string, unknown>>,
    );

    const result = {
      items: sliced.map((doc) => {
        const raw = doc as unknown as Record<string, unknown>;
        const sec = sectionMap.get(String(raw.sectionId || ''));
        return this.serializePublicProduct(raw, sec);
      }),
      nextCursor,
      hasMore,
    };

    await this.cacheManager.set(cacheKey, result, STOREFRONT_CACHE_TTL_MS);
    return result;
  }

  async getPublicProductById(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('معرف المنتج غير صالح.');
    }

    const version = await this.getStorefrontCacheVersion();
    const cacheKey = `storefront:v${version}:product:${id}`;
    const cached =
      await this.cacheManager.get<
        ReturnType<StoreService['serializePublicProduct']>
      >(cacheKey);
    if (cached) {
      return cached;
    }

    const doc = await this.productModel
      .findOne(
        trusted({
          _id: new Types.ObjectId(id),
          isArchived: false,
          $or: [
            { isVisible: true },
            { isVisible: trusted({ $exists: false }), isActive: true },
          ],
        }),
      )
      .select(PUBLIC_PRODUCT_SELECT)
      .lean()
      .exec();
    if (!doc) {
      throw new NotFoundException('المنتج غير موجود.');
    }

    const raw = doc as unknown as Record<string, unknown>;
    const sectionMap = await this.loadSectionMapForProducts([raw]);
    const result = this.serializePublicProduct(
      raw,
      sectionMap.get(String(raw.sectionId || '')),
    );
    await this.cacheManager.set(cacheKey, result, STOREFRONT_CACHE_TTL_MS);
    return result;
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
      isArchived: false,
      $and: [
        {
          $or: [
            { isVisible: true },
            { isVisible: trusted({ $exists: false }), isActive: true },
          ],
        },
        { $or: [{ name: regex }, { nameEn: regex }] },
      ],
    };

    const sectionId = params.sectionId?.trim();
    if (sectionId) {
      if (sectionId !== 'general' && !Types.ObjectId.isValid(sectionId)) {
        throw new BadRequestException('معرف القسم (sectionId) غير صالح.');
      }
      filter.sectionId = sectionId;
    }

    const docs = await this.productModel
      .find(trusted(filter))
      .sort({ monthlySalesCount: -1, _id: -1 })
      .limit(limit)
      .select(PUBLIC_PRODUCT_SELECT)
      .lean()
      .exec();

    const sectionMap = await this.loadSectionMapForProducts(
      docs as unknown as Array<Record<string, unknown>>,
    );

    return {
      items: docs.map((doc) => {
        const raw = doc as unknown as Record<string, unknown>;
        return this.serializePublicProduct(
          raw,
          sectionMap.get(String(raw.sectionId || '')),
        );
      }),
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
        .countDocuments({ sectionId: section._id.toString(), isArchived: false })
        .exec(),
      this.productModel
        .countDocuments({
          sectionId: section._id.toString(),
          isArchived: false,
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

    const takenSlugs = await this.collectTakenSectionSlugs();
    let finalSlug: string;

    if (dto.slug !== undefined && dto.slug.trim() !== '') {
      const requestedSlug = dto.slug.trim().toLowerCase();
      const validation = validateSectionSlug(requestedSlug);
      if (!validation.valid) {
        throw new BadRequestException(validation.message);
      }
      if (takenSlugs.has(requestedSlug)) {
        throw new BadRequestException(
          `الرابط المختصر (${requestedSlug}) مستخدم بالفعل في قسم آخر.`,
        );
      }
      finalSlug = requestedSlug;
    } else {
      const generated = generateUniqueSectionSlug({
        nameEn: dto.nameEn,
        fallbackIndex: nextOrder,
        takenSlugs,
      });
      finalSlug = generated.slug;
    }

    const created = await this.sectionModel.create({
      name: dto.name.trim(),
      nameEn: dto.nameEn?.trim() ?? '',
      slug: finalSlug,
      previousSlugs: [],
      description: dto.description?.trim() ?? '',
      icon: dto.icon?.trim() || 'category',
      order: nextOrder,
      isActive: dto.isActive ?? true,
      isVisible: dto.isVisible ?? true,
      isArchived: false,
      badgeText: dto.badgeText?.trim() ?? '',
    });

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'store',
      action: 'store.section.create',
      entityId: created._id.toString(),
      summary: `إنشاء قسم متجر جديد: ${created.name} (${finalSlug})`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.invalidateStorefrontCache();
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

    const previousIcon = section.icon;
    const oldSlug = section.slug?.trim().toLowerCase() || '';

    if (dto.slug !== undefined && dto.slug.trim() !== '') {
      const nextSlug = dto.slug.trim().toLowerCase();
      if (nextSlug !== oldSlug) {
        const validation = validateSectionSlug(nextSlug);
        if (!validation.valid) {
          throw new BadRequestException(validation.message);
        }
        const takenByOthers = await this.collectTakenSectionSlugs(section._id);
        if (takenByOthers.has(nextSlug)) {
          throw new BadRequestException(
            `الرابط المختصر (${nextSlug}) مستخدم بالفعل في قسم آخر أو ضمن الروابط السابقة لقسم آخر.`,
          );
        }

        const prevSet = new Set(
          Array.isArray(section.previousSlugs) ? section.previousSlugs : [],
        );
        if (oldSlug) {
          prevSet.add(oldSlug);
        }
        prevSet.delete(nextSlug);

        section.slug = nextSlug;
        section.previousSlugs = Array.from(prevSet);
      }
    }

    if (dto.name !== undefined) section.name = dto.name.trim();
    if (dto.nameEn !== undefined) section.nameEn = dto.nameEn.trim();
    if (dto.description !== undefined) section.description = dto.description.trim();
    if (dto.icon !== undefined) section.icon = dto.icon.trim() || 'category';
    if (dto.isActive !== undefined) section.isActive = dto.isActive;
    if (dto.isVisible !== undefined) section.isVisible = dto.isVisible;
    if (dto.isArchived !== undefined) section.isArchived = dto.isArchived;
    if (dto.badgeText !== undefined) section.badgeText = dto.badgeText.trim();

    await section.save();

    if (
      dto.icon !== undefined &&
      previousIcon &&
      previousIcon.startsWith('/uploads/') &&
      previousIcon !== section.icon
    ) {
      await this.deleteStoreImageIfUnreferenced(previousIcon);
    }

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

    await this.invalidateStorefrontCache();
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
      await this.invalidateStorefrontCache();
      return { archived: true };
    }

    const previousIcon = section.icon;
    await this.sectionModel.deleteOne({ _id: section._id }).exec();
    if (previousIcon && previousIcon.startsWith('/uploads/')) {
      await this.deleteStoreImageIfUnreferenced(previousIcon);
    }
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
    await this.invalidateStorefrontCache();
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
    const filter: Record<string, unknown> = {};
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
      isVisible: dto.isVisible ?? true,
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

    await this.invalidateStorefrontCache();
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

    const previousLogo = product.logo;
    const previousBanner = product.banner;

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
    if (dto.isVisible !== undefined) product.isVisible = dto.isVisible;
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
      product.markModified('fields');
    }
    if (dto.singlePrice !== undefined) {
      product.singlePrice = dto.singlePrice;
      product.markModified('singlePrice');
    }
    if (dto.packages !== undefined) {
      product.packages = dto.packages as unknown as Record<string, unknown>[];
      product.markModified('packages');
    }
    if (dto.servers !== undefined) {
      product.servers = dto.servers as unknown as Record<string, unknown>[];
      product.markModified('servers');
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

    if (
      dto.logo !== undefined &&
      previousLogo &&
      previousLogo.startsWith('/uploads/') &&
      previousLogo !== product.logo &&
      previousLogo !== product.banner
    ) {
      await this.deleteStoreImageIfUnreferenced(previousLogo);
    }

    if (
      dto.banner !== undefined &&
      previousBanner &&
      previousBanner.startsWith('/uploads/') &&
      previousBanner !== product.banner &&
      previousBanner !== product.logo
    ) {
      await this.deleteStoreImageIfUnreferenced(previousBanner);
    }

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

    await this.invalidateStorefrontCache();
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

    if (dto.isActive !== undefined) {
      product.isActive = dto.isActive;
    }
    if (dto.isVisible !== undefined) {
      product.isVisible = dto.isVisible;
    }
    await product.save();

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'store',
      action: 'store.product.status',
      entityId: product._id.toString(),
      summary: `تحديث حالة/ظهور المنتج: ${product.name}`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.invalidateStorefrontCache();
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

    const updateSet: Record<string, boolean> =
      dto.action === 'activate'
        ? { isActive: true }
        : dto.action === 'deactivate'
          ? { isActive: false }
          : dto.action === 'show'
            ? { isVisible: true }
            : { isVisible: false };

    const result = await this.productModel
      .updateMany(
        { _id: trusted({ $in: validIds }) },
        { $set: updateSet },
      )
      .exec();

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'store',
      action: 'store.product.bulk_status',
      summary: `تحديث جماعي (${dto.action}) لـ ${result.modifiedCount} منتجات.`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.invalidateStorefrontCache();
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

      await this.invalidateStorefrontCache();
      return { archived: true };
    }

    const previousLogo = product.logo;
    const previousBanner = product.banner;
    await this.productModel.deleteOne({ _id: product._id }).exec();
    await this.mappingModel
      ?.deleteMany({ productId: product._id.toString() })
      .exec();

    if (previousLogo && previousLogo.startsWith('/uploads/')) {
      await this.deleteStoreImageIfUnreferenced(previousLogo);
    }
    if (
      previousBanner &&
      previousBanner.startsWith('/uploads/') &&
      previousBanner !== previousLogo
    ) {
      await this.deleteStoreImageIfUnreferenced(previousBanner);
    }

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

    await this.invalidateStorefrontCache();
    return { archived: false };
  }
}
