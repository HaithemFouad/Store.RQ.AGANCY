import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';
import mongoose from 'mongoose';
import { DEPOSIT_EXPIRY_MS } from '../modules/customers/deposit-state-machine';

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

  const col = db.collection('customer_deposits');
  const now = new Date();

  const legacyApprovedCount = await col.countDocuments({ status: 'approved' });
  const missingExpiresCount = await col.countDocuments({
    $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }],
  });

  // Find customers with more than 1 active request (pending | under_review)
  const duplicateGroups = await col
    .aggregate<{ _id: mongoose.Types.ObjectId; ids: mongoose.Types.ObjectId[]; count: number }>([
      { $match: { status: { $in: ['pending', 'under_review'] } } },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: '$customerId',
          ids: { $push: '$_id' },
          count: { $sum: 1 },
        },
      },
      { $match: { count: { $gt: 1 } } },
    ])
    .toArray();

  const duplicateToCloseCount = duplicateGroups.reduce(
    (sum, g) => sum + Math.max(0, g.count - 1),
    0,
  );

  console.log(`Mode: ${apply ? 'APPLY' : 'DRY-RUN (read-only)'}`);
  console.log(`Legacy status='approved' docs to migrate -> 'confirmed': ${legacyApprovedCount}`);
  console.log(`Docs missing expiresAt: ${missingExpiresCount}`);
  console.log(`Customers with duplicate active deposits: ${duplicateGroups.length} (docs to close: ${duplicateToCloseCount})`);

  if (!apply) {
    console.log('Dry-run complete. Re-run with --apply BEFORE starting the server with the partial unique index.');
    await mongoose.disconnect();
    return;
  }

  // 1. Close duplicate active requests (keep newest per customer, mark older ones expired)
  let closedDuplicates = 0;
  for (const group of duplicateGroups) {
    const [, ...olderIds] = group.ids;
    if (olderIds.length === 0) continue;
    const res = await col.updateMany(
      { _id: { $in: olderIds }, status: { $in: ['pending', 'under_review'] } },
      {
        $set: { status: 'expired' },
        $push: {
          statusHistory: {
            from: 'pending',
            to: 'expired',
            actor: 'system:migration',
            at: now,
            note: 'إغلاق طلب مكرر قديم قبل تفعيل الفهرس الفريد',
          },
        } as never,
      },
    );
    closedDuplicates += res.modifiedCount ?? 0;
  }

  // 2. Backfill expiresAt on docs missing it, and expire old pending docs past 20 minutes
  const docsMissingExpiry = await col
    .find({ $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }] })
    .project({ _id: 1, status: 1, createdAt: 1 })
    .toArray();

  let backfilledExpiry = 0;
  let expiredOldPending = 0;
  for (const doc of docsMissingExpiry) {
    const baseCreated =
      doc.createdAt instanceof Date ? doc.createdAt : now;
    const computedExpiry = new Date(baseCreated.getTime() + DEPOSIT_EXPIRY_MS);
    const shouldExpire =
      doc.status === 'pending' && now.getTime() >= computedExpiry.getTime();

    await col.updateOne(
      { _id: doc._id },
      {
        $set: {
          expiresAt: computedExpiry,
          ...(shouldExpire ? { status: 'expired' } : {}),
        },
        ...(shouldExpire
          ? {
              $push: {
                statusHistory: {
                  from: 'pending',
                  to: 'expired',
                  actor: 'system:migration',
                  at: now,
                  note: 'انتهاء مهلة طلب قديم أثناء الترحيل',
                },
              } as never,
            }
          : {}),
      },
    );
    backfilledExpiry += 1;
    if (shouldExpire) expiredOldPending += 1;
  }

  // 3. Migrate legacy status='approved' -> 'confirmed'
  const approvedRes = await col.updateMany(
    { status: 'approved' },
    [
      {
        $set: {
          status: 'confirmed',
          confirmedAt: { $ifNull: ['$confirmedAt', { $ifNull: ['$reviewedAt', '$updatedAt'] }] },
        },
      },
    ],
  );

  // 4. Create required indexes safely after cleanup
  await col.createIndex(
    { customerId: 1 },
    {
      unique: true,
      partialFilterExpression: { status: { $in: ['pending', 'under_review'] } },
      name: 'uniq_active_deposit_per_customer',
    },
  );
  await col.createIndex({ status: 1, expiresAt: 1 });

  console.log(
    `Migration complete: closedDuplicates=${closedDuplicates}, backfilledExpiry=${backfilledExpiry}, expiredOldPending=${expiredOldPending}, migratedApproved=${approvedRes.modifiedCount ?? 0}`,
  );
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Migration failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
