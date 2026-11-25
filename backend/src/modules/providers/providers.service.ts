import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { trustFilter } from '../../common/utils/trusted-filter.util';
import type { AuthenticatedAdminContext } from '../../common/decorators/current-admin.decorator';
import type { RequestMeta } from '../../common/utils/request-meta.util';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  type ProviderAdapterContext,
  ProviderAdapterError,
  type ProviderBalanceResult,
  type ProviderCatalogProduct,
} from './adapters/provider-adapter.interface';
import { ProviderAdapterRegistry } from './adapters/provider-adapter.registry';
import {
  CredentialsService,
  type ProviderCredentialSummary,
} from './credentials.service';
import type {
  CreateProviderDto,
  UpdateProviderCredentialsDto,
  UpdateProviderDto,
  UpsertProviderMappingDto,
} from './dto/provider.dto';
import {
  ProductChangeHistory,
  type ProductChangeHistoryDocument,
} from './schemas/product-change-history.schema';
import {
  ProductProviderMapping,
  ProductProviderMappingDocument,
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
  type ProviderSyncStats,
  type ProviderSyncStatus,
  ServiceProvider,
  ServiceProviderDocument,
} from './schemas/service-provider.schema';
import {
  StoreProduct,
  type StoreProductDocument,
} from './schemas/store-product.schema';

