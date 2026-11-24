jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => undefined,
  CronExpression: { EVERY_MINUTE: '* * * * *' },
}));

import { BadRequestException, ConflictException } from '@nestjs/common';
import mongoose, { Types } from 'mongoose';
import { DepositExpiryScheduler } from './deposit-expiry.scheduler';
import {
  assertDepositTransition,
  buildExpiredPendingFilter,
  DEPOSIT_EXPIRY_MS,
  isDepositExpiredAt,
  LATE_RECEIPT_WINDOW_MS,
} from './deposit-state-machine';
import { CustomersFinanceService } from './customers-finance.service';
import {
  CustomerDeposit,
  CustomerDepositSchema,
} from './schemas/customer-deposit.schema';

describe('Deposit State Machine, Expiry & Idempotency', () => {
  describe('assertDepositTransition', () => {
    it('allows valid transitions', () => {
      expect(() => assertDepositTransition('pending', 'confirmed')).not.toThrow();
      expect(() => assertDepositTransition('pending', 'expired')).not.toThrow();
      expect(() => assertDepositTransition('pending', 'cancelled')).not.toThrow();
      expect(() => assertDepositTransition('pending', 'under_review')).not.toThrow();
      expect(() => assertDepositTransition('under_review', 'confirmed')).not.toThrow();
      expect(() => assertDepositTransition('under_review', 'rejected')).not.toThrow();

      const now = new Date('2026-11-23T12:00:00Z');
      const expiresAt = new Date(now.getTime() - 2 * 60 * 60 * 1000);
      expect(() =>
        assertDepositTransition('expired', 'under_review', { expiresAt, now }),
      ).not.toThrow();
    });

    it('rejects invalid transitions', () => {
      expect(() => assertDepositTransition('confirmed', 'cancelled')).toThrow(
        BadRequestException,
      );
      expect(() => assertDepositTransition('cancelled', 'under_review')).toThrow(
        BadRequestException,
      );
      expect(() => assertDepositTransition('rejected', 'confirmed')).toThrow(
        BadRequestException,
      );
    });

    it('rejects expired -> under_review after 24 hours', () => {
      const now = new Date('2026-11-25T12:00:00Z');
      const expiresAt = new Date(now.getTime() - LATE_RECEIPT_WINDOW_MS - 1000);
      expect(() =>
        assertDepositTransition('expired', 'under_review', { expiresAt, now }),
      ).toThrow(BadRequestException);
    });
  });

  describe('Expiry Logic', () => {
    it('detects expired pending deposits and handles missing expiresAt', () => {
      const now = new Date('2026-11-23T12:00:00Z');
      expect(
        isDepositExpiredAt(
          'pending',
          new Date(now.getTime() - 1000),
          now,
          now,
        ),
      ).toBe(true);
      expect(
        isDepositExpiredAt(
          'pending',
          new Date(now.getTime() + 60_000),
          now,
          now,
        ),
      ).toBe(false);
      // Missing expiresAt falls back to createdAt + 20m
      expect(
        isDepositExpiredAt(
          'pending',
          null,
          new Date(now.getTime() - DEPOSIT_EXPIRY_MS - 1000),
          now,
        ),
      ).toBe(true);
      // Missing both expiresAt and createdAt is treated as expired
      expect(isDepositExpiredAt('pending', null, null, now)).toBe(true);
    });

    it('runs a single atomic updateMany in DepositExpiryScheduler', async () => {
      const exec = jest.fn().mockResolvedValue({ modifiedCount: 3 });
      const updateMany = jest.fn().mockReturnValue({ exec });
      const scheduler = new DepositExpiryScheduler({ updateMany } as never);

      const count = await scheduler.expirePendingDeposits();

      expect(count).toBe(3);
      expect(updateMany).toHaveBeenCalledTimes(1);
      expect(updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'pending' }),
        expect.objectContaining({
          $set: { status: 'expired' },
        }),
      );
    });
    it('casts buildExpiredPendingFilter cleanly even when mongoose sanitizeFilter=true', () => {
      const prevSanitize = mongoose.get('sanitizeFilter');
      mongoose.set('sanitizeFilter', true);
      try {
        const TestModel =
          mongoose.models[CustomerDeposit.name] ||
          mongoose.model(CustomerDeposit.name, CustomerDepositSchema);
        const filter = buildExpiredPendingFilter(
          new Date('2026-11-23T12:00:00Z'),
          new Types.ObjectId(),
        );
        const q = TestModel.find(filter);
        expect(() => q.cast(TestModel)).not.toThrow();
      } finally {
        mongoose.set('sanitizeFilter', prevSanitize);
      }
    });
  });

  describe('Idempotent Crediting', () => {
    it('returns alreadyApproved=true without crediting again when deposit is already confirmed', async () => {
      const depId = new Types.ObjectId();
      const custId = new Types.ObjectId();

      const existingDeposit = {
        _id: depId,
        customerId: custId,
        amount: 200,
        paymentMethod: 'فودافون كاش',
        status: 'confirmed',
        transactionReference: '',
        receiptUrl: null,
        reviewedBy: 'admin@rq.local',
        reviewedAt: new Date(),
        rejectionReason: null,
        internalNotes: '',
        createdAt: new Date(),
      };

      const depositModel = {
        findById: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue(existingDeposit),
          }),
        }),
        findOneAndUpdate: jest.fn(),
      };

      const customerModel = {
        findById: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue({
              _id: custId,
              customerCode: 'RQ-1001',
              displayName: 'أحمد',
              email: '',
              phone: '',
            }),
          }),
        }),
      };

      const walletModel = {
        findOne: jest.fn(),
        findOneAndUpdate: jest.fn(),
      };

      const sessionMock = {
        withTransaction: jest.fn(async (fn: () => Promise<void>) => fn()),
        endSession: jest.fn().mockResolvedValue(undefined),
      };

      const service = new CustomersFinanceService(
        { startSession: jest.fn().mockResolvedValue(sessionMock) } as never,
        customerModel as never,
        walletModel as never,
        {} as never,
        depositModel as never,
        {} as never,
        { record: jest.fn() } as never,
      );

      const result = await service.approveDeposit(
        depId.toString(),
        {},
        { id: 'admin-1', email: 'admin@rq.local', role: 'super_admin' } as never,
        {} as never,
      );

      expect(result.alreadyApproved).toBe(true);
      expect(depositModel.findOneAndUpdate).not.toHaveBeenCalled();
      expect(walletModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('uses atomic findOneAndUpdate({ _id, status: under_review }) and throws ConflictException on concurrent double-approve', async () => {
      const depId = new Types.ObjectId();
      const custId = new Types.ObjectId();

      const depositModel = {
        findById: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue({
              _id: depId,
              customerId: custId,
              status: 'under_review',
            }),
          }),
        }),
        findOneAndUpdate: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(null),
        }),
      };

      const sessionMock = {
        withTransaction: jest.fn(async (fn: () => Promise<void>) => fn()),
        endSession: jest.fn().mockResolvedValue(undefined),
      };

      const service = new CustomersFinanceService(
        { startSession: jest.fn().mockResolvedValue(sessionMock) } as never,
        {} as never,
        {} as never,
        {} as never,
        depositModel as never,
        {} as never,
        { record: jest.fn() } as never,
      );

      await expect(
        service.approveDeposit(
          depId.toString(),
          {},
          { id: 'admin-1', email: 'admin@rq.local', role: 'super_admin' } as never,
          {} as never,
        ),
      ).rejects.toThrow(ConflictException);

      expect(depositModel.findOneAndUpdate).toHaveBeenCalledWith(
        { _id: depId, status: 'under_review' },
        expect.any(Object),
        expect.any(Object),
      );
    });
  });
});
