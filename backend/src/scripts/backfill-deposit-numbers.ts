import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';
import mongoose from 'mongoose';
import {
  generateSixDigitDepositNumber,
  isDuplicateKeyError,
} from '../modules/customers/deposit-number.util';

loadEnv({ path: resolve(process.cwd(), '.env') });
loadEnv({ path: resolve(process.cwd(), '../.env') });

const BATCH_SIZE = 100;
const MAX_RETRIES_PER_DOC = 10;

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
  const missingFilter = {
    $or: [
      { depositNumber: { $exists: false } },
      { depositNumber: null },
      { depositNumber: '' },
    ],
  };

  const totalMissing = await col.countDocuments(missingFilter);
  console.log(`Mode: ${apply ? 'APPLY' : 'DRY-RUN (read-only)'}`);
  console.log(`Deposits missing depositNumber: ${totalMissing}`);

  if (totalMissing === 0) {
    await mongoose.disconnect();
    return;
  }

  if (!apply) {
    const sampleDocs = await col
      .find(missingFilter)
      .project({ _id: 1, customerId: 1, amount: 1, createdAt: 1 })
      .sort({ createdAt: 1 })
      .limit(10)
      .toArray();

    const previewSet = new Set<string>();
    const samples = sampleDocs.map((doc) => {
      let candidate = generateSixDigitDepositNumber();
      while (previewSet.has(candidate)) {
        candidate = generateSixDigitDepositNumber();
      }
      previewSet.add(candidate);
      return {
        _id: doc._id.toString(),
        amount: doc.amount,
        suggestedDepositNumber: candidate,
      };
    });

    console.log('Sample proposed deposit numbers (no database writes performed):');
    console.table(samples);
    console.log('Re-run with --apply to write depositNumber values.');
    await mongoose.disconnect();
    return;
  }

  let updatedCount = 0;
  let failedCount = 0;

  // Process in batches until no matching documents remain (or only failed docs remain)
  const failedIds = new Set<string>();
  while (true) {
    const batch = await col
      .find({
        ...missingFilter,
        ...(failedIds.size > 0
          ? {
              _id: {
                $nin: Array.from(failedIds).map(
                  (id) => new mongoose.Types.ObjectId(id),
                ),
              },
            }
          : {}),
      })
      .project({ _id: 1 })
      .limit(BATCH_SIZE)
      .toArray();

    if (batch.length === 0) {
      break;
    }

    for (const doc of batch) {
      let assigned = false;
      for (let attempt = 1; attempt <= MAX_RETRIES_PER_DOC; attempt++) {
        const depositNumber = generateSixDigitDepositNumber();
        try {
          const res = await col.updateOne(
            { _id: doc._id, ...missingFilter },
            { $set: { depositNumber } },
          );
          if (res.modifiedCount > 0 || res.matchedCount === 0) {
            assigned = true;
            if (res.modifiedCount > 0) updatedCount += 1;
            break;
          }
        } catch (err) {
          if (isDuplicateKeyError(err) && attempt < MAX_RETRIES_PER_DOC) {
            continue;
          }
          if (!isDuplicateKeyError(err)) {
            throw err;
          }
        }
      }

      if (!assigned) {
        failedCount += 1;
        failedIds.add(doc._id.toString());
        console.error(`Failed to assign unique depositNumber for _id=${doc._id.toString()}`);
      }
    }
  }

  console.log(`Backfill complete. Updated: ${updatedCount}, Failed: ${failedCount}`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Backfill failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