export interface SafeProviderResponse {
  id: string;
  name: string;
  code: string;
  baseUrl: string;
  integrationType: string;
  adapterType: string;
  authType: string;
  authParamName: string;
  profileEndpoint: string;
  productsEndpoint: string;
  orderEndpoint: string;
  orderMethod: 'GET' | 'POST';
  statusEndpoint: string;
  status: string;
  description: string;
  notes: string;
  timeoutMs: number;
  webhookEnabled: boolean;
  defaultSourceCurrency: string | null;
  defaultPricingMode: string;
  tokenConfigured: boolean;
  maskedToken: string | null;
  hasApiKey: boolean;
  hasApiSecret: boolean;
  hasWebhookSecret: boolean;
  lastBalance: string | null;
  lastConnectionCheck: Date | null;
  lastError: string | null;
  autoSyncEnabled: boolean;
  lastCatalogFetchAt: Date | null;
  lastSyncedAt: Date | null;
  syncStatus: ProviderSyncStatus;
  syncError: string | null;
  lastSyncStats: ProviderSyncStats;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class ProvidersService {
  constructor(
    @InjectModel(ServiceProvider.name)
    private readonly providerModel: Model<ServiceProviderDocument>,
    @InjectModel(ProductProviderMapping.name)
    private readonly mappingModel: Model<ProductProviderMappingDocument>,
    @InjectModel(ProviderProduct.name)
    private readonly providerProductModel: Model<ProviderProductDocument>,
    @InjectModel(ProviderCategory.name)
    private readonly categoryModel: Model<ProviderCategoryDocument>,
    @InjectModel(ProductChangeHistory.name)
    private readonly changeHistoryModel: Model<ProductChangeHistoryDocument>,
    @InjectModel(StoreProduct.name)
    private readonly storeProductModel: Model<StoreProductDocument>,
    private readonly credentialsService: CredentialsService,
    private readonly adapterRegistry: ProviderAdapterRegistry,
    private readonly auditLogsService: AuditLogsService,
  ) {}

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

  private toSafeProvider(
    provider: ServiceProviderDocument,
    creds: ProviderCredentialSummary,
  ): SafeProviderResponse {
    return {
      id: provider._id.toString(),
      name: provider.name,
      code: provider.code,
      baseUrl: provider.baseUrl,
      integrationType: provider.integrationType,
      adapterType: provider.adapterType,
      authType: provider.authType,
      authParamName: provider.authParamName,
      profileEndpoint: provider.profileEndpoint,
      productsEndpoint: provider.productsEndpoint,
      orderEndpoint: provider.orderEndpoint,
      orderMethod: provider.orderMethod,
      statusEndpoint: provider.statusEndpoint,
      status: provider.status,
      description: provider.description,
      notes: provider.notes,
      timeoutMs: provider.timeoutMs,
      webhookEnabled: provider.webhookEnabled,
      defaultSourceCurrency: provider.defaultSourceCurrency ?? null,
      defaultPricingMode: provider.defaultPricingMode ?? 'AUTO_FROM_PRODUCT',
      tokenConfigured:
        provider.integrationType === 'manual' ? true : creds.tokenConfigured,
      maskedToken: creds.maskedToken,
      hasApiKey: creds.hasApiKey,
      hasApiSecret: creds.hasApiSecret,
      hasWebhookSecret: creds.hasWebhookSecret,
      lastBalance: provider.lastBalance,
      lastConnectionCheck: provider.lastConnectionCheck,
      lastError: provider.lastError,
      autoSyncEnabled: provider.autoSyncEnabled ?? true,
      lastCatalogFetchAt: provider.lastCatalogFetchAt ?? null,
      lastSyncedAt: provider.lastSyncedAt ?? null,
      syncStatus: provider.syncStatus ?? 'idle',
      syncError: provider.syncError ?? null,
      lastSyncStats: provider.lastSyncStats ?? {
        reviewedCount: 0,
        priceChangedCount: 0,
        becameUnavailableCount: 0,
        becameAvailableCount: 0,
      },
      createdAt: provider.createdAt,
      updatedAt: provider.updatedAt,
    };
  }

  getRegisteredAdapters() {
    return this.adapterRegistry.getRegisteredAdapters();
  }

  async listProviders(): Promise<SafeProviderResponse[]> {
    const providers = await this.providerModel
      .find()
      .sort({ createdAt: -1 })
      .exec();
    const ids = providers.map((p) => p._id);
    const credMap =
      await this.credentialsService.getCredentialSummariesByProviderIds(ids);

    return providers.map((p) =>
      this.toSafeProvider(
        p,
        credMap.get(p._id.toString()) ?? {
          tokenConfigured: false,
          maskedToken: null,
          hasApiKey: false,
          hasApiSecret: false,
          hasWebhookSecret: false,
        },
      ),
    );
  }

  async getProviderById(id: string): Promise<SafeProviderResponse> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }
    const provider = await this.providerModel.findById(id).exec();
    if (!provider) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }
    const creds = await this.credentialsService.getCredentialSummary(
      provider._id,
    );
    return this.toSafeProvider(provider, creds);
  }

  async createProvider(
    dto: CreateProviderDto,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ): Promise<SafeProviderResponse> {
    const normalizedCode = dto.code.trim().toUpperCase();
    const exists = await this.providerModel
      .findOne({ code: normalizedCode })
      .exec();
    if (exists) {
      throw new ConflictException('يوجد مزود خدمة مسجل بنفس الكود بالفعل.');
    }

    const hasSecrets = Boolean(
      dto.apiToken?.trim() || dto.apiKey?.trim() || dto.apiSecret?.trim(),
    );
    const initialStatus =
      dto.status ??
      (dto.integrationType === 'manual' || hasSecrets
        ? 'active'
        : 'configuration_required');

    const trimmedBaseUrl = dto.baseUrl?.trim() || '';
    const isLocalLoopback =
      trimmedBaseUrl.startsWith('http://127.0.0.1') ||
      trimmedBaseUrl.startsWith('http://localhost');
    if (
      dto.integrationType === 'api' &&
      trimmedBaseUrl &&
      !trimmedBaseUrl.startsWith('https://') &&
      !(process.env.NODE_ENV !== 'production' && isLocalLoopback)
    ) {
      throw new BadRequestException('رابط المزود (Base URL) يجب أن يبدأ بـ https://');
    }

    const derivedSlug = (
      dto.slug ||
      normalizedCode
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '')
    ).trim();

    const created = await this.providerModel.create({
      name: dto.name.trim(),
      code: normalizedCode,
      slug: derivedSlug,
      baseUrl: trimmedBaseUrl,
      integrationType: dto.integrationType,
      adapterType:
        dto.adapterType ||
        (dto.integrationType === 'manual' ? 'manual' : 'client-api-v1'),
      adapterKey:
        dto.adapterKey?.trim() ||
        dto.adapterType ||
        (dto.integrationType === 'manual' ? 'manual' : 'client-api-v1'),
      authType: dto.authType || 'api-token',
      authParamName: dto.authParamName?.trim() || 'api-token',
      ipAllowList: dto.ipAllowList ?? [],
      lowBalanceThreshold: dto.lowBalanceThreshold ?? 0,
      rateLimitPerMinute: dto.rateLimitPerMinute ?? 60,
      profileEndpoint: dto.profileEndpoint?.trim() || '',
      productsEndpoint: dto.productsEndpoint?.trim() || '',
      orderEndpoint: dto.orderEndpoint?.trim() || '',
      orderMethod: dto.orderMethod || 'POST',
      statusEndpoint: dto.statusEndpoint?.trim() || '',
      status: initialStatus,
      description: dto.description?.trim() || '',
      notes: dto.notes?.trim() || '',
      timeoutMs: dto.timeoutMs ?? 15000,
      webhookEnabled: dto.webhookEnabled ?? false,
      defaultSourceCurrency: dto.defaultSourceCurrency ?? null,
      defaultPricingMode: dto.defaultPricingMode ?? 'AUTO_FROM_PRODUCT',
    });

    let credSummary: ProviderCredentialSummary = {
      tokenConfigured: false,
      maskedToken: null,
      hasApiKey: false,
      hasApiSecret: false,
      hasWebhookSecret: false,
    };

    if (
      dto.apiToken ||
      dto.apiKey ||
      dto.apiSecret ||
      dto.webhookSecret
    ) {
      credSummary = await this.credentialsService.upsertCredentials(
        created._id,
        {
          apiToken: dto.apiToken,
          apiKey: dto.apiKey,
          apiSecret: dto.apiSecret,
          webhookSecret: dto.webhookSecret,
        },
        new Types.ObjectId(admin.id),
      );
    }

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'مزودو الخدمات',
      action: 'إنشاء مزود خدمة',
      entityId: created._id.toString(),
      summary: `تم إنشاء مزود الخدمة (${created.name} - ${created.code}).`,
      result: 'success',
      ...meta,
    });

    return this.toSafeProvider(created, credSummary);
  }

  async updateProvider(
    id: string,
    dto: UpdateProviderDto,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ): Promise<SafeProviderResponse> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }

    const provider = await this.providerModel.findById(id).exec();
    if (!provider) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }

    if (dto.code) {
      const normalizedCode = dto.code.trim().toUpperCase();
      const conflict = await this.providerModel
        .findOne(trustFilter({ code: normalizedCode, _id: { $ne: provider._id } }))
        .exec();
      if (conflict) {
        throw new ConflictException('يوجد مزود خدمة آخر بنفس الكود.');
      }
      provider.code = normalizedCode;
    }

    if (dto.name !== undefined) provider.name = dto.name.trim();
    if (dto.baseUrl !== undefined) provider.baseUrl = dto.baseUrl.trim();
    if (dto.integrationType !== undefined)
      provider.integrationType = dto.integrationType;
    if (dto.adapterType !== undefined) provider.adapterType = dto.adapterType;
    if (dto.authType !== undefined) provider.authType = dto.authType;
    if (dto.authParamName !== undefined)
      provider.authParamName = dto.authParamName.trim();
    if (dto.profileEndpoint !== undefined)
      provider.profileEndpoint = dto.profileEndpoint.trim();
    if (dto.productsEndpoint !== undefined)
      provider.productsEndpoint = dto.productsEndpoint.trim();
    if (dto.orderEndpoint !== undefined)
      provider.orderEndpoint = dto.orderEndpoint.trim();
    if (dto.orderMethod !== undefined) provider.orderMethod = dto.orderMethod;
    if (dto.statusEndpoint !== undefined)
      provider.statusEndpoint = dto.statusEndpoint.trim();
    if (dto.status !== undefined) provider.status = dto.status;
    if (dto.description !== undefined)
      provider.description = dto.description.trim();
    if (dto.notes !== undefined) provider.notes = dto.notes.trim();
    if (dto.timeoutMs !== undefined) provider.timeoutMs = dto.timeoutMs;
    if (dto.webhookEnabled !== undefined)
      provider.webhookEnabled = dto.webhookEnabled;
    if (dto.defaultSourceCurrency !== undefined)
      provider.defaultSourceCurrency = dto.defaultSourceCurrency;
    if (dto.defaultPricingMode !== undefined)
      provider.defaultPricingMode = dto.defaultPricingMode;

    await provider.save();

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'مزودو الخدمات',
      action: 'تحديث بيانات مزود خدمة',
      entityId: provider._id.toString(),
      summary: `تم تحديث إعدادات المزود (${provider.name}).`,
      result: 'success',
      ...meta,
    });

    const creds = await this.credentialsService.getCredentialSummary(
      provider._id,
    );
    return this.toSafeProvider(provider, creds);
  }

  async updateCredentials(
    id: string,
    dto: UpdateProviderCredentialsDto,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ): Promise<ProviderCredentialSummary> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }

    const provider = await this.providerModel.findById(id).exec();
    if (!provider) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }

    const summary = await this.credentialsService.upsertCredentials(
      provider._id,
      {
        apiToken: dto.apiToken,
        apiKey: dto.apiKey,
        apiSecret: dto.apiSecret,
        webhookSecret: dto.webhookSecret,
      },
      new Types.ObjectId(admin.id),
    );

    if (summary.tokenConfigured && provider.status === 'configuration_required') {
      provider.status = 'active';
      provider.lastError = null;
      await provider.save();
    }

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'مزودو الخدمات',
      action: 'تحديث مفاتيح الربط المشفرة',
      entityId: provider._id.toString(),
      summary: `تم تحديث بيانات اعتماد المزود (${provider.name}) وتشفيرها بنجاح.`,
      result: 'success',
      ...meta,
    });

    return summary;
  }

  async listMappingsByProvider(
    providerId: string,
  ): Promise<ProductProviderMappingDocument[]> {
    if (!Types.ObjectId.isValid(providerId)) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }
    return this.mappingModel
      .find({ providerId: new Types.ObjectId(providerId) })
      .sort({ priority: 1, createdAt: -1 })
      .exec();
  }

  async listMappingsByProduct(
    productId: string,
  ): Promise<ProductProviderMappingDocument[]> {
    return this.mappingModel
      .find({ productId: productId.trim() })
      .sort({ priority: 1, createdAt: 1 })
      .exec();
  }

  async upsertMapping(
    providerId: string,
    dto: UpsertProviderMappingDto,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ): Promise<ProductProviderMappingDocument> {
    if (!Types.ObjectId.isValid(providerId)) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }
    const provider = await this.providerModel.findById(providerId).exec();
    if (!provider) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }

    const extId = (dto.externalProductId ?? '').trim();
    const mappingStatus = extId ? 'mapped' : 'unmapped';

    const saved = await this.mappingModel
      .findOneAndUpdate(
        {
          productId: dto.productId.trim(),
          providerId: provider._id,
        },
        {
          $set: {
            productName: dto.productName?.trim() || '',
            sectionId: dto.sectionId?.trim() || '',
            externalProductId: extId,
            role: dto.role ?? 'primary',
            priority: dto.priority ?? 1,
            isEnabled: dto.isEnabled ?? true,
            mappingStatus,
          },
        },
        { upsert: true, new: true },
      )
      .exec();

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'مزودو الخدمات',
      action: 'تحديث ربط منتج بمزود',
      entityId: saved._id.toString(),
      summary: `ربط المنتج (${dto.productId}) بالمزود (${provider.code}) بأولوية ${saved.priority}.`,
      result: 'success',
      ...meta,
    });

    return saved;
  }

  async checkProviderConnection(
    id: string,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ): Promise<{
    ok: boolean;
    message: string;
    balance?: string;
    currency?: string;
  }> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }
    const provider = await this.providerModel.findById(id).exec();
    if (!provider) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }

    const adapter = this.adapterRegistry.getAdapter(provider.adapterType);
    const ctx = await this.buildAdapterContext(provider);
    const result = await adapter.checkConnection(ctx);

    provider.lastConnectionCheck = new Date();
    if (result.ok) {
      provider.status = 'active';
      provider.lastError = null;
      if (result.balance !== undefined) {
        provider.lastBalance = result.currency
          ? `${result.balance} ${result.currency}`
          : result.balance;
      }
    } else {
      provider.status = 'error';
      provider.lastError = result.message;
    }
    await provider.save();

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'مزودو الخدمات',
      action: 'فحص اتصال مزود خدمة',
      entityId: provider._id.toString(),
      summary: `فحص اتصال (${provider.code}): ${result.ok ? 'ناجح' : 'فشل'}`,
      result: result.ok ? 'success' : 'failed',
      ...meta,
    });

    return result;
  }

  async fetchProviderBalance(id: string): Promise<ProviderBalanceResult> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }
    const provider = await this.providerModel.findById(id).exec();
    if (!provider) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }

    const adapter = this.adapterRegistry.getAdapter(provider.adapterType);
    const ctx = await this.buildAdapterContext(provider);

    try {
      const res = await adapter.fetchBalance(ctx);

      provider.lastBalance = res.currency
        ? `${res.balance} ${res.currency}`
        : res.balance;
      provider.lastConnectionCheck = new Date();
      provider.lastError = null;
      await provider.save();

      return {
        balance: res.balance,
        currency: res.currency,
        raw: res.raw,
      };
    } catch (err) {
      if (err instanceof ProviderAdapterError) {
        provider.lastError = err.message;
        await provider.save();
        const status =
          err.statusCode && err.statusCode >= 400 && err.statusCode < 600
            ? err.statusCode
            : 502;
        throw new HttpException(err.message, status);
      }
      throw err;
    }
  }

  async fetchProviderCatalog(
    id: string,
    categoryId?: string,
  ): Promise<ProviderCatalogProduct[]> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }
    const provider = await this.providerModel.findById(id).exec();
    if (!provider) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }

    const adapter = this.adapterRegistry.getAdapter(provider.adapterType);
    const ctx = await this.buildAdapterContext(provider);

    try {
      if (categoryId && adapter.fetchProductDetails) {
        return await adapter.fetchProductDetails(ctx, categoryId);
      }
      return await adapter.fetchCatalog(ctx);
    } catch (err) {
      if (err instanceof ProviderAdapterError) {
        provider.lastError = err.message;
        await provider.save();
        const status =
          err.statusCode && err.statusCode >= 400 && err.statusCode < 600
            ? err.statusCode
            : 502;
        throw new HttpException(err.message, status);
      }
      throw err;
    }
  }

  async deleteProvider(
    id: string,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ): Promise<{
    deleted: boolean;
    deletedProductsCount: number;
    deletedCategoriesCount: number;
  }> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }
    const provider = await this.providerModel.findById(id).exec();
    if (!provider) {
      throw new NotFoundException('مزود الخدمة غير موجود.');
    }

    const [, , , deletedProductsRes, deletedCategoriesRes] = await Promise.all([
      this.providerModel.deleteOne({ _id: provider._id }).exec(),
      this.credentialsService.deleteCredentialsByProviderId(provider._id),
      this.mappingModel.deleteMany({ providerId: provider._id }).exec(),
      this.providerProductModel.deleteMany({ providerId: provider._id }).exec(),
      this.categoryModel.deleteMany({ providerId: provider._id }).exec(),
      this.changeHistoryModel.deleteMany({ providerId: provider._id }).exec(),
      this.storeProductModel
        .updateMany(
          { providerId: provider._id },
          {
            $set: {
              providerId: null,
              providerProductId: null,
            },
          },
        )
        .exec(),
    ]);

    const deletedProductsCount = deletedProductsRes.deletedCount ?? 0;
    const deletedCategoriesCount = deletedCategoriesRes.deletedCount ?? 0;

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'مزودو الخدمات',
      action: 'حذف مزود خدمة',
      entityId: provider._id.toString(),
      summary: `تم حذف المزود (${provider.name} - ${provider.code}) وبيانات اعتماده وروابطه، وحذف ${deletedProductsCount} منتج و${deletedCategoriesCount} تصنيف مجلوب من قاعدة البيانات.`,
      result: 'success',
      ...meta,
    });

    return {
      deleted: true,
      deletedProductsCount,
      deletedCategoriesCount,
    };
  }
}
