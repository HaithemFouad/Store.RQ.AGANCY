import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { trustFilter } from '../../common/utils/trusted-filter.util';
import type { AuthenticatedAdminContext } from '../../common/decorators/current-admin.decorator';
import {
  areDecimalPricesEqual,
  calculateOriginalCostDecimal,
  calculateSellPriceDecimal,
  calculateStoreProductImportPricing,
  convertProviderCostToStoreCurrency,
  formatProviderMoney,
  normalizeDecimalInput,
  parseDecimalToScaled,
  type ProviderPricingType,
  type ProviderProfitMode,
} from '../../common/utils/provider-pricing-decimal.util';
import type { RequestMeta } from '../../common/utils/request-meta.util';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  type ProviderAdapterContext,
  ProviderAdapterError,
  type ProviderCatalogProduct,
} from './adapters/provider-adapter.interface';
import { ProviderAdapterRegistry } from './adapters/provider-adapter.registry';
import { CredentialsService } from './credentials.service';
import {
  ProductChangeHistory,
  type ProductChangeHistoryDocument,
} from './schemas/product-change-history.schema';
import {
  ProductProviderMapping,
  type ProductProviderMappingDocument,
  type ProviderProductAvailability,
} from './schemas/product-provider-mapping.schema';
import {
  ProviderCategory,
  type ProviderCategoryDocument,
} from './schemas/provider-category.schema';
import {
  ProviderProduct,
  type ProviderProductDocument,
} from './schemas/provider-product.schema';
import {
  ServiceProvider,
  type ServiceProviderDocument,
} from './schemas/service-provider.schema';
import {
  StoreProduct,
  type StoreProductDocument,
} from './schemas/store-product.schema';

const DEFAULT_CATEGORY_ID = '__other__';
const DEFAULT_CATEGORY_NAME = 'منتجات أخرى';
const SYNC_LOCK_TTL_MS = 5 * 60 * 1000;

export function calculateSellingPrice(
  providerCost: number | string,
  profitMarginPct: number,
): number {
  const numericCost = Number(providerCost);
  const precision =
    Number.isFinite(numericCost) && Math.abs(numericCost) > 0 && Math.abs(numericCost) < 1
      ? 6
      : 2;
  return calculateSellPriceDecimal(providerCost, profitMarginPct, precision);
}

