import { CACHE_MANAGER } from '@nestjs/cache-manager';
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Cache } from 'cache-manager';
import { Model, Types } from 'mongoose';
import {
  deleteUploadedFile,
  processAndStoreImage,
} from '../../common/utils/image-upload.util';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  CreateBannerDto,
  ReorderBannersDto,
  ToggleBannerActiveDto,
  UpdateBannerDto,
  validateAndSanitizeBannerLink,
} from './dto/banner.dto';
import { Banner, type BannerDocument } from './schemas/banner.schema';

const STOREFRONT_CACHE_VERSION_KEY = 'storefront:cache:version';
const STOREFRONT_CACHE_TTL_MS = 120_000;
const MAX_BANNERS_COUNT = 10;

export interface BannerContextMeta {
  actorId?: string;
  actorEmail?: string;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class BannersService {
  constructor(
    @InjectModel(Banner.name)
    private readonly bannerModel: Model<BannerDocument>,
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

  async invalidateStorefrontCache(): Promise<void> {
    const current = await this.getStorefrontCacheVersion();
    await this.cacheManager.del(`storefront:v${current}:banners`);
    await this.cacheManager.set(STOREFRONT_CACHE_VERSION_KEY, current + 1, 0);
  }

  private serializeAdminBanner(doc: BannerDocument) {
    return {
      id: doc._id.toString(),
      imageDesktopUrl: doc.imageDesktopUrl,
      imageMobileUrl: doc.imageMobileUrl || undefined,
      altText: doc.altText || '',
      linkUrl: doc.linkUrl || undefined,
      order: doc.order ?? 0,
      isActive: Boolean(doc.isActive),
      createdAt: doc.createdAt?.toISOString?.() ?? undefined,
      updatedAt: doc.updatedAt?.toISOString?.() ?? undefined,
    };
  }

  private serializePublicBanner(doc: Record<string, unknown>) {
    return {
      id: String(doc._id),
      imageDesktopUrl: String(doc.imageDesktopUrl || ''),
      ...(doc.imageMobileUrl
        ? { imageMobileUrl: String(doc.imageMobileUrl) }
        : {}),
      altText: String(doc.altText || ''),
      ...(doc.linkUrl ? { linkUrl: String(doc.linkUrl) } : {}),
      order: Number(doc.order ?? 0),
    };
  }

  async listPublicBanners() {
    const version = await this.getStorefrontCacheVersion();
    const cacheKey = `storefront:v${version}:banners`;
    const cached =
      await this.cacheManager.get<
        ReturnType<BannersService['serializePublicBanner']>[]
      >(cacheKey);
    if (cached) {
      return cached;
    }

    const docs = await this.bannerModel
      .find({ isActive: true })
      .sort({ order: 1, createdAt: 1 })
      .select('_id imageDesktopUrl imageMobileUrl altText linkUrl order')
      .lean()
      .exec();

    const result = docs.map((d) =>
      this.serializePublicBanner(d as unknown as Record<string, unknown>),
    );
    await this.cacheManager.set(cacheKey, result, STOREFRONT_CACHE_TTL_MS);
    return result;
  }

  async listAdminBanners() {
    const docs = await this.bannerModel
      .find()
      .sort({ order: 1, createdAt: 1 })
      .exec();
    return docs.map((d) => this.serializeAdminBanner(d));
  }

  async createBanner(
    dto: CreateBannerDto,
    files: {
      desktopImage?: Express.Multer.File[];
      mobileImage?: Express.Multer.File[];
    },
    meta: BannerContextMeta,
  ) {
    const count = await this.bannerModel.countDocuments().exec();
    if (count >= MAX_BANNERS_COUNT) {
      throw new BadRequestException(
        `لا يمكن إضافة أكثر من ${MAX_BANNERS_COUNT} بانرات. يرجى حذف بانر قديم أولاً.`,
      );
    }

    const desktopFile = files?.desktopImage?.[0];
    if (!desktopFile || !desktopFile.buffer?.length) {
      throw new BadRequestException('يرجى رفع صورة البانر الأساسية (سطح المكتب).');
    }

    const linkUrl = validateAndSanitizeBannerLink(dto.linkUrl);
    const altText = dto.altText?.trim() ?? '';

    const mobileFile = files?.mobileImage?.[0];
    let imageDesktopUrl = '';
    let imageMobileUrl = '';

    if (mobileFile && mobileFile.buffer?.length) {
      const [desktopProcessed, mobileProcessed] = await Promise.all([
        processAndStoreImage({
          buffer: desktopFile.buffer,
          subDir: 'banners',
          maxSizeBytes: 8 * 1024 * 1024,
          variants: [{ suffix: 'desktop', maxWidth: 1920 }],
        }),
        processAndStoreImage({
          buffer: mobileFile.buffer,
          subDir: 'banners',
          maxSizeBytes: 8 * 1024 * 1024,
          variants: [{ suffix: 'mobile', maxWidth: 800 }],
        }),
      ]);
      imageDesktopUrl = desktopProcessed.desktop;
      imageMobileUrl = mobileProcessed.mobile;
    } else {
      const processed = await processAndStoreImage({
        buffer: desktopFile.buffer,
        subDir: 'banners',
        maxSizeBytes: 8 * 1024 * 1024,
        variants: [
          { suffix: 'desktop', maxWidth: 1920 },
          { suffix: 'mobile', maxWidth: 800 },
        ],
      });
      imageDesktopUrl = processed.desktop;
      imageMobileUrl = processed.mobile;
    }

    const maxOrderDoc = await this.bannerModel
      .findOne()
      .sort({ order: -1 })
      .select('order')
      .exec();
    const nextOrder = (maxOrderDoc?.order ?? 0) + 1;

    const created = await this.bannerModel.create({
      imageDesktopUrl,
      imageMobileUrl,
      altText,
      linkUrl,
      order: nextOrder,
      isActive: dto.isActive ?? true,
    });

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'store',
      action: 'store.banner.create',
      entityId: created._id.toString(),
      summary: `إضافة بانر جديد للصفحة الرئيسية (${altText || created._id.toString()})`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.invalidateStorefrontCache();
    return this.serializeAdminBanner(created);
  }

  async updateBanner(
    id: string,
    dto: UpdateBannerDto,
    files: {
      desktopImage?: Express.Multer.File[];
      mobileImage?: Express.Multer.File[];
    },
    meta: BannerContextMeta,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('البانر غير موجود.');
    }
    const banner = await this.bannerModel.findById(id).exec();
    if (!banner) {
      throw new NotFoundException('البانر غير موجود.');
    }

    if (dto.altText !== undefined) {
      banner.altText = dto.altText.trim();
    }
    if (dto.linkUrl !== undefined) {
      banner.linkUrl = validateAndSanitizeBannerLink(dto.linkUrl);
    }
    if (dto.isActive !== undefined) {
      banner.isActive = dto.isActive;
    }

    const desktopFile = files?.desktopImage?.[0];
    const mobileFile = files?.mobileImage?.[0];

    if (desktopFile && desktopFile.buffer?.length) {
      const oldDesktop = banner.imageDesktopUrl;
      if (mobileFile && mobileFile.buffer?.length) {
        const oldMobile = banner.imageMobileUrl;
        const [desktopProcessed, mobileProcessed] = await Promise.all([
          processAndStoreImage({
            buffer: desktopFile.buffer,
            subDir: 'banners',
            maxSizeBytes: 8 * 1024 * 1024,
            variants: [{ suffix: 'desktop', maxWidth: 1920 }],
          }),
          processAndStoreImage({
            buffer: mobileFile.buffer,
            subDir: 'banners',
            maxSizeBytes: 8 * 1024 * 1024,
            variants: [{ suffix: 'mobile', maxWidth: 800 }],
          }),
        ]);
        banner.imageDesktopUrl = desktopProcessed.desktop;
        banner.imageMobileUrl = mobileProcessed.mobile;
        deleteUploadedFile(oldDesktop);
        deleteUploadedFile(oldMobile);
      } else {
        const oldMobile = banner.imageMobileUrl;
        const processed = await processAndStoreImage({
          buffer: desktopFile.buffer,
          subDir: 'banners',
          maxSizeBytes: 8 * 1024 * 1024,
          variants: [
            { suffix: 'desktop', maxWidth: 1920 },
            { suffix: 'mobile', maxWidth: 800 },
          ],
        });
        banner.imageDesktopUrl = processed.desktop;
        banner.imageMobileUrl = processed.mobile;
        deleteUploadedFile(oldDesktop);
        deleteUploadedFile(oldMobile);
      }
    } else if (mobileFile && mobileFile.buffer?.length) {
      const oldMobile = banner.imageMobileUrl;
      const mobileProcessed = await processAndStoreImage({
        buffer: mobileFile.buffer,
        subDir: 'banners',
        maxSizeBytes: 8 * 1024 * 1024,
        variants: [{ suffix: 'mobile', maxWidth: 800 }],
      });
      banner.imageMobileUrl = mobileProcessed.mobile;
      deleteUploadedFile(oldMobile);
    } else if (dto.removeMobileImage) {
      const oldMobile = banner.imageMobileUrl;
      banner.imageMobileUrl = '';
      deleteUploadedFile(oldMobile);
    }

    await banner.save();

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'store',
      action: 'store.banner.update',
      entityId: banner._id.toString(),
      summary: `تعديل بانر الصفحة الرئيسية (${banner.altText || banner._id.toString()})`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.invalidateStorefrontCache();
    return this.serializeAdminBanner(banner);
  }

  async toggleBannerActive(
    id: string,
    dto: ToggleBannerActiveDto,
    meta: BannerContextMeta,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('البانر غير موجود.');
    }
    const banner = await this.bannerModel.findById(id).exec();
    if (!banner) {
      throw new NotFoundException('البانر غير موجود.');
    }

    banner.isActive = dto.isActive;
    await banner.save();

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'store',
      action: 'store.banner.status',
      entityId: banner._id.toString(),
      summary: `${dto.isActive ? 'تفعيل' : 'إيقاف'} بانر الصفحة الرئيسية (${banner.altText || banner._id.toString()})`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.invalidateStorefrontCache();
    return this.serializeAdminBanner(banner);
  }

