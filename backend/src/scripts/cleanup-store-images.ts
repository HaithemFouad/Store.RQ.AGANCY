import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';
import mongoose from 'mongoose';
import {
  DEFAULT_PRODUCT_ICON,
  DEFAULT_SECTION_ICON,
} from '../modules/store/dto/store.dto';

loadEnv({ path: resolve(process.cwd(), '.env') });
loadEnv({ path: resolve(process.cwd(), '../.env') });

const VALID_UPLOAD_PATH_REGEX =
  /^\/uploads\/(products|sections)\/[a-f0-9-]+(-thumb|-full)?\.webp$/;
const VALID_MATERIAL_ICON_REGEX = /^[a-z][a-z0-9_]{1,40}$/;

function isValidSectionIconOrUpload(val: unknown): boolean {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  return (
    VALID_UPLOAD_PATH_REGEX.test(trimmed) ||
    VALID_MATERIAL_ICON_REGEX.test(trimmed)
  );
}

function isValidProductLogoOrUpload(val: unknown): boolean {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  return (
    VALID_UPLOAD_PATH_REGEX.test(trimmed) ||
    VALID_MATERIAL_ICON_REGEX.test(trimmed)
  );
}

function isValidProductBannerOrEmpty(val: unknown): boolean {
  if (val === undefined || val === null) return true;
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return true;
  return VALID_UPLOAD_PATH_REGEX.test(trimmed);
}

function classifyInvalidReason(
  val: unknown,
): 'blob' | 'data' | 'other_invalid' {
  if (typeof val === 'string') {
    const trimmed = val.trim().toLowerCase();
    if (trimmed.startsWith('blob:')) return 'blob';
    if (trimmed.startsWith('data:')) return 'data';
  }
  return 'other_invalid';
}

async function run() {
  const apply = process.argv.includes('--apply');
  const uri =
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/rokon_rawqan_store';

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('Failed to get MongoDB database instance.');
  }

  const sectionsCol = db.collection('store_sections');
  const productsCol = db.collection('store_products');

  const [sections, products] = await Promise.all([
    sectionsCol.find({}).project({ _id: 1, icon: 1 }).toArray(),
    productsCol.find({}).project({ _id: 1, logo: 1, banner: 1 }).toArray(),
  ]);

  let sectionInvalidTotal = 0;
  let sectionBlobCount = 0;
  let sectionDataCount = 0;
  let sectionOtherCount = 0;
  const invalidSectionIds: mongoose.Types.ObjectId[] = [];

  for (const sec of sections) {
    if (!isValidSectionIconOrUpload(sec.icon)) {
      sectionInvalidTotal++;
      const reason = classifyInvalidReason(sec.icon);
      if (reason === 'blob') sectionBlobCount++;
      else if (reason === 'data') sectionDataCount++;
      else sectionOtherCount++;
      invalidSectionIds.push(sec._id as mongoose.Types.ObjectId);
    }
  }

  let productInvalidLogoTotal = 0;
  let productLogoBlobCount = 0;
  let productLogoDataCount = 0;
  let productLogoOtherCount = 0;
  const invalidProductLogoIds: mongoose.Types.ObjectId[] = [];

  let productInvalidBannerTotal = 0;
  let productBannerBlobCount = 0;
  let productBannerDataCount = 0;
  let productBannerOtherCount = 0;
  const invalidProductBannerIds: mongoose.Types.ObjectId[] = [];

  for (const prod of products) {
    if (!isValidProductLogoOrUpload(prod.logo)) {
      productInvalidLogoTotal++;
      const reason = classifyInvalidReason(prod.logo);
      if (reason === 'blob') productLogoBlobCount++;
      else if (reason === 'data') productLogoDataCount++;
      else productLogoOtherCount++;
      invalidProductLogoIds.push(prod._id as mongoose.Types.ObjectId);
    }

    if (!isValidProductBannerOrEmpty(prod.banner)) {
      productInvalidBannerTotal++;
      const reason = classifyInvalidReason(prod.banner);
      if (reason === 'blob') productBannerBlobCount++;
      else if (reason === 'data') productBannerDataCount++;
      else productBannerOtherCount++;
      invalidProductBannerIds.push(prod._id as mongoose.Types.ObjectId);
    }
  }

  const summary: Record<string, unknown> = {
    mode: apply ? 'APPLY' : 'DRY_RUN',
    sections: {
      total: sections.length,
      invalidIconCount: sectionInvalidTotal,
      blobCount: sectionBlobCount,
      dataCount: sectionDataCount,
      otherInvalidCount: sectionOtherCount,
    },
    products: {
      total: products.length,
      invalidLogoCount: productInvalidLogoTotal,
      logoBlobCount: productLogoBlobCount,
      logoDataCount: productLogoDataCount,
      logoOtherInvalidCount: productLogoOtherCount,
      invalidBannerCount: productInvalidBannerTotal,
      bannerBlobCount: productBannerBlobCount,
      bannerDataCount: productBannerDataCount,
      bannerOtherInvalidCount: productBannerOtherCount,
    },
  };

  if (apply) {
    let sectionsModified = 0;
    let productLogosModified = 0;
    let productBannersModified = 0;

    if (invalidSectionIds.length > 0) {
      const res = await sectionsCol.updateMany(
        { _id: { $in: invalidSectionIds } },
        { $set: { icon: DEFAULT_SECTION_ICON } },
      );
      sectionsModified = res.modifiedCount;
    }

    if (invalidProductLogoIds.length > 0) {
      const res = await productsCol.updateMany(
        { _id: { $in: invalidProductLogoIds } },
        { $set: { logo: DEFAULT_PRODUCT_ICON } },
      );
      productLogosModified = res.modifiedCount;
    }

    if (invalidProductBannerIds.length > 0) {
      const res = await productsCol.updateMany(
        { _id: { $in: invalidProductBannerIds } },
        { $set: { banner: '' } },
      );
      productBannersModified = res.modifiedCount;
    }

    summary.applied = {
      sectionsResetToCategoryIcon: sectionsModified,
      productLogosResetToInventoryIcon: productLogosModified,
      productBannersCleared: productBannersModified,
    };
  }

  console.log(JSON.stringify(summary, null, 2));
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Migration failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
