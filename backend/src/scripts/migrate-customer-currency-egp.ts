import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';
import mongoose from 'mongoose';

loadEnv({ path: resolve(process.cwd(), '.env') });
loadEnv({ path: resolve(process.cwd(), '../.env') });

async function run() {
  const apply = process.argv.includes('--apply');
  const uri =
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/rokon_rawqan_store';

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('Failed to get MongoDB database instance.');
  }

  const customersCol = db.collection('customers');
  const docs = await customersCol
    .find({})
    .project({ _id: 1, currency: 1 })
    .toArray();

  const countsByCurrency: Record<string, number> = {};
  let wouldChangeCount = 0;

  for (const doc of docs) {
    const raw =
      typeof doc.currency === 'string' && doc.currency.trim()
        ? doc.currency.trim()
        : '<missing>';
    countsByCurrency[raw] = (countsByCurrency[raw] ?? 0) + 1;
    if (raw !== 'EGP') {
      wouldChangeCount += 1;
    }
  }

  let modifiedCount = 0;
  if (apply && wouldChangeCount > 0) {
    const res = await customersCol.updateMany(
      { currency: { $ne: 'EGP' } },
      { $set: { currency: 'EGP' } },
    );
    modifiedCount = res.modifiedCount;
  }

  console.log(
    JSON.stringify(
      {
        mode: apply ? 'APPLY' : 'DRY_RUN',
        totalCustomers: docs.length,
        countsByCurrency,
        wouldChangeToEgpCount: wouldChangeCount,
        ...(apply ? { modifiedCount } : {}),
      },
      null,
      2,
    ),
  );

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Migration failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
