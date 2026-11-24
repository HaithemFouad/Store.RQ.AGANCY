import { BadRequestException } from '@nestjs/common';
import { trusted, type Types } from 'mongoose';

export type DepositRequestStatus =
  | 'pending'
  | 'under_review'
  | 'confirmed'
  | 'approved'
  | 'expired'
  | 'cancelled'
  | 'rejected';

export const ACTIVE_DEPOSIT_STATUSES: readonly DepositRequestStatus[] = [
  'pending',
  'under_review',
];

export const DEPOSIT_EXPIRY_MINUTES = 20;
export const DEPOSIT_EXPIRY_MS = DEPOSIT_EXPIRY_MINUTES * 60 * 1000;
export const LATE_RECEIPT_WINDOW_MS = 24 * 60 * 60 * 1000;

export const ALLOWED_DEPOSIT_TRANSITIONS: Record<
  DepositRequestStatus,
  readonly DepositRequestStatus[]
> = {
  pending: ['confirmed', 'expired', 'cancelled', 'under_review'],
  under_review: ['confirmed', 'rejected', 'under_review'],
  expired: ['under_review'],
  confirmed: [],
  approved: [],
  cancelled: [],
  rejected: [],
};

export interface DepositStatusHistoryEntry {
  from: DepositRequestStatus | null;
  to: DepositRequestStatus;
  actor: string;
  at: Date;
  note?: string;
}

export function isDepositExpiredAt(
  status: DepositRequestStatus,
  expiresAt?: Date | null,
  createdAt?: Date | null,
  now = new Date(),
): boolean {
  if (status !== 'pending') return false;
  if (expiresAt instanceof Date && !Number.isNaN(expiresAt.getTime())) {
    return now.getTime() >= expiresAt.getTime();
  }
  if (createdAt instanceof Date && !Number.isNaN(createdAt.getTime())) {
    return now.getTime() >= createdAt.getTime() + DEPOSIT_EXPIRY_MS;
  }
  // Legacy pending doc with neither expiresAt nor createdAt is treated as expired
  return true;
}

export function assertDepositTransition(
  from: DepositRequestStatus,
  to: DepositRequestStatus,
  options?: {
    expiresAt?: Date | null;
    createdAt?: Date | null;
    now?: Date;
  },
): void {
  const allowed = ALLOWED_DEPOSIT_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw new BadRequestException(
      `لا يمكن تغيير حالة طلب الإيداع من "${from}" إلى "${to}".`,
    );
  }

  if (from === 'under_review' && to === 'under_review') {
    const now = options?.now ?? new Date();
    const referenceExpiry =
      options?.expiresAt ??
      (options?.createdAt
        ? new Date(options.createdAt.getTime() + DEPOSIT_EXPIRY_MS)
        : null);
    if (referenceExpiry && now.getTime() < referenceExpiry.getTime()) {
      throw new BadRequestException(
        'لا يمكن إعادة رفع الإيصال قبل انتهاء مهلة الـ 20 دقيقة.',
      );
    }
  }

  if (from === 'expired' && to === 'under_review') {
    const now = options?.now ?? new Date();
    const referenceExpiry =
      options?.expiresAt ??
      (options?.createdAt
        ? new Date(options.createdAt.getTime() + DEPOSIT_EXPIRY_MS)
        : null);

    if (
      !referenceExpiry ||
      now.getTime() - referenceExpiry.getTime() > LATE_RECEIPT_WINDOW_MS
    ) {
      throw new BadRequestException(
        'انتهت مهلة الـ 24 ساعة لإرفاق إيصال على هذا الطلب المنتهي. يرجى التواصل مع الدعم الفني.',
      );
    }
  }
}

export function buildExpiredPendingFilter(
  now = new Date(),
  customerId?: Types.ObjectId,
) {
  const cutoff = new Date(now.getTime() - DEPOSIT_EXPIRY_MS);
  return trusted({
    ...(customerId ? { customerId } : {}),
    status: 'pending' as const,
    $or: [
      { expiresAt: trusted({ $lt: now }) },
      {
        expiresAt: trusted({ $exists: false }),
        createdAt: trusted({ $lt: cutoff }),
      },
      { expiresAt: null, createdAt: trusted({ $lt: cutoff }) },
    ],
  });
}

export function buildStatusHistoryEntry(params: {
  from: DepositRequestStatus | null;
  to: DepositRequestStatus;
  actor: string;
  at?: Date;
  note?: string;
}): DepositStatusHistoryEntry {
  return {
    from: params.from,
    to: params.to,
    actor: params.actor,
    at: params.at ?? new Date(),
    ...(params.note ? { note: params.note } : {}),
  };
}