  async reorderBanners(dto: ReorderBannersDto, meta: BannerContextMeta) {
    await Promise.all(
      dto.orderedIds.map((id, index) => {
        if (!Types.ObjectId.isValid(id)) return Promise.resolve();
        return this.bannerModel
          .updateOne({ _id: id }, { $set: { order: index + 1 } })
          .exec();
      }),
    );

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'store',
      action: 'store.banner.reorder',
      summary: 'إعادة ترتيب بانرات الصفحة الرئيسية',
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.invalidateStorefrontCache();
    return this.listAdminBanners();
  }

  async deleteBanner(id: string, meta: BannerContextMeta) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('البانر غير موجود.');
    }
    const banner = await this.bannerModel.findById(id).exec();
    if (!banner) {
      throw new NotFoundException('البانر غير موجود.');
    }

    const oldDesktop = banner.imageDesktopUrl;
    const oldMobile = banner.imageMobileUrl;

    await this.bannerModel.deleteOne({ _id: banner._id }).exec();
    deleteUploadedFile(oldDesktop);
    deleteUploadedFile(oldMobile);

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'store',
      action: 'store.banner.delete',
      entityId: banner._id.toString(),
      summary: `حذف بانر الصفحة الرئيسية (${banner.altText || banner._id.toString()})`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.invalidateStorefrontCache();
    return { deleted: true };
  }
}
