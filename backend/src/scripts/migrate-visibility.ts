import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';
import mongoose from 'mongoose';

loadEnv({ path: resolve(process.cwd(), '.env') });
loadEnv({ path: resolve(process.cwd(), '../.env') });

async function run() {
  const apply = process.argv.includes('--apply');
  const uri =
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/rokn_rawqan_store';

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('Failed to get MongoDB database instance.');
  }

  const sectionsCol = db.collection('store_sections');
  const productsCol = db.collection('store_products');

  const [
    totalSections,
    sectionsMissingVisible,
    sectionsMissingActiveTrue,
    sectionsMissingActiveFalse,
    totalProducts,
    productsMissingVisible,
    productsMissingActiveTrue,
    productsMissingActiveFalse,
  ] = await Promise.all([
    sectionsCol.countDocuments({}),
    sectionsCol.countDocuments({ isVisible: { $exists: false } }),
    sectionsCol.countDocuments({
      isVisible: { $exists: false },
      isActive: true,
    }),
    sectionsCol.countDocuments({
      isVisible: { $exists: false },
      isActive: { $ne: true },
    }),
    productsCol.countDocuments({}),
    productsCol.countDocuments({ isVisible: { $exists: false } }),
    productsCol.countDocuments({
      isVisible: { $exists: false },
      isActive: true,
    }),
    productsCol.countDocuments({
      isVisible: { $exists: false },
      isActive: { $ne: true },
    }),
  ]);

  console.log(
    JSON.stringify(
      {
        mode: apply ? 'APPLY' : 'DRY_RUN',
        sections: {
          total: totalSections,
          missingIsVisible: sectionsMissingVisible,
          willSetVisibleTrue: sectionsMissingActiveTrue,
          willSetVisibleFalse: sectionsMissingActiveFalse,
        },
        products: {
          total: totalProducts,
          missingIsVisible: productsMissingVisible,
          willSetVisibleTrue: productsMissingActiveTrue,
          willSetVisibleFalse: productsMissingActiveFalse,
        },
      },
      null,
      2,
    ),
  );

  if (apply) {
    const [secTrue, secFalse, prodTrue, prodFalse] = await Promise.all([
      sectionsCol.updateMany(
        { isVisible: { $exists: false }, isActive: true },
        { $set: { isVisible: true } },
      ),
      sectionsCol.updateMany(
        { isVisible: { $exists: false }, isActive: { $ne: true } },
        { $set: { isVisible: false } },
      ),
      productsCol.updateMany(
        { isVisible: { $exists: false }, isActive: true },
        { $set: { isVisible: true } },
      ),
      productsCol.updateMany(
        { isVisible: { $exists: false }, isActive: { $ne: true } },
        { $set: { isVisible: false } },
      ),
    ]);

    console.log(
      JSON.stringify(
        {
          applied: {
            sectionsUpdatedTrue: secTrue.modifiedCount,
            sectionsUpdatedFalse: secFalse.modifiedCount,
            productsUpdatedTrue: prodTrue.modifiedCount,
            productsUpdatedFalse: prodFalse.modifiedCount,
          },
        },
        null,
        2,
      ),
    );
  }

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
