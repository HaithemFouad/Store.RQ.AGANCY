import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';
import mongoose from 'mongoose';
import { generateUniqueSectionSlug } from '../common/utils/section-slug.util';

loadEnv({ path: resolve(process.cwd(), '.env') });
loadEnv({ path: resolve(process.cwd(), '../.env') });

interface SectionMigrationRow {
  id: string;
  name: string;
  nameEn: string;
  existingSlug: string | null;
  proposedSlug: string;
  usedFallback: boolean;
  needsUpdate: boolean;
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
  const sections = await sectionsCol
    .find({})
    .sort({ order: 1, createdAt: 1 })
    .project({
      _id: 1,
      name: 1,
      nameEn: 1,
      slug: 1,
      previousSlugs: 1,
      order: 1,
    })
    .toArray();

  const takenSlugs = new Set<string>();
  for (const sec of sections) {
    if (typeof sec.slug === 'string' && sec.slug.trim()) {
      takenSlugs.add(sec.slug.trim().toLowerCase());
    }
    if (Array.isArray(sec.previousSlugs)) {
      for (const prev of sec.previousSlugs) {
        if (typeof prev === 'string' && prev.trim()) {
          takenSlugs.add(prev.trim().toLowerCase());
        }
      }
    }
  }

  const rows: SectionMigrationRow[] = [];
  let indexCounter = 1;

  for (const sec of sections) {
    const idStr = String(sec._id);
    const nameAr = typeof sec.name === 'string' ? sec.name : '';
    const nameEn = typeof sec.nameEn === 'string' ? sec.nameEn.trim() : '';
    const existingSlug =
      typeof sec.slug === 'string' && sec.slug.trim()
        ? sec.slug.trim().toLowerCase()
        : null;

    if (existingSlug) {
      rows.push({
        id: idStr,
        name: nameAr,
        nameEn,
        existingSlug,
        proposedSlug: existingSlug,
        usedFallback: /^section-\d+$/.test(existingSlug) && !nameEn,
        needsUpdate: false,
      });
      indexCounter += 1;
      continue;
    }

    const fallbackIdx =
      typeof sec.order === 'number' && sec.order >= 1
        ? sec.order
        : indexCounter;
    const generated = generateUniqueSectionSlug({
      nameEn,
      fallbackIndex: fallbackIdx,
      takenSlugs,
    });
    takenSlugs.add(generated.slug);

    rows.push({
      id: idStr,
      name: nameAr,
      nameEn,
      existingSlug: null,
      proposedSlug: generated.slug,
      usedFallback: generated.usedFallback,
      needsUpdate: true,
    });

    indexCounter += 1;
  }

  let appliedCount = 0;
  if (apply) {
    for (const row of rows) {
      if (!row.needsUpdate) continue;
      const res = await sectionsCol.updateOne(
        {
          _id: new mongoose.Types.ObjectId(row.id),
          $or: [{ slug: { $exists: false } }, { slug: '' }, { slug: null }],
        },
        {
          $set: { slug: row.proposedSlug },
          $setOnInsert: { previousSlugs: [] },
        },
      );
      appliedCount += res.modifiedCount;
    }
  }

  console.log(
    JSON.stringify(
      {
        mode: apply ? 'APPLY' : 'DRY_RUN',
        totalSections: rows.length,
        sectionsNeedingSlug: rows.filter((r) => r.needsUpdate).length,
        fallbackSectionCount: rows.filter((r) => r.usedFallback).length,
        ...(apply ? { appliedCount } : {}),
        sections: rows,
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
