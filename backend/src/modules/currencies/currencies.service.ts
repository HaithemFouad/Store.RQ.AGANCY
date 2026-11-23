import { CACHE_MANAGER } from '@nestjs/cache-manager';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Cache } from 'cache-manager';
import { Model, Types } from 'mongoose';
import {
  calculateRateChangeBasisPoints,
  convertFromStoreCurrency,
  parsePositiveDecimalToScaled,
  STORE_BASE_CURRENCY_CODE,
  USD_CURRENCY_CODE,
} from '../../common/utils/currency-conversion.util';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  Customer,
  type CustomerDocument,
} from '../customers/schemas/customer.schema';
import {
  SELECTABLE_CURRENCY_BY_CODE,
  SELECTABLE_ISO_CURRENCIES,
} from './currency-catalogue.constant';
import {
  CreateStoreCurrencyDto,
  PreviewCurrencyConversionDto,
  ReorderStoreCurrenciesDto,
  ToggleStoreCurrencyActiveDto,
  UpdateCustomerCurrencyPreferenceDto,
  UpdateStoreCurrencyDto,
  UpdateStoreCurrencyRateDto,
} from './dto/currency.dto';
import {
  CurrencyRateHistory,
  type CurrencyRateHistoryDocument,
  StoreCurrency,
  type StoreCurrencyDocument,
  StoreCurrencySettings,
  type StoreCurrencySettingsDocument,
} from './schemas/currency.schema';

interface RequestContextMeta {
  actorId?: string;
  actorEmail?: string;
  ipAddress?: string;
  userAgent?: string;
}

const STOREFRONT_CACHE_VERSION_KEY = 'storefront:cache:version';
const PUBLIC_CURRENCIES_CACHE_TTL_MS = 60_000;
const MIN_RATE_SCALED = 10n ** 12n; // 0.000001
const MAX_RATE_SCALED = 10n ** 27n; // 1,000,000,000

@Injectable()
export class CurrenciesService {
  constructor(
    @InjectModel(StoreCurrency.name)
    private readonly currencyModel: Model<StoreCurrencyDocument>,
    @InjectModel(StoreCurrencySettings.name)
    private readonly settingsModel: Model<StoreCurrencySettingsDocument>,
    @InjectModel(CurrencyRateHistory.name)
    private readonly historyModel: Model<CurrencyRateHistoryDocument>,
    @InjectModel(Customer.name)
    private readonly customerModel: Model<CustomerDocument>,
    private readonly auditLogsService: AuditLogsService,
    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
  ) {}

  private async getStorefrontCacheVersion(): Promise<number> {
    const version = await this.cacheManager.get<number>(
      STOREFRONT_CACHE_VERSION_KEY,
    );
    return typeof version === 'number' && version > 0 ? version : 1;
  }

  async invalidateCurrenciesCache(): Promise<void> {
    const current = await this.getStorefrontCacheVersion();
    await this.cacheManager.del(`storefront:v${current}:currencies`);
    await this.cacheManager.set(STOREFRONT_CACHE_VERSION_KEY, current + 1, 0);
  }

  private decimal128ToString(val?: Types.Decimal128 | null): string | null {
    if (!val) return null;
    return val.toString();
  }

  private validateRateBounds(rawRate: string | number, fieldName = 'ratePerUsd') {
    const parsed = parsePositiveDecimalToScaled(rawRate, fieldName);
    if (parsed.scaled < MIN_RATE_SCALED || parsed.scaled > MAX_RATE_SCALED) {
      throw new BadRequestException(
        'سعر الصرف خارج النطاق المنطقي المسموح به (0.000001 إلى 1,000,000,000).',
      );
    }
    return parsed;
  }

  private async getOrCreateStoreSettings(): Promise<StoreCurrencySettingsDocument> {
    const existing = await this.settingsModel
      .findOne({ singletonKey: 'default' })
      .exec();
    if (existing) return existing;

    return this.settingsModel.create({
      singletonKey: 'default',
      storeCurrencyCode: STORE_BASE_CURRENCY_CODE,
      ratePerUsd: null,
      decimals: 2,
      updatedBy: null,
    });
  }