function resolveNormalizedAvailability(
  item: ProviderCatalogProduct,
): ProviderProductAvailability {
  if (item.availability) return item.availability;
  if (item.available === true) return 'available';
  if (item.available === false) return 'unavailable';
  return 'unknown';
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

@Injectable()
export class ProviderCatalogSyncService {
  private readonly logger = new Logger(ProviderCatalogSyncService.name);

  constructor(
    @InjectModel(ServiceProvider.name)
    private readonly providerModel: Model<ServiceProviderDocument>,
    @InjectModel(ProviderCategory.name)
    private readonly categoryModel: Model<ProviderCategoryDocument>,
    @InjectModel(ProviderProduct.name)
    private readonly providerProductModel: Model<ProviderProductDocument>,
    @InjectModel(ProductProviderMapping.name)
    private readonly mappingModel: Model<ProductProviderMappingDocument>,
    @InjectModel(StoreProduct.name)
    private readonly storeProductModel: Model<StoreProductDocument>,
    @InjectModel(ProductChangeHistory.name)
    private readonly changeHistoryModel: Model<ProductChangeHistoryDocument>,
    private readonly credentialsService: CredentialsService,
    private readonly adapterRegistry: ProviderAdapterRegistry,
    private readonly auditLogsService: AuditLogsService,
    @InjectConnection()
    private readonly connection: Connection,
  ) {}

  private resolveEffectiveProductPricing(
    product: {
      costPrice: number;
      currency?: string | null;
      pricingType?: string | null;
      pricingOverride?: {
        pricingType?: ProviderPricingType;
        sourceCurrency?: string | null;
      } | null;
    },
    provider: {
      defaultSourceCurrency?: string | null;
      defaultPricingMode?: string | null;
    },
  ): {
    effectiveCurrency: string | null;
    effectivePricingType: ProviderPricingType | null;
    effectivePricingStatus: 'resolved' | 'needs_review';
  } {
    const effectiveCurrency =
      product.pricingOverride?.sourceCurrency?.trim().toUpperCase() ||
      product.currency?.trim().toUpperCase() ||
      provider.defaultSourceCurrency?.trim().toUpperCase() ||
      null;

    const detectedType =
      product.pricingType && product.pricingType !== 'unknown'
        ? (product.pricingType as ProviderPricingType)
        : null;

    const providerFallbackType =
      provider.defaultPricingMode &&
      provider.defaultPricingMode !== 'AUTO_FROM_PRODUCT'
        ? (provider.defaultPricingMode as ProviderPricingType)
        : null;

    const effectivePricingType: ProviderPricingType | null =
      product.pricingOverride?.pricingType ??
      detectedType ??
      providerFallbackType ??
      null;

    const effectivePricingStatus: 'resolved' | 'needs_review' =
      effectiveCurrency && effectivePricingType && product.costPrice > 0
        ? 'resolved'
        : 'needs_review';

    return {
      effectiveCurrency,
      effectivePricingType,
      effectivePricingStatus,
    };
  }

  private async getStoreUsdToEgpRate(): Promise<number | null> {
    try {
      const doc = await this.connection
        .collection('store_currency_settings')
        .findOne<{ ratePerUsd?: { toString(): string } | string | number | null }>({
          singletonKey: 'default',
        });
      if (!doc || doc.ratePerUsd === null || doc.ratePerUsd === undefined) {
        return null;
      }
      const rate = Number(doc.ratePerUsd.toString());
      return Number.isFinite(rate) && rate > 0 ? rate : null;
    } catch {
      return null;
    }
  }

  private resolveEgpAndUsdPrices(
    costPrice: number,
    costPriceRaw: string | null | undefined,
    currency: string | null | undefined,
    secondaryPrices: Record<string, number> | null | undefined,
    usdToEgpRate: number | null,
  ): {
    costPriceEgp: number | null;
    costPriceUsd: number | null;
    storeCostRaw: string | null;
    exchangeRateUsed: string | null;
  } {
    const normCurrency = currency?.trim().toUpperCase() || null;
    const rawAmount = costPriceRaw ?? normalizeDecimalInput(costPrice) ?? '0';

    let costPriceEgp: number | null =
      typeof secondaryPrices?.EGP === 'number' ? secondaryPrices.EGP : null;
    let costPriceUsd: number | null =
      typeof secondaryPrices?.USD === 'number' ? secondaryPrices.USD : null;
    let storeCostRaw: string | null = null;
    let exchangeRateUsed: string | null = null;

    if (normCurrency === 'EGP') {
      costPriceEgp = Number(rawAmount);
      storeCostRaw = rawAmount;
      exchangeRateUsed = '1';
      if (usdToEgpRate && usdToEgpRate > 0) {
        const convUsd = convertProviderCostToStoreCurrency({
          amountInProviderCurrency: rawAmount,
          providerCurrency: 'EGP',
          storeCurrency: 'USD',
          storeRatePerUsd: '1',
          providerCurrencyRatePerUsd: String(usdToEgpRate),
          targetDecimals: 6,
        });
        if (convUsd) costPriceUsd = convUsd.storeCostNumber;
      }
    } else if (normCurrency === 'USD') {
      costPriceUsd = Number(rawAmount);
      if (usdToEgpRate && usdToEgpRate > 0) {
        const convEgp = convertProviderCostToStoreCurrency({
          amountInProviderCurrency: rawAmount,
          providerCurrency: 'USD',
          storeCurrency: 'EGP',
          storeRatePerUsd: String(usdToEgpRate),
          targetDecimals: 8,
        });
        if (convEgp) {
          costPriceEgp = convEgp.storeCostNumber;
          storeCostRaw = convEgp.storeCostRaw;
          exchangeRateUsed = convEgp.exchangeRateUsed;
        }
      }
    }

    return { costPriceEgp, costPriceUsd, storeCostRaw, exchangeRateUsed };
  }

  private async buildAdapterContext(
    provider: ServiceProviderDocument,
  ): Promise<ProviderAdapterContext> {
    const credentials =
      (await this.credentialsService.getDecryptedCredentialsInternal(
        provider._id,
      )) ?? {};

    return {
      providerId: provider._id.toString(),
      code: provider.code,
      baseUrl: provider.baseUrl,
      timeoutMs: provider.timeoutMs,
      authType: provider.authType,
      authParamName: provider.authParamName,
      defaultSourceCurrency: provider.defaultSourceCurrency ?? null,
      defaultPricingMode: provider.defaultPricingMode ?? 'AUTO_FROM_PRODUCT',
      endpoints: {
        profile: provider.profileEndpoint || undefined,
        products: provider.productsEndpoint || undefined,
        order: provider.orderEndpoint || undefined,
        status: provider.statusEndpoint || undefined,
      },
      credentials,
    };
  }

  private async acquireSyncLock(
    providerId: Types.ObjectId,
  ): Promise<ServiceProviderDocument | null> {
    const now = new Date();
    const lockUntil = new Date(now.getTime() + SYNC_LOCK_TTL_MS);

    const lockedDoc = await this.providerModel.collection.findOneAndUpdate(
      {
        _id: providerId,
        $or: [
          { syncLockUntil: null },
          { syncLockUntil: { $exists: false } },
          { syncLockUntil: { $lt: now } },
        ],
      },
      {
        $set: {
          syncStatus: 'running',
          syncLockUntil: lockUntil,
          syncError: null,
        },
      },
      { returnDocument: 'after' },
    );

    if (!lockedDoc) return null;
    return this.providerModel.findById(providerId).exec();
  }

  private async releaseSyncLock(
    providerId: Types.ObjectId,
    updates: Record<string, unknown>,
  ): Promise<void> {
    await this.providerModel
      .updateOne(
        { _id: providerId },
        {
          $set: {
            syncLockUntil: null,
            ...updates,
          },
        },
      )
      .exec();
  }

  private async fetchCatalogWithRetry(
    provider: ServiceProviderDocument,
    maxRetries = 2,
  ): Promise<ProviderCatalogProduct[]> {
    const adapter = this.adapterRegistry.getAdapter(provider.adapterType);
    const ctx = await this.buildAdapterContext(provider);

    let attempt = 0;
    while (true) {
      try {
        return await adapter.fetchCatalog(ctx);
      } catch (err) {
        const isRetryable =
          err instanceof ProviderAdapterError && err.isRetryable;
        if (!isRetryable || attempt >= maxRetries) {
          throw err;
        }
        attempt += 1;
        const delayMs =
          err instanceof ProviderAdapterError && err.retryAfterSeconds
            ? Math.min(err.retryAfterSeconds * 1000, 5000)
            : 300 * attempt;
        await sleep(delayMs);
      }
    }
  }

  private resolveCategoryForItem(item: ProviderCatalogProduct): {
    categoryId: string;
    categoryName: string;
    isDefault: boolean;
  } {
    const rawName = item.categoryLabel?.trim() || '';
    const rawId = item.categoryId?.trim() || '';

    if (!rawName && !rawId) {
      return {
        categoryId: DEFAULT_CATEGORY_ID,
        categoryName: DEFAULT_CATEGORY_NAME,
        isDefault: true,
      };
    }

    // Keep distinct categories separate using external id or exact normalized category label
    const categoryName = rawName || `قسم ${rawId}`;
    const categoryId = rawId
      ? `cat_${rawId}`
      : `label_${categoryName.toLowerCase()}`;
    return {
      categoryId,
      categoryName,
      isDefault: false,
    };
  }

  /**
   * "جلب جميع المنتجات": Fetches full catalog from external provider once,
   * caches categories & products in MongoDB, and returns cached view.
   */
  async fetchAndCacheFullCatalog(
    id: string,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }
    const existing = await this.providerModel.findById(id).exec();
    if (!existing) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }

    const lockedProvider = await this.acquireSyncLock(existing._id);
    if (!lockedProvider) {
      throw new ConflictException(
        'عملية جلب أو مزامنة قيد التنفيذ بالفعل لهذا المزود.',
      );
    }

    const now = new Date();
    try {
      const items = await this.fetchCatalogWithRetry(lockedProvider);

      const categoryMap = new Map<
        string,
        { name: string; isDefault: boolean; count: number }
      >();

      for (const item of items) {
        if (!item.externalId) continue;
        const cat = this.resolveCategoryForItem(item);
        const existingCat = categoryMap.get(cat.categoryId);
        if (existingCat) {
          existingCat.count += 1;
        } else {
          categoryMap.set(cat.categoryId, {
            name: cat.categoryName,
            isDefault: cat.isDefault,
            count: 1,
          });
        }

        const costPrice =
          item.price !== undefined && Number.isFinite(item.price)
            ? item.price
            : 0;
        const availability = resolveNormalizedAvailability(item);

        await this.providerProductModel
          .findOneAndUpdate(
            { providerId: existing._id, externalId: item.externalId },
            {
              $set: {
                name: item.name,
                categoryId: cat.categoryId,
                categoryName: cat.categoryName,
                costPrice,
                costPriceRaw:
                  item.costPriceRaw ?? normalizeDecimalInput(costPrice) ?? '0',
                currency: item.currency ?? null,
                pricingType: item.pricingType ?? 'FIXED_PACKAGE_PRICE',
                quantityMode: item.quantityMode ?? 'none',
                pricingStatus:
                  item.pricingStatus ??
                  (item.currency ? 'resolved' : 'needs_review'),
                allowedQuantities: item.allowedQuantities ?? [],
                secondaryPrices: item.secondaryPrices ?? null,
                localDisplayPrices: item.localDisplayPrices ?? null,
                minQuantity: item.minQuantity ?? null,
                maxQuantity: item.maxQuantity ?? null,
                availability,
                params: item.params ?? [],
                raw:
                  item.raw && typeof item.raw === 'object'
                    ? (item.raw as Record<string, unknown>)
                    : null,
                lastFetchedAt: now,
              },
            },
            { upsert: true, new: true },
          )
          .exec();
      }

      // Upsert categories and update counts from cached products
      const allCachedProducts = await this.providerProductModel
        .find({ providerId: existing._id })
        .exec();

      const actualCounts = new Map<
        string,
        { name: string; count: number; isDefault: boolean }
      >();
      for (const prod of allCachedProducts) {
        const entry = actualCounts.get(prod.categoryId);
        if (entry) {
          entry.count += 1;
        } else {
          actualCounts.set(prod.categoryId, {
            name: prod.categoryName,
            count: 1,
            isDefault: prod.categoryId === DEFAULT_CATEGORY_ID,
          });
        }
      }

      for (const [extCatId, info] of actualCounts.entries()) {
        await this.categoryModel
          .findOneAndUpdate(
            { providerId: existing._id, externalCategoryId: extCatId },
            {
              $set: {
                name: info.name,
                productCount: info.count,
                isDefault: info.isDefault,
                lastFetchedAt: now,
              },
            },
            { upsert: true },
          )
          .exec();
      }

      const activeCategoryIds = Array.from(actualCounts.keys());
      await this.categoryModel.collection.deleteMany({
        providerId: existing._id,
        externalCategoryId: { $nin: activeCategoryIds },
      });

      await this.releaseSyncLock(existing._id, {
        lastCatalogFetchAt: now,
        syncStatus: 'success',
        syncError: null,
        lastError: null,
      });

      await this.auditLogsService.record({
        actorId: admin.id,
        actorEmail: admin.email,
        module: 'مزودو الخدمات',
        action: 'جلب جميع منتجات المزود',
        entityId: existing._id.toString(),
        summary: `تم جلب وتخزين ${items.length} منتجاً من المزود (${existing.name}).`,
        result: 'success',
        ...meta,
      });

      return this.getCachedCatalog(id);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'فشل جلب كتالوج المنتجات.';
      await this.releaseSyncLock(existing._id, {
        syncStatus: 'failed',
        syncError: msg,
        lastError: msg,
      });

      if (err instanceof ProviderAdapterError) {
        const status =
          err.statusCode && err.statusCode >= 400 && err.statusCode < 600
            ? err.statusCode
            : 502;
        throw new HttpException(err.message, status);
      }
      throw err;
    }
  }

  /**
   * Reads locally cached categories and products from MongoDB.
   * NEVER triggers an external HTTP request to the provider.
   */
  async getCachedCatalog(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }
    const provider = await this.providerModel.findById(id).exec();
    if (!provider) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }

    const [categories, products, mappings, usdToEgpRate] = await Promise.all([
      this.categoryModel
        .find({ providerId: provider._id })
        .sort({ isDefault: 1, name: 1 })
        .exec(),
      this.providerProductModel
        .find({ providerId: provider._id })
        .sort({ categoryName: 1, name: 1 })
        .exec(),
      this.mappingModel.find({ providerId: provider._id }).exec(),
      this.getStoreUsdToEgpRate(),
    ]);

    const productObjectIds = mappings
      .map((m) => m.productId)
      .filter((pid) => Types.ObjectId.isValid(pid))
      .map((pid) => new Types.ObjectId(pid));
    const existingStoreProducts =
      productObjectIds.length > 0
        ? await this.storeProductModel
            .find(
              trustFilter({
                _id: { $in: productObjectIds },
                isArchived: { $ne: true },
              }),
            )
            .select('_id')
            .lean()
            .exec()
        : [];
    const activeStoreProductIds = new Set(
      existingStoreProducts.map((sp) => sp._id.toString()),
    );

    const orphanMappingIds: Types.ObjectId[] = [];
    const mappingByExternalId = new Map<
      string,
      ProductProviderMappingDocument
    >();
    for (const m of mappings) {
      if (!activeStoreProductIds.has(m.productId)) {
        orphanMappingIds.push(m._id);
        continue;
      }
      if (m.externalProductId) {
        mappingByExternalId.set(m.externalProductId, m);
      }
    }
    if (orphanMappingIds.length > 0) {
      await this.mappingModel
        .deleteMany(trustFilter({ _id: { $in: orphanMappingIds } }))
        .exec();
    }

    return {
      providerId: provider._id.toString(),
      providerName: provider.name,
      lastCatalogFetchAt: provider.lastCatalogFetchAt,
      lastSyncedAt: provider.lastSyncedAt,
      syncStatus: provider.syncStatus,
      syncError: provider.syncError,
      autoSyncEnabled: provider.autoSyncEnabled,
      lastSyncStats: provider.lastSyncStats,
      categories: categories.map((c) => ({
        id: c._id.toString(),
        externalCategoryId: c.externalCategoryId,
        name: c.name,
        productCount: c.productCount,
        isDefault: c.isDefault,
        lastFetchedAt: c.lastFetchedAt,
      })),
      products: products.map((p) => {
        const mapping = mappingByExternalId.get(p.externalId);
        const {
          effectiveCurrency,
          effectivePricingType,
          effectivePricingStatus,
        } = this.resolveEffectiveProductPricing(p, provider);
        const rawCostStr =
          p.costPriceRaw ?? normalizeDecimalInput(p.costPrice) ?? '0';
        const { costPriceEgp, costPriceUsd } = this.resolveEgpAndUsdPrices(
          p.costPrice,
          rawCostStr,
          effectiveCurrency,
          p.secondaryPrices,
          usdToEgpRate,
        );

        let minQuantityForCalc: number | null = null;
        let minQuantityTotalRaw: string | null = null;
        let minQuantityTotalDisplay: string | null = null;
        let minQuantityTotalEgp: string | null = null;

        if (
          effectiveCurrency &&
          effectivePricingType &&
          Number(rawCostStr) > 0
        ) {
          const targetQty =
            effectivePricingType === 'FIXED_PACKAGE_PRICE'
              ? 1
              : effectivePricingType === 'QUANTITY_BASED_PRICE'
                ? (p.allowedQuantities?.[0] ?? p.minQuantity ?? 1)
                : (p.minQuantity ?? 1);

          try {
            const origMinCost = calculateOriginalCostDecimal({
              pricingType: effectivePricingType,
              baseAmount: rawCostStr,
              quantity: targetQty,
              allowedQuantities: p.allowedQuantities,
            });
            minQuantityForCalc = origMinCost.quantityUsed;
            minQuantityTotalRaw = origMinCost.amountRaw;
            minQuantityTotalDisplay = formatProviderMoney(
              origMinCost.amountRaw,
              effectiveCurrency,
            );

            const convertedMin = convertProviderCostToStoreCurrency({
              amountInProviderCurrency: origMinCost.amountRaw,
              providerCurrency: effectiveCurrency,
              storeCurrency: 'EGP',
              storeRatePerUsd: usdToEgpRate ? String(usdToEgpRate) : null,
              targetDecimals: 4,
            });
            if (convertedMin) {
              minQuantityTotalEgp = convertedMin.storeCostRaw;
            }
          } catch {
            // Keep null if product requires custom review
          }
        }

        return {
          id: p._id.toString(),
          externalId: p.externalId,
          name: p.name,
          categoryId: p.categoryId,
          categoryLabel: p.categoryName,
          costPrice: p.costPrice,
          costPriceRaw: rawCostStr,
          price: p.costPrice,
          currency: effectiveCurrency,
          pricingType: effectivePricingType,
          quantityMode: p.quantityMode ?? 'none',
          pricingStatus: effectivePricingStatus,
          allowedQuantities: p.allowedQuantities ?? [],
          pricingOverride: p.pricingOverride ?? null,
          costPriceEgp,
          costPriceUsd,
          minQuantityForCalc,
          minQuantityTotalRaw,
          minQuantityTotalDisplay,
          minQuantityTotalEgp,
          secondaryPrices: p.secondaryPrices ?? null,
          localDisplayPrices: p.localDisplayPrices ?? null,
          minQuantity: p.minQuantity ?? null,
          maxQuantity: p.maxQuantity ?? null,
          availability: p.availability,
          available: p.availability !== 'unavailable',
          params: p.params,
          lastFetchedAt: p.lastFetchedAt,
          lastSyncedAt: p.lastSyncedAt,
          addedToStore: Boolean(mapping),
          mappingId: mapping ? mapping._id.toString() : null,
          storeProductId: mapping ? mapping.productId : null,
          profitMarginPct: mapping ? mapping.profitMarginPct : null,
          calculatedSellPrice: mapping ? mapping.calculatedSellPrice : null,
          isAvailableForPurchase: mapping
            ? mapping.isAvailableForPurchase
            : p.availability !== 'unavailable',
        };
      }),
    };
  }

  /**
   * Adds a cached ProviderProduct to the Store with independent Profit Margin %.
   * Prevents duplicate additions of the same provider product.
   */
  async previewProviderProductImport(
    providerId: string,
    input: {
      externalProductId: string;
      costRatePerUsd?: string;
      profitMode?: ProviderProfitMode;
      profitPct?: number;
      minProfitEgp?: string;
      quantity?: number;
    },
  ) {
    if (
      !input.profitMode ||
      input.profitPct === undefined ||
      input.profitPct === null ||
      !Number.isFinite(input.profitPct) ||
      input.profitPct < 0
    ) {
      throw new BadRequestException('حدد نوع وقيمة الربح أولاً.');
    }
    if (!Types.ObjectId.isValid(providerId)) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }
    const provider = await this.providerModel.findById(providerId).exec();
    if (!provider) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }

    const providerProduct = await this.providerProductModel
      .findOne({
        providerId: provider._id,
        externalId: input.externalProductId.trim(),
      })
      .exec();

    if (!providerProduct) {
      throw new NotFoundException(
        'منتج المزود غير موجود في الكتالوج المحلي. يرجى جلب المنتجات أولاً.',
      );
    }

    const { effectiveCurrency, effectivePricingType } =
      this.resolveEffectiveProductPricing(providerProduct, provider);

    if (!effectiveCurrency || !effectivePricingType) {
      throw new BadRequestException(
        'بيانات العملة أو نوع التسعير غير مكتملة لهذا المنتج؛ يرجى مراجعته أولاً.',
      );
    }

    const storeRatePerUsd = await this.getStoreUsdToEgpRate();
    const effectiveRate =
      input.costRatePerUsd?.trim() ||
      (storeRatePerUsd ? String(storeRatePerUsd) : '');

    if (!effectiveRate) {
      throw new BadRequestException(
        'سعر صرف الدولار للمتجر غير مضبوط؛ يرجى إدخال سعر الصرف المستخدم أو ضبطه في الأسعار الإضافية.',
      );
    }

    const defaultQty =
      effectivePricingType === 'FIXED_PACKAGE_PRICE'
        ? 1
        : effectivePricingType === 'QUANTITY_BASED_PRICE'
          ? (providerProduct.allowedQuantities?.[0] ??
            providerProduct.minQuantity ??
            1)
          : (providerProduct.minQuantity ?? 1);

    const targetQty = input.quantity ?? defaultQty;
    const rawAmount =
      providerProduct.costPriceRaw ??
      normalizeDecimalInput(providerProduct.costPrice) ??
      '0';

    const calc = calculateStoreProductImportPricing({
      pricingType: effectivePricingType,
      baseAmountRaw: rawAmount,
      providerCurrency: effectiveCurrency,
      quantity: targetQty,
      allowedQuantities: providerProduct.allowedQuantities,
      costRatePerUsd: effectiveRate,
      profitMode: input.profitMode,
      profitPct: input.profitPct,
      minProfitEgp: input.minProfitEgp,
      storeCurrency: 'EGP',
    });

    const warnings = [...calc.warnings];
    if (
      storeRatePerUsd &&
      Number(calc.costRatePerUsd) < Number(storeRatePerUsd)
    ) {
      warnings.push(
        `سعر الصرف المدخل (${calc.costRatePerUsd}) أقل من سعر صرف المتجر الحالي (${storeRatePerUsd})؛ قد يقلص ذلك الربح الفعلي.`,
      );
    }

    let cbeSellEgp: string | null = null;
    let differsFromCbeOverHalfPct = false;
    try {
      const cbeDoc = await this.connection
        .collection('cbe_reference_rates')
        .findOne<{ rate?: string | null }>({ singletonKey: 'USD_EGP' });
      if (cbeDoc?.rate && effectiveCurrency === 'USD') {
        const convCbe = convertProviderCostToStoreCurrency({
          amountInProviderCurrency: calc.totalSellOriginalRaw,
          providerCurrency: 'USD',
          storeCurrency: 'EGP',
          storeRatePerUsd: cbeDoc.rate,
          targetDecimals: 2,
        });
        if (convCbe) {
          cbeSellEgp = convCbe.storeCostRaw;
          const storedScaled = parseDecimalToScaled(calc.totalSellEgp).scaled;
          const cbeScaled = parseDecimalToScaled(cbeSellEgp).scaled;
          if (cbeScaled > 0n) {
            const diff =
              storedScaled >= cbeScaled
                ? storedScaled - cbeScaled
                : cbeScaled - storedScaled;
            differsFromCbeOverHalfPct = diff * 1000n > cbeScaled * 5n;
          }
        }
      }
    } catch {
      // CBE reference rate is optional display-only
    }

    return {
      externalProductId: providerProduct.externalId,
      name: providerProduct.name,
      providerName: provider.name,
      storeRatePerUsd: storeRatePerUsd ? String(storeRatePerUsd) : null,
      cbeSellEgp,
      differsFromCbeOverHalfPct,
      ...calc,
      warnings,
    };
  }

  /**
   * Adds a cached ProviderProduct to the Store with independent Profit Margin % (using BigInt decimal calculation).
   * Prevents duplicate additions of the same provider product.
   */
  async addProviderProductToStore(
    providerId: string,
    input: {
      externalProductId: string;
      profitMarginPct: number;
      profitMode?: ProviderProfitMode;
      costRatePerUsd?: string;
      minProfitEgp?: string;
      quantity?: number;
      name?: string;
      sectionId?: string;
      description?: string;
    },
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    if (!Types.ObjectId.isValid(providerId)) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }
    const provider = await this.providerModel.findById(providerId).exec();
    if (!provider) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }

    const providerProduct = await this.providerProductModel
      .findOne({
        providerId: provider._id,
        externalId: input.externalProductId.trim(),
      })
      .exec();

    if (!providerProduct) {
      throw new NotFoundException(
        'منتج المزود غير موجود في الكتالوج المحلي. يرجى جلب المنتجات أولاً.',
      );
    }

    const existingMapping = await this.mappingModel
      .findOne({
        providerId: provider._id,
        externalProductId: providerProduct.externalId,
      })
      .exec();

    if (existingMapping) {
      throw new ConflictException(
        `هذا المنتج مضاف بالفعل إلى المتجر (معرف المتجر: ${existingMapping.productId}).`,
      );
    }

    const preview = await this.previewProviderProductImport(providerId, {
      externalProductId: input.externalProductId,
      costRatePerUsd: input.costRatePerUsd,
      profitMode: input.profitMode,
      profitPct: input.profitMarginPct,
      minProfitEgp: input.minProfitEgp,
      quantity: input.quantity,
    });

    const unitCostEgpNum = Number(preview.unitCostEgp);
    const unitSellEgpNum = Number(preview.unitSellEgp);
    const isAvailableForPurchase =
      providerProduct.availability !== 'unavailable';

    const minQty =
      typeof providerProduct.minQuantity === 'number' &&
      providerProduct.minQuantity >= 1
        ? providerProduct.minQuantity
        : 1;
    const maxQty =
      typeof providerProduct.maxQuantity === 'number' &&
      providerProduct.maxQuantity >= minQty
        ? providerProduct.maxQuantity
        : undefined;

    const storeProduct = await this.storeProductModel.create({
      name: input.name?.trim() || providerProduct.name,
      sectionId: input.sectionId?.trim() || providerProduct.categoryId,
      sku: `${provider.code}-${providerProduct.externalId}`,
      description: input.description?.trim() || '',
      providerId: provider._id,
      providerProductId: providerProduct._id,
      externalProductId: providerProduct.externalId,
      providerCategoryName: providerProduct.categoryName,
      providerLabel: provider.name,
      openingType: 'direct_modal',
      pricingType: 'single',
      fulfillment: 'auto',
      costPrice: unitCostEgpNum,
      profitMarginPct: input.profitMarginPct,
      profitMode: preview.profitMode,
      rateSnapshot: preview.costRatePerUsd,
      sellPrice: unitSellEgpNum,
      singlePrice: { costPrice: unitCostEgpNum, sellPrice: unitSellEgpNum },
      currency: 'EGP',
      fields:
        preview.pricingType === 'FIXED_PACKAGE_PRICE'
          ? [
              {
                id: 'fld-default-userid',
                label: 'معرف المستخدم (User ID)',
                kind: 'user_id',
                placeholder: 'أدخل معرف الحساب أو الـ ID',
                required: true,
                order: 1,
              },
            ]
          : [
              {
                id: 'fld-default-qty',
                label: 'الكمية المطلوبة',
                kind: 'quantity',
                placeholder: `أدخل الكمية (الحد الأدنى ${minQty})`,
                required: true,
                min: minQty,
                ...(maxQty !== undefined ? { max: maxQty } : {}),
                order: 1,
              },
              {
                id: 'fld-default-userid',
                label: 'معرف المستخدم (User ID)',
                kind: 'user_id',
                placeholder: 'أدخل معرف الحساب أو الـ ID',
                required: true,
                order: 2,
              },
            ],
      availability: providerProduct.availability,
      isAvailableForPurchase,
      isActive: true,
      lastSyncedAt: new Date(),
    });

    const mapping = await this.mappingModel.create({
      productId: storeProduct._id.toString(),
      productName: storeProduct.name,
      sectionId: storeProduct.sectionId,
      providerId: provider._id,
      providerProductId: providerProduct._id,
      externalProductId: providerProduct.externalId,
      providerCategoryName: providerProduct.categoryName,
      providerCost: unitCostEgpNum,
      providerCostRaw: preview.unitCostOriginalRaw,
      providerCurrency: preview.providerCurrency,
      pricingType: preview.pricingType,
      exchangeRateUsed: preview.costRatePerUsd,
      rateSnapshot: preview.costRatePerUsd,
      profitMode: preview.profitMode,
      minProfitEgp:
        input.minProfitEgp && Number.isFinite(Number(input.minProfitEgp))
          ? Number(input.minProfitEgp)
          : null,
      profitMarginPct: input.profitMarginPct,
      calculatedSellPrice: unitSellEgpNum,
      availability: providerProduct.availability,
      isAvailableForPurchase,
      lastSyncedAt: new Date(),
      role: 'primary',
      priority: 1,
      isEnabled: true,
      mappingStatus: 'mapped',
    });

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'مزودو الخدمات',
      action: 'إضافة منتج مزود إلى المتجر',
      entityId: storeProduct._id.toString(),
      summary: `تمت إضافة (${storeProduct.name}) للمتجر بإجمالي تكلفة ${preview.totalCostEgp} ج.م وإجمالي بيع ${preview.totalSellEgp} ج.م (${preview.profitMode} ${input.profitMarginPct}%).`,
      result: 'success',
      ...meta,
    });

    return {
      storeProduct: {
        id: storeProduct._id.toString(),
        name: storeProduct.name,
        sectionId: storeProduct.sectionId,
        providerId: provider._id.toString(),
        providerName: provider.name,
        externalProductId: storeProduct.externalProductId,
        providerCategoryName: storeProduct.providerCategoryName,
        costPrice: storeProduct.costPrice,
        profitMarginPct: storeProduct.profitMarginPct,
        sellPrice: storeProduct.sellPrice,
        currency: storeProduct.currency,
        availability: storeProduct.availability,
        isAvailableForPurchase: storeProduct.isAvailableForPurchase,
        lastSyncedAt: storeProduct.lastSyncedAt,
      },
      mappingId: mapping._id.toString(),
      preview,
    };
  }

  /**
   * Updates Profit Margin % for a store product mapping and immediately recalculates Selling Price.
   */
  async updateMappingProfitMargin(
    mappingId: string,
    profitMarginPct: number,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    if (!Types.ObjectId.isValid(mappingId)) {
      throw new NotFoundException('ربط المنتج غير موجود.');
    }
    const mapping = await this.mappingModel.findById(mappingId).exec();
    if (!mapping) {
      throw new NotFoundException('ربط المنتج غير موجود.');
    }

    const oldSellPrice = mapping.calculatedSellPrice;
    const newSellPrice = calculateSellingPrice(
      mapping.providerCost,
      profitMarginPct,
    );

    mapping.profitMarginPct = profitMarginPct;
    mapping.calculatedSellPrice = newSellPrice;
    await mapping.save();

    if (Types.ObjectId.isValid(mapping.productId)) {
      await this.storeProductModel
        .updateOne(
          { _id: new Types.ObjectId(mapping.productId) },
          {
            $set: {
              profitMarginPct,
              sellPrice: newSellPrice,
            },
          },
        )
        .exec();
    }

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'مزودو الخدمات',
      action: 'تعديل نسبة ربح المنتج',
      entityId: mapping._id.toString(),
      summary: `تعديل نسبة ربح (${mapping.productName}) إلى ${profitMarginPct}% (سعر البيع: ${oldSellPrice} -> ${newSellPrice}).`,
      result: 'success',
      ...meta,
    });

    return {
      mappingId: mapping._id.toString(),
      productId: mapping.productId,
      providerCost: mapping.providerCost,
      profitMarginPct: mapping.profitMarginPct,
      calculatedSellPrice: mapping.calculatedSellPrice,
    };
  }

  async listStoreProducts(providerId?: string) {
    const filter: Record<string, unknown> = {};
    if (providerId) {
      if (!Types.ObjectId.isValid(providerId)) {
        throw new NotFoundException('مزود الخدمة غير موجود.');
      }
      filter.providerId = new Types.ObjectId(providerId);
    }

    const items = await this.storeProductModel
      .find(filter)
      .sort({ createdAt: -1 })
      .exec();

    return items.map((p) => ({
      id: p._id.toString(),
      name: p.name,
      sectionId: p.sectionId,
      sku: p.sku,
      providerId: p.providerId ? p.providerId.toString() : null,
      externalProductId: p.externalProductId,
      providerCategoryName: p.providerCategoryName,
      costPrice: p.costPrice,
      profitMarginPct: p.profitMarginPct,
      sellPrice: p.sellPrice,
      currency: p.currency,
      availability: p.availability,
      isAvailableForPurchase: p.isAvailableForPurchase,
      isActive: p.isActive,
      lastSyncedAt: p.lastSyncedAt,
    }));
  }

  /**
   * Prevents purchasing a product whose provider availability is `unavailable`.
   */
  async assertProductAvailableForPurchase(productId: string) {
    if (!Types.ObjectId.isValid(productId)) {
      throw new NotFoundException('المنتج غير موجود.');
    }
    const product = await this.storeProductModel.findById(productId).exec();
    if (!product) {
      throw new NotFoundException('المنتج غير موجود.');
    }
    if (!product.isActive) {
      throw new BadRequestException('هذا المنتج غير مفعل حالياً.');
    }
    if (
      product.availability === 'unavailable' ||
      !product.isAvailableForPurchase
    ) {
      throw new BadRequestException(
        'المنتج غير متاح حالياً لدى المزود ولا يمكن إتمام الشراء.',
      );
    }
    return product;
  }

  /**
   * Syncs prices and availability for a single provider with locking, retry policy,
   * change history logging, and automatic sell-price recalculation preserving profitMarginPct.
   */
  async syncProviderPricesAndAvailability(
    providerId: string,
    trigger: 'manual' | 'scheduled',
    admin?: AuthenticatedAdminContext,
    meta?: RequestMeta,
  ) {
    if (!Types.ObjectId.isValid(providerId)) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }
    const provider = await this.providerModel.findById(providerId).exec();
    if (!provider) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }
    if (provider.integrationType !== 'api' || provider.adapterType === 'manual') {
      throw new BadRequestException('المزود اليدوي لا يدعم المزامنة التلقائية.');
    }

    const lockedProvider = await this.acquireSyncLock(provider._id);
    if (!lockedProvider) {
      if (trigger === 'manual') {
        throw new ConflictException(
          'عملية مزامنة قيد التنفيذ بالفعل لهذا المزود.',
        );
      }
      return null;
    }

    const now = new Date();
    let reviewedCount = 0;
    let priceChangedCount = 0;
    let becameUnavailableCount = 0;
    let becameAvailableCount = 0;

    try {
      const [remoteItems, cachedProducts, mappings, usdToEgpRate] =
        await Promise.all([
          this.fetchCatalogWithRetry(lockedProvider),
          this.providerProductModel.find({ providerId: provider._id }).exec(),
          this.mappingModel.find({ providerId: provider._id }).exec(),
          this.getStoreUsdToEgpRate(),
        ]);

      const cachedByExtId = new Map<string, ProviderProductDocument>();
      for (const cp of cachedProducts) {
        cachedByExtId.set(cp.externalId, cp);
      }

      const mappingByExtId = new Map<string, ProductProviderMappingDocument>();
      for (const m of mappings) {
        if (m.externalProductId) {
          mappingByExtId.set(m.externalProductId, m);
        }
      }

      for (const item of remoteItems) {
        if (!item.externalId) continue;
        reviewedCount += 1;

        const newCost =
          item.price !== undefined && Number.isFinite(item.price)
            ? item.price
            : undefined;
        const newAvailability = resolveNormalizedAvailability(item);
        const cat = this.resolveCategoryForItem(item);

        const existingCached = cachedByExtId.get(item.externalId);
        const linkedMapping = mappingByExtId.get(item.externalId);

        if (!existingCached) {
          await this.providerProductModel.create({
            providerId: provider._id,
            externalId: item.externalId,
            name: item.name,
            categoryId: cat.categoryId,
            categoryName: cat.categoryName,
            costPrice: newCost ?? 0,
            costPriceRaw:
              item.costPriceRaw ??
              (newCost !== undefined ? normalizeDecimalInput(newCost) : '0') ??
              '0',
            currency: item.currency ?? null,
            pricingType: item.pricingType ?? 'FIXED_PACKAGE_PRICE',
            quantityMode: item.quantityMode ?? 'none',
            pricingStatus:
              item.pricingStatus ??
              (item.currency ? 'resolved' : 'needs_review'),
            allowedQuantities: item.allowedQuantities ?? [],
            secondaryPrices: item.secondaryPrices ?? null,
            localDisplayPrices: item.localDisplayPrices ?? null,
            minQuantity: item.minQuantity ?? null,
            maxQuantity: item.maxQuantity ?? null,
            availability: newAvailability,
            params: item.params ?? [],
            raw:
              item.raw && typeof item.raw === 'object'
                ? (item.raw as Record<string, unknown>)
                : null,
            lastFetchedAt: now,
            lastSyncedAt: now,
          });
          continue;
        }

        const oldCost = existingCached.costPrice;
        const oldCostRaw =
          existingCached.costPriceRaw ??
          normalizeDecimalInput(existingCached.costPrice) ??
          '0';
        const newCostRaw =
          item.costPriceRaw ??
          (newCost !== undefined ? normalizeDecimalInput(newCost) : null);
        const oldAvailability = existingCached.availability;

        const priceChanged =
          newCost !== undefined &&
          newCostRaw !== null &&
          !areDecimalPricesEqual(oldCostRaw, newCostRaw);
        const availabilityChanged =
          newAvailability !== 'unknown' && newAvailability !== oldAvailability;

        if (priceChanged && newCost !== undefined && newCostRaw !== null) {
          priceChangedCount += 1;
          existingCached.costPrice = newCost;
          existingCached.costPriceRaw = newCostRaw;
        }

        // Refresh metadata without touching existingCached.pricingOverride
        if (item.currency !== undefined) {
          existingCached.currency = item.currency;
        }
        if (item.pricingType) {
          existingCached.pricingType = item.pricingType;
        }
        if (item.quantityMode) {
          existingCached.quantityMode = item.quantityMode;
        }
        if (item.allowedQuantities) {
          existingCached.allowedQuantities = item.allowedQuantities;
        }
        if (item.minQuantity !== undefined) {
          existingCached.minQuantity = item.minQuantity;
        }
        if (item.maxQuantity !== undefined) {
          existingCached.maxQuantity = item.maxQuantity;
        }
        const {
          effectiveCurrency: effectiveCurrencyAfterSync,
          effectivePricingType: effectivePricingTypeAfterSync,
          effectivePricingStatus: effectivePricingStatusAfterSync,
        } = this.resolveEffectiveProductPricing(existingCached, provider);
        existingCached.pricingStatus = effectivePricingStatusAfterSync;

        if (availabilityChanged) {
          if (newAvailability === 'unavailable') {
            becameUnavailableCount += 1;
          } else if (
            newAvailability === 'available' &&
            oldAvailability === 'unavailable'
          ) {
            becameAvailableCount += 1;
          }
          existingCached.availability = newAvailability;
        }

        existingCached.name = item.name || existingCached.name;
        existingCached.lastSyncedAt = now;
        await existingCached.save();

        if (linkedMapping) {
          let oldSellPrice = linkedMapping.calculatedSellPrice;
          let newSellPrice = linkedMapping.calculatedSellPrice;

          if (priceChanged && newCost !== undefined && newCostRaw !== null) {
            if (
              effectiveCurrencyAfterSync &&
              effectivePricingTypeAfterSync
            ) {
              const { costPriceEgp, exchangeRateUsed } =
                this.resolveEgpAndUsdPrices(
                  newCost,
                  newCostRaw,
                  effectiveCurrencyAfterSync,
                  existingCached.secondaryPrices,
                  usdToEgpRate,
                );

              if (costPriceEgp !== null) {
                const newStoreCost = costPriceEgp;

                // Preserve profitMarginPct strictly; recalculate selling price only!
                newSellPrice = calculateSellingPrice(
                  newStoreCost,
                  linkedMapping.profitMarginPct,
                );
                linkedMapping.providerCost = newStoreCost;
                linkedMapping.providerCostRaw = newCostRaw;
                linkedMapping.providerCurrency = effectiveCurrencyAfterSync;
                linkedMapping.pricingType = effectivePricingTypeAfterSync;
                if (exchangeRateUsed) {
                  linkedMapping.exchangeRateUsed = exchangeRateUsed;
                }
                linkedMapping.calculatedSellPrice = newSellPrice;

                if (Types.ObjectId.isValid(linkedMapping.productId)) {
                  await this.storeProductModel
                    .updateOne(
                      { _id: new Types.ObjectId(linkedMapping.productId) },
                      { $set: { costPrice: newStoreCost, sellPrice: newSellPrice, lastSyncedAt: now } },
                    )
                    .exec();
                }

                await this.changeHistoryModel.create({
                  providerId: provider._id,
                  providerName: provider.name,
                  productId: linkedMapping.productId,
                  providerProductId: existingCached._id,
                  productName: existingCached.name,
                  changeType: 'price_change',
                  oldPrice: oldCost,
                  newPrice: newStoreCost,
                  profitMarginPct: linkedMapping.profitMarginPct,
                  oldSellPrice,
                  newSellPrice,
                  changedAt: now,
                });
              }
            }
          }

          if (availabilityChanged) {
            const isAvailableForPurchase = newAvailability !== 'unavailable';
            linkedMapping.availability = newAvailability;
            linkedMapping.isAvailableForPurchase = isAvailableForPurchase;

            if (Types.ObjectId.isValid(linkedMapping.productId)) {
              await this.storeProductModel
                .updateOne(
                  { _id: new Types.ObjectId(linkedMapping.productId) },
                  {
                    $set: {
                      availability: newAvailability,
                      isAvailableForPurchase,
                      lastSyncedAt: now,
                    },
                  },
                )
                .exec();
            }

            await this.changeHistoryModel.create({
              providerId: provider._id,
              providerName: provider.name,
              productId: linkedMapping.productId,
              providerProductId: existingCached._id,
              productName: existingCached.name,
              changeType: 'availability_change',
              oldAvailability,
              newAvailability,
              changedAt: now,
            });
          }

          linkedMapping.lastSyncedAt = now;
          await linkedMapping.save();
        } else {
          // Record history even for unlinked catalog items so admin has full audit trail
          if (priceChanged && newCost !== undefined) {
            await this.changeHistoryModel.create({
              providerId: provider._id,
              providerName: provider.name,
              productId: null,
              providerProductId: existingCached._id,
              productName: existingCached.name,
              changeType: 'price_change',
              oldPrice: oldCost,
              newPrice: newCost,
              changedAt: now,
            });
          }
          if (availabilityChanged) {
            await this.changeHistoryModel.create({
              providerId: provider._id,
              providerName: provider.name,
              productId: null,
              providerProductId: existingCached._id,
              productName: existingCached.name,
              changeType: 'availability_change',
              oldAvailability,
              newAvailability,
              changedAt: now,
            });
          }
        }
      }

      const stats = {
        reviewedCount,
        priceChangedCount,
        becameUnavailableCount,
        becameAvailableCount,
      };

      await this.releaseSyncLock(provider._id, {
        lastSyncedAt: now,
        syncStatus: 'success',
        syncError: null,
        lastSyncStats: stats,
      });

      if (admin && meta) {
        await this.auditLogsService.record({
          actorId: admin.id,
          actorEmail: admin.email,
          module: 'مزودو الخدمات',
          action: 'مزامنة أسعار وتوفر المنتجات',
          entityId: provider._id.toString(),
          summary: `مزامنة (${provider.name}): مراجعة ${reviewedCount}، تغير سعر ${priceChangedCount}، غير متاح ${becameUnavailableCount}، عاد للتوفر ${becameAvailableCount}.`,
          result: 'success',
          ...meta,
        });
      }

      return {
        providerId: provider._id.toString(),
        lastSyncedAt: now,
        syncStatus: 'success' as const,
        stats,
      };
    } catch (err) {
      // IMPORTANT: Never mark products unavailable on connection/provider failure!
      const msg =
        err instanceof Error ? err.message : 'فشلت عملية المزامنة مع المزود.';
      this.logger.warn(`Sync failed for provider [${provider.code}]: ${msg}`);
      await this.releaseSyncLock(provider._id, {
        syncStatus: 'failed',
        syncError: msg,
      });

      if (trigger === 'manual') {
        if (err instanceof ProviderAdapterError) {
          const status =
            err.statusCode && err.statusCode >= 400 && err.statusCode < 600
              ? err.statusCode
              : 502;
          throw new HttpException(err.message, status);
        }
        throw err;
      }

      return {
        providerId: provider._id.toString(),
        syncStatus: 'failed' as const,
        error: msg,
      };
    }
  }

  async syncAllActiveProviders() {
    const candidates = await this.providerModel
      .find({
        status: 'active',
        integrationType: 'api',
      })
      .exec();

    const activeProviders = candidates.filter(
      (p) => p.adapterType !== 'manual' && p.autoSyncEnabled !== false,
    );

    const results: unknown[] = [];
    for (const p of activeProviders) {
      try {
        const res = await this.syncProviderPricesAndAvailability(
          p._id.toString(),
          'scheduled',
        );
        if (res) results.push(res);
      } catch (err) {
        this.logger.error(
          `Scheduled sync error for provider ${p.code}: ${err instanceof Error ? err.message : 'unknown'}`,
        );
      }
    }
    return results;
  }

  async updateSyncSettings(
    providerId: string,
    autoSyncEnabled: boolean,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    if (!Types.ObjectId.isValid(providerId)) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }
    const provider = await this.providerModel
      .findByIdAndUpdate(
        providerId,
        { $set: { autoSyncEnabled } },
        { new: true },
      )
      .exec();
    if (!provider) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'مزودو الخدمات',
      action: 'تحديث إعدادات المزامنة التلقائية',
      entityId: provider._id.toString(),
      summary: `تم ${autoSyncEnabled ? 'تفعيل' : 'إيقاف'} المزامنة التلقائية للمزود (${provider.name}).`,
      result: 'success',
      ...meta,
    });

    return {
      providerId: provider._id.toString(),
      autoSyncEnabled: provider.autoSyncEnabled,
    };
  }

  async getChangeHistory(filters?: {
    providerId?: string;
    changeType?: string;
    limit?: number;
  }) {
    const query: Record<string, unknown> = {};
    if (filters?.providerId && Types.ObjectId.isValid(filters.providerId)) {
      query.providerId = new Types.ObjectId(filters.providerId);
    }
    if (
      filters?.changeType === 'price_change' ||
      filters?.changeType === 'availability_change'
    ) {
      query.changeType = filters.changeType;
    }
    const limit = Math.min(Math.max(filters?.limit ?? 100, 1), 300);

    const records = await this.changeHistoryModel
      .find(query)
      .sort({ changedAt: -1 })
      .limit(limit)
      .exec();

    return records.map((r) => ({
      id: r._id.toString(),
      providerId: r.providerId.toString(),
      providerName: r.providerName,
      productId: r.productId,
      providerProductId: r.providerProductId.toString(),
      productName: r.productName,
      changeType: r.changeType,
      oldPrice: r.oldPrice,
      newPrice: r.newPrice,
      profitMarginPct: r.profitMarginPct,
      oldSellPrice: r.oldSellPrice,
      newSellPrice: r.newSellPrice,
      oldAvailability: r.oldAvailability,
      newAvailability: r.newAvailability,
      changedAt: r.changedAt,
    }));
  }
}
