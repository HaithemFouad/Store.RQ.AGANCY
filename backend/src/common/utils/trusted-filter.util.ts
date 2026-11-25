import { Types, trusted } from 'mongoose';

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  if (
    value instanceof Date ||
    value instanceof Types.ObjectId ||
    value instanceof RegExp ||
    Buffer.isBuffer(value) ||
    Array.isArray(value)
  ) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Recursively marks a server-constructed Mongoose filter and any nested
 * operator objects/arrays as `trusted()` so `mongoose.set('sanitizeFilter', true)`
 * does not strip server-owned `$`-operators (`$in`, `$ne`, `$or`, `$gte`, etc.).
 *
 * NEVER pass raw untrusted user-input objects directly into this helper.
 */
export function trustFilter<T>(filter: T): T {
  if (Array.isArray(filter)) {
    return filter.map((item) => trustFilter(item)) as unknown as T;
  }
  if (!isPlainRecord(filter)) {
    return filter;
  }
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(filter)) {
    out[key] = trustFilter(val);
  }
  return trusted(out) as unknown as T;
}
