import { InternalServerErrorException } from '@nestjs/common';
import { randomInt } from 'crypto';

/**
 * Generates a cryptographically random 6-digit deposit display number (100000..999999).
 */
export function generateSixDigitDepositNumber(): string {
  return randomInt(100000, 1000000).toString();
}

/**
 * Checks whether a MongoDB error is a duplicate key error (E11000).
 */
export function isDuplicateKeyError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { code?: unknown; codeName?: unknown };
  return record.code === 11000 || record.codeName === 'DuplicateKey';
}

/**
 * Attempts to persist a deposit with a unique 6-digit depositNumber,
 * retrying up to `maxAttempts` times when MongoDB throws E11000.
 */
export async function createDepositWithUniqueNumber<T>(
  createFn: (depositNumber: string) => Promise<T>,
  maxAttempts = 10,
): Promise<T> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const depositNumber = generateSixDigitDepositNumber();
    try {
      return await createFn(depositNumber);
    } catch (err) {
      if (isDuplicateKeyError(err) && attempt < maxAttempts) {
        continue;
      }
      if (isDuplicateKeyError(err)) {
        throw new InternalServerErrorException(
          'تعذر توليد رقم إيداع فريد بعد عدة محاولات، يرجى المحاولة مرة أخرى.',
        );
      }
      throw err;
    }
  }

  throw new InternalServerErrorException(
    'تعذر توليد رقم إيداع فريد بعد عدة محاولات، يرجى المحاولة مرة أخرى.',
  );
}