  private serializeStoreSettings(doc: StoreCurrencySettingsDocument) {
    const meta = SELECTABLE_CURRENCY_BY_CODE.get(
      doc.storeCurrencyCode || STORE_BASE_CURRENCY_CODE,
    );
    const rateStr = this.decimal128ToString(doc.ratePerUsd);
    return {
      code: doc.storeCurrencyCode || STORE_BASE_CURRENCY_CODE,
      nameAr: meta?.nameAr || 'جنيه مصري',
      nameEn: meta?.nameEn || 'Egyptian Pound',
      symbol: meta?.symbol || 'ج.م',
      countryNameAr: meta?.countryNameAr || 'مصر',
      decimals: doc.decimals ?? 2,
      ratePerUsd: rateStr,
      isConfigured: Boolean(rateStr),
      updatedAt: doc.updatedAt,
      updatedBy: doc.updatedBy,
    };
  }

  private serializeAdminCurrency(
    doc: StoreCurrencyDocument,
    options?: {
      storeRatePerUsd?: string | null;
      selectedCustomersCount?: number;
    },
  ) {
    const rateStr = doc.ratePerUsd.toString();
    let preview100StoreCurrency: string | null = null;
    if (options?.storeRatePerUsd) {
      try {
        preview100StoreCurrency = convertFromStoreCurrency({
          amountInStoreCurrency: '100',
          storeRatePerUsd: options.storeRatePerUsd,
          targetRatePerUsd: rateStr,
          targetDecimals: doc.decimals,
        }).convertedFormatted;
      } catch {
        preview100StoreCurrency = null;
      }
    }

    return {
      id: doc._id.toString(),
      code: doc.code,
      nameAr: doc.nameAr,
      nameEn: doc.nameEn,
      symbol: doc.symbol,
      countryNameAr: doc.countryNameAr,
      decimals: doc.decimals,
      ratePerUsd: rateStr,
      isLockedRate: doc.code === USD_CURRENCY_CODE,
      isActive: Boolean(doc.isActive),
      order: doc.order ?? 0,
      selectedCustomersCount: options?.selectedCustomersCount ?? 0,
      preview100StoreCurrency,
      updatedBy: doc.updatedBy,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  private serializePublicCurrency(doc: {
    code: string;
    nameAr: string;
    symbol: string;
    decimals: number;
    ratePerUsd: Types.Decimal128 | string;
  }) {
    return {
      code: doc.code,
      nameAr: doc.nameAr,
      symbol: doc.symbol,
      decimals: doc.decimals,
      ratePerUsd:
        typeof doc.ratePerUsd === 'string'
          ? doc.ratePerUsd
          : doc.ratePerUsd.toString(),
    };
  }

  // ==================== PUBLIC ENDPOINT ====================

  async listPublicCurrencies() {
    const version = await this.getStorefrontCacheVersion();
    const cacheKey = `storefront:v${version}:currencies`;
    const cached = await this.cacheManager.get<{
      storeCurrency: {
        code: string;
        nameAr: string;
        symbol: string;
        decimals: number;
        ratePerUsd: string | null;
      };
      currencies: Array<{
        code: string;
        nameAr: string;
        symbol: string;
        decimals: number;
        ratePerUsd: string;
      }>;
    }>(cacheKey);
    if (cached) {
      return cached;
    }

    const [settings, activeDocs] = await Promise.all([
      this.getOrCreateStoreSettings(),
      this.currencyModel
        .find({ isActive: true })
        .sort({ order: 1, code: 1 })
        .select('code nameAr symbol decimals ratePerUsd')
        .lean()
        .exec(),
    ]);

    const storeInfo = this.serializeStoreSettings(settings);
    const storeRateSet = Boolean(storeInfo.ratePerUsd);

    const result = {
      storeCurrency: {
        code: storeInfo.code,
        nameAr: storeInfo.nameAr,
        symbol: storeInfo.symbol,
        decimals: storeInfo.decimals,
        ratePerUsd: storeInfo.ratePerUsd,
      },
      // Secondary currencies are only usable when storeCurrency.ratePerUsd is configured
      currencies: storeRateSet
        ? activeDocs.map((d) =>
            this.serializePublicCurrency({
              code: d.code,
              nameAr: d.nameAr,
              symbol: d.symbol,
              decimals: d.decimals,
              ratePerUsd: d.ratePerUsd,
            }),
          )
        : [],
    };

    await this.cacheManager.set(cacheKey, result, PUBLIC_CURRENCIES_CACHE_TTL_MS);
    return result;
  }

  // ==================== ADMIN ENDPOINTS ====================

  async listAdminCurrencies() {
    const [settings, currencies, recentHistory, customerCounts] =
      await Promise.all([
        this.getOrCreateStoreSettings(),
        this.currencyModel.find().sort({ order: 1, code: 1 }).exec(),
        this.historyModel.find().sort({ createdAt: -1 }).limit(100).lean().exec(),
        this.customerModel
          .aggregate<{ _id: string; count: number }>([
            {
              $match: {
                secondaryCurrency: { $type: 'string', $ne: '' },
              },
            },
            {
              $group: {
                _id: { $toUpper: '$secondaryCurrency' },
                count: { $sum: 1 },
              },
            },
          ])
          .exec(),
      ]);

    const storeInfo = this.serializeStoreSettings(settings);
    const countMap = new Map<string, number>(
      customerCounts.map((c) => [c._id, c.count]),
    );

    return {
      storeCurrency: storeInfo,
      catalogue: SELECTABLE_ISO_CURRENCIES,
      currencies: currencies.map((c) =>
        this.serializeAdminCurrency(c, {
          storeRatePerUsd: storeInfo.ratePerUsd,
          selectedCustomersCount: countMap.get(c.code) ?? 0,
        }),
      ),
      history: recentHistory.map((h) => ({
        id: String(h._id),
        code: h.code,
        action: h.action,
        oldRatePerUsd: h.oldRatePerUsd,
        newRatePerUsd: h.newRatePerUsd,
        isActive: h.isActive,
        adminId: h.adminId,
        adminEmail: h.adminEmail,
        createdAt: h.createdAt,
      })),
    };
  }

  async updateStoreCurrencyRate(
    dto: UpdateStoreCurrencyRateDto,
    meta: RequestContextMeta,
  ) {
    const parsedRate = this.validateRateBounds(dto.ratePerUsd, 'ratePerUsd');
    const settings = await this.getOrCreateStoreSettings();
    const oldRateStr = this.decimal128ToString(settings.ratePerUsd);

    if (oldRateStr) {
      const change = calculateRateChangeBasisPoints(oldRateStr, parsedRate.raw);
      if (change.exceedsThirtyPercent && !dto.confirmLargeChange) {
        throw new BadRequestException(
          `تغير سعر صرف عملة المتجر (${change.percentageFormatted}) يتجاوز 30% من السعر السابق (${oldRateStr}). أرسل confirmLargeChange=true للتأكيد.`,
        );
      }
    }

    settings.ratePerUsd = Types.Decimal128.fromString(parsedRate.raw);
    if (dto.decimals !== undefined) {
      settings.decimals = dto.decimals;
    }
    settings.updatedBy = meta.actorId ?? null;
    await settings.save();

    await this.historyModel.create({
      code: settings.storeCurrencyCode || STORE_BASE_CURRENCY_CODE,
      action: 'update_store_rate',
      oldRatePerUsd: oldRateStr,
      newRatePerUsd: parsedRate.raw,
      isActive: true,
      adminId: meta.actorId ?? null,
      adminEmail: meta.actorEmail ?? null,
    });

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'currencies',
      action: 'currencies.store_rate.update',
      entityId: settings.storeCurrencyCode,
      summary: `تحديث سعر صرف عملة المتجر (${settings.storeCurrencyCode}) مقابل الدولار: ${oldRateStr ?? 'غير محدد'} -> ${parsedRate.raw}`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.invalidateCurrenciesCache();
    return {
      storeCurrency: this.serializeStoreSettings(settings),
    };
  }

  async addCurrency(dto: CreateStoreCurrencyDto, meta: RequestContextMeta) {
    const code = dto.code.trim().toUpperCase();
    if (!/^[A-Z]{2,6}$/.test(code)) {
      throw new BadRequestException(
        'رمز العملة يجب أن يتكون من 2 إلى 6 أحرف إنجليزية (مثل USD أو SYP).',
      );
    }

    const catalogueItem = SELECTABLE_CURRENCY_BY_CODE.get(code);
    const resolvedMeta = catalogueItem
      ? {
          nameAr: catalogueItem.nameAr,
          nameEn: catalogueItem.nameEn,
          symbol: catalogueItem.symbol,
          countryNameAr: catalogueItem.countryNameAr,
          defaultDecimals: catalogueItem.defaultDecimals,
        }
      : {
          nameAr: dto.nameAr?.trim() || '',
          nameEn: dto.nameEn?.trim() || code,
          symbol: dto.symbol?.trim() || code,
          countryNameAr: dto.countryNameAr?.trim() || '',
          defaultDecimals: 2,
        };

    if (!resolvedMeta.nameAr || !resolvedMeta.countryNameAr || !resolvedMeta.symbol) {
      throw new BadRequestException(
        `يرجى إدخال اسم العملة بالعربية واسم الدولة والرمز للعملة (${code}).`,
      );
    }

    const settings = await this.getOrCreateStoreSettings();
    const storeCode = settings.storeCurrencyCode || STORE_BASE_CURRENCY_CODE;
    if (code === storeCode) {
      throw new BadRequestException(
        `العملة (${code}) هي عملة المتجر الأساسية بالفعل؛ يمكنك تحديث سعر صرفها من إعدادات عملة المتجر.`,
      );
    }

    const existing = await this.currencyModel.findOne({ code }).exec();
    if (existing) {
      throw new ConflictException(`العملة (${code}) مضافة بالفعل.`);
    }

    let rateRaw: string;
    if (code === USD_CURRENCY_CODE) {
      if (
        dto.ratePerUsd !== undefined &&
        this.validateRateBounds(dto.ratePerUsd).raw !== '1'
      ) {
        throw new BadRequestException(
          'سعر صرف الدولار الأمريكي (USD) مقابل الدولار ثابت ومقفل على 1 دائماً ولا يمكن تغييره.',
        );
      }
      rateRaw = '1';
    } else {
      if (!dto.ratePerUsd) {
        throw new BadRequestException(
          `يرجى تحديد سعر صرف العملة (${code}) مقابل الدولار (ratePerUsd).`,
        );
      }
      rateRaw = this.validateRateBounds(dto.ratePerUsd, 'ratePerUsd').raw;
    }

    const wantsActive = dto.isActive ?? true;
    const storeRateStr = this.decimal128ToString(settings.ratePerUsd);
    if (wantsActive && !storeRateStr) {
      throw new BadRequestException(
        `لا يمكن تفعيل أي عملة إضافية قبل تحديد سعر صرف عملة المتجر الأساسية (${storeCode}) مقابل الدولار أولاً.`,
      );
    }

    const maxOrderDoc = await this.currencyModel
      .findOne()
      .sort({ order: -1 })
      .select('order')
      .exec();
    const nextOrder = (maxOrderDoc?.order ?? 0) + 1;

    const created = await this.currencyModel.create({
      code,
      nameAr: resolvedMeta.nameAr,
      nameEn: resolvedMeta.nameEn,
      symbol: resolvedMeta.symbol,
      countryNameAr: resolvedMeta.countryNameAr,
      decimals: dto.decimals ?? resolvedMeta.defaultDecimals,
      ratePerUsd: Types.Decimal128.fromString(rateRaw),
      isActive: wantsActive,
      order: nextOrder,
      updatedBy: meta.actorId ?? null,
    });

    await this.historyModel.create({
      code,
      action: 'create',
      oldRatePerUsd: null,
      newRatePerUsd: rateRaw,
      isActive: created.isActive,
      adminId: meta.actorId ?? null,
      adminEmail: meta.actorEmail ?? null,
    });

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'currencies',
      action: 'currencies.create',
      entityId: created.code,
      summary: `إضافة عملة عرض جديدة: ${created.nameAr} (${created.code}) بسعر ${rateRaw} لكل 1 USD`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.invalidateCurrenciesCache();
    return {
      currency: this.serializeAdminCurrency(created),
    };
  }

  async updateCurrency(
    codeParam: string,
    dto: UpdateStoreCurrencyDto,
    meta: RequestContextMeta,
  ) {
    const code = codeParam.trim().toUpperCase();
    const currency = await this.currencyModel.findOne({ code }).exec();
    if (!currency) {
      throw new NotFoundException(`العملة (${code}) غير موجودة.`);
    }

    const oldRateStr = currency.ratePerUsd.toString();
    let newRateStr = oldRateStr;

    if (dto.ratePerUsd !== undefined) {
      if (code === USD_CURRENCY_CODE) {
        const parsed = this.validateRateBounds(dto.ratePerUsd, 'ratePerUsd');
        if (parsed.raw !== '1') {
          throw new BadRequestException(
            'سعر صرف الدولار الأمريكي (USD) مقفل على 1 ولا يمكن تعديله.',
          );
        }
        newRateStr = '1';
      } else {
        const parsed = this.validateRateBounds(dto.ratePerUsd, 'ratePerUsd');
        newRateStr = parsed.raw;

        const change = calculateRateChangeBasisPoints(oldRateStr, newRateStr);
        if (change.exceedsThirtyPercent && !dto.confirmLargeChange) {
          throw new BadRequestException(
            `تغير سعر الصرف (${change.percentageFormatted}) يتجاوز 30% من السعر السابق (${oldRateStr}). أرسل confirmLargeChange=true للتأكيد.`,
          );
        }
        currency.ratePerUsd = Types.Decimal128.fromString(newRateStr);
      }
    }

    if (dto.decimals !== undefined) {
      currency.decimals = dto.decimals;
    }

    currency.updatedBy = meta.actorId ?? null;
    await currency.save();

    await this.historyModel.create({
      code: currency.code,
      action: 'update_rate',
      oldRatePerUsd: oldRateStr,
      newRatePerUsd: newRateStr,
      isActive: currency.isActive,
      adminId: meta.actorId ?? null,
      adminEmail: meta.actorEmail ?? null,
    });

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'currencies',
      action: 'currencies.update',
      entityId: currency.code,
      summary: `تحديث عملة (${currency.code}): السعر ${oldRateStr} -> ${newRateStr}`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.invalidateCurrenciesCache();
    return {
      currency: this.serializeAdminCurrency(currency),
    };
  }

  async toggleCurrencyActive(
    codeParam: string,
    dto: ToggleStoreCurrencyActiveDto,
    meta: RequestContextMeta,
  ) {
    const code = codeParam.trim().toUpperCase();
    const currency = await this.currencyModel.findOne({ code }).exec();
    if (!currency) {
      throw new NotFoundException(`العملة (${code}) غير موجودة.`);
    }

    if (dto.isActive) {
      const settings = await this.getOrCreateStoreSettings();
      const storeRateStr = this.decimal128ToString(settings.ratePerUsd);
      if (!storeRateStr) {
        throw new BadRequestException(
          `لا يمكن تفعيل العملة (${code}) قبل ضبط سعر صرف عملة المتجر الأساسية (${settings.storeCurrencyCode}) مقابل الدولار.`,
        );
      }
    }

    const rateStr = currency.ratePerUsd.toString();
    currency.isActive = dto.isActive;
    currency.updatedBy = meta.actorId ?? null;
    await currency.save();

    await this.historyModel.create({
      code: currency.code,
      action: 'toggle_active',
      oldRatePerUsd: rateStr,
      newRatePerUsd: rateStr,
      isActive: currency.isActive,
      adminId: meta.actorId ?? null,
      adminEmail: meta.actorEmail ?? null,
    });

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'currencies',
      action: 'currencies.toggle_active',
      entityId: currency.code,
      summary: `${currency.isActive ? 'تفعيل' : 'تعطيل'} عملة العرض (${currency.code})`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.invalidateCurrenciesCache();
    return {
      currency: this.serializeAdminCurrency(currency),
    };
  }

  async reorderCurrencies(
    dto: ReorderStoreCurrenciesDto,
    meta: RequestContextMeta,
  ) {
    const normalizedCodes = dto.orderedCodes.map((c) =>
      c.trim().toUpperCase(),
    );

    await Promise.all(
      normalizedCodes.map((code, index) =>
        this.currencyModel
          .updateOne({ code }, { $set: { order: index + 1 } })
          .exec(),
      ),
    );

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'currencies',
      action: 'currencies.reorder',
      summary: `إعادة ترتيب عملات العرض (${normalizedCodes.join(', ')})`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.invalidateCurrenciesCache();
    const currencies = await this.currencyModel
      .find()
      .sort({ order: 1, code: 1 })
      .exec();
    return {
      currencies: currencies.map((c) => this.serializeAdminCurrency(c)),
    };
  }

  async previewConvert(dto: PreviewCurrencyConversionDto) {
    const settings = await this.getOrCreateStoreSettings();
    const storeRateStr = this.decimal128ToString(settings.ratePerUsd);
    if (!storeRateStr) {
      throw new BadRequestException(
        'سعر صرف عملة المتجر الأساسية مقابل الدولار غير مضبوط بعد.',
      );
    }

    const toCode = dto.toCurrency.trim().toUpperCase();
    if (toCode === (settings.storeCurrencyCode || STORE_BASE_CURRENCY_CODE)) {
      const same = convertFromStoreCurrency({
        amountInStoreCurrency: dto.amountInStoreCurrency,
        storeRatePerUsd: storeRateStr,
        targetRatePerUsd: storeRateStr,
        targetDecimals: settings.decimals ?? 2,
      });
      return {
        fromCurrency: settings.storeCurrencyCode || STORE_BASE_CURRENCY_CODE,
        toCurrency: toCode,
        storeRatePerUsd: storeRateStr,
        targetRatePerUsd: storeRateStr,
        ...same,
      };
    }

    const targetCurrency = await this.currencyModel
      .findOne({ code: toCode })
      .exec();
    if (!targetCurrency) {
      throw new NotFoundException(`العملة (${toCode}) غير مضافة في المتجر.`);
    }

    const targetRateStr = targetCurrency.ratePerUsd.toString();
    const result = convertFromStoreCurrency({
      amountInStoreCurrency: dto.amountInStoreCurrency,
      storeRatePerUsd: storeRateStr,
      targetRatePerUsd: targetRateStr,
      targetDecimals: targetCurrency.decimals,
    });

    return {
      fromCurrency: settings.storeCurrencyCode || STORE_BASE_CURRENCY_CODE,
      toCurrency: targetCurrency.code,
      symbol: targetCurrency.symbol,
      storeRatePerUsd: storeRateStr,
      targetRatePerUsd: targetRateStr,
      ...result,
    };
  }

  // ==================== CUSTOMER PREFERENCES ====================

  async getCustomerCurrencyPreference(customerId: string) {
    if (!Types.ObjectId.isValid(customerId)) {
      throw new NotFoundException('العميل غير موجود.');
    }

    const [customer, settings] = await Promise.all([
      this.customerModel
        .findById(customerId)
        .select('currency secondaryCurrency')
        .lean()
        .exec(),
      this.getOrCreateStoreSettings(),
    ]);

    if (!customer) {
      throw new NotFoundException('العميل غير موجود.');
    }

    const storeBaseCode =
      settings.storeCurrencyCode || STORE_BASE_CURRENCY_CODE;
    const storeRateStr = this.decimal128ToString(settings.ratePerUsd);

    let effectiveSecondary: string | null = null;
    let secondaryDetails: {
      code: string;
      nameAr: string;
      symbol: string;
      decimals: number;
      ratePerUsd: string;
    } | null = null;

    const storedSecondary = customer.secondaryCurrency?.trim().toUpperCase();
    if (storedSecondary && storedSecondary !== storeBaseCode && storeRateStr) {
      const activeCurrency = await this.currencyModel
        .findOne({ code: storedSecondary, isActive: true })
        .select('code nameAr symbol decimals ratePerUsd')
        .lean()
        .exec();

      // If the currency was disabled by admin, treat it as "none" (null)
      if (activeCurrency) {
        effectiveSecondary = activeCurrency.code;
        secondaryDetails = this.serializePublicCurrency({
          code: activeCurrency.code,
          nameAr: activeCurrency.nameAr,
          symbol: activeCurrency.symbol,
          decimals: activeCurrency.decimals,
          ratePerUsd: activeCurrency.ratePerUsd,
        });
      }
    }

    return {
      baseCurrency: storeBaseCode,
      secondaryCurrency: effectiveSecondary,
      secondaryCurrencyDetails: secondaryDetails,
    };
  }

  async updateCustomerCurrencyPreference(
    customerId: string,
    dto: UpdateCustomerCurrencyPreferenceDto,
  ) {
    if (!Types.ObjectId.isValid(customerId)) {
      throw new NotFoundException('العميل غير موجود.');
    }

    const customer = await this.customerModel.findById(customerId).exec();
    if (!customer) {
      throw new NotFoundException('العميل غير موجود.');
    }

    const settings = await this.getOrCreateStoreSettings();
    const storeBaseCode =
      settings.storeCurrencyCode || STORE_BASE_CURRENCY_CODE;

    if (
      dto.secondaryCurrency === null ||
      dto.secondaryCurrency === undefined ||
      dto.secondaryCurrency === ''
    ) {
      customer.secondaryCurrency = null;
      await customer.save();
      return {
        baseCurrency: storeBaseCode,
        secondaryCurrency: null,
        secondaryCurrencyDetails: null,
      };
    }

    const code = dto.secondaryCurrency.trim().toUpperCase();
    if (code === storeBaseCode) {
      throw new BadRequestException(
        `لا يمكن اختيار عملة المتجر الأساسية (${storeBaseCode}) كعملة عرض إضافية.`,
      );
    }

    const storeRateStr = this.decimal128ToString(settings.ratePerUsd);
    if (!storeRateStr) {
      throw new BadRequestException(
        'خدمة عرض العملات الإضافية غير مفعلة حالياً.',
      );
    }

    const activeCurrency = await this.currencyModel
      .findOne({ code, isActive: true })
      .exec();
    if (!activeCurrency) {
      throw new BadRequestException(
        `العملة (${code}) غير متاحة أو غير مفعلة حالياً.`,
      );
    }

    customer.secondaryCurrency = activeCurrency.code;
    await customer.save();

    return {
      baseCurrency: storeBaseCode,
      secondaryCurrency: activeCurrency.code,
      secondaryCurrencyDetails: this.serializePublicCurrency({
        code: activeCurrency.code,
        nameAr: activeCurrency.nameAr,
        symbol: activeCurrency.symbol,
        decimals: activeCurrency.decimals,
        ratePerUsd: activeCurrency.ratePerUsd,
      }),
    };
  }
}
