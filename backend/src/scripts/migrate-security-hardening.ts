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
  const missingTokenVersionCount = await customersCol.countDocuments({
    tokenVersion: { $exists: false },
  });
  const missingStrikesCount = await customersCol.countDocuments({
    securityStrikes: { $exists: false },
  });

  console.log(`Mode: ${apply ? 'APPLY' : 'DRY-RUN (read-only)'}`);
  console.log(`Customers missing tokenVersion: ${missingTokenVersionCount}`);
  console.log(`Customers missing securityStrikes: ${missingStrikesCount}`);

  if (!apply) {
    console.log('Dry-run complete. Re-run with --apply to migrate fields and create indexes.');
    await mongoose.disconnect();
    return;
  }

  const custRes = await customersCol.updateMany(
    {
      $or: [
        { tokenVersion: { $exists: false } },
        { securityStrikes: { $exists: false } },
      ],
    },
    {
      $set: {
        tokenVersion: 0,
        securityStrikes: 0,
        highSeverityTimestamps: [],
      },
    },
  );

  await customersCol.createIndex({ lockedUntil: 1 });
  await db
    .collection('security_events')
    .createIndex(
      { createdAt: 1 },
      { expireAfterSeconds: 90 * 24 * 60 * 60, name: 'ttl_security_events_90d' },
    );
  await db
    .collection('customer_refresh_tokens')
    .createIndex(
      { expiresAt: 1 },
      { expireAfterSeconds: 0, name: 'ttl_customer_refresh_tokens' },
    );

  console.log(`Migration complete. Updated customers: ${custRes.modifiedCount ?? 0}`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Migration failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
