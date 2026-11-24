import { InternalServerErrorException } from '@nestjs/common';
import { Types } from 'mongoose';
import {
  createDepositWithUniqueNumber,
  generateSixDigitDepositNumber,
} from './deposit-number.util';
import { CustomersFinanceService } from './customers-finance.service';

describe('DepositNumber (6-digit display number)', () => {
  it('generates a 6-digit string in range 100000..999999', () => {
    for (let i = 0; i < 50; i++) {
      const num = generateSixDigitDepositNumber();
      expect(num).toMatch(/^\d{6}$/);
      const parsed = Number(num);
      expect(parsed).toBeGreaterThanOrEqual(100000);
      expect(parsed).toBeLessThanOrEqual(999999);
    }
  });

  it('retries when MongoDB throws E11000 duplicate key error and succeeds', async () => {
    const seen: string[] = [];
    let calls = 0;

    const result = await createDepositWithUniqueNumber(async (num) => {
      calls += 1;
      seen.push(num);
      if (calls < 3) {
        const dupErr = Object.assign(new Error('E11000 duplicate key error'), {
          code: 11000,
        });
        throw dupErr;
      }
      return { depositNumber: num };
    });

    expect(calls).toBe(3);
    expect(seen).toHaveLength(3);
    expect(result.depositNumber).toMatch(/^\d{6}$/);
  });

  it('throws clear error without saving when all 10 attempts fail with E11000', async () => {
    let calls = 0;
    await expect(
      createDepositWithUniqueNumber(async () => {
        calls += 1;
        throw Object.assign(new Error('E11000 duplicate key error'), {
          code: 11000,
        });
      }, 10),
    ).rejects.toThrow(InternalServerErrorException);

    expect(calls).toBe(10);
  });

  function createFinanceService(options?: {
    deposits?: Array<Record<string, any>>;
    customers?: Array<Record<string, any>>;
    createImpl?: jest.Mock;
    findByIdImpl?: jest.Mock;
    findOneAndUpdateImpl?: jest.Mock;
  }) {
    const deposits = options?.deposits ?? [];
    const customers = options?.customers ?? [];

    const depositModel = {
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(deposits),
        }),
      }),
      findById:
        options?.findByIdImpl ??
        jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(deposits[0] ?? null),
        }),
      findOneAndUpdate:
        options?.findOneAndUpdateImpl ??
        jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(deposits[0] ?? null),
        }),
      create: options?.createImpl ?? jest.fn(),
    };

    const customerModel = {
      find: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(customers),
      }),
      findById: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(customers[0] ?? null),
      }),
    };

    const auditLogsService = {
      record: jest.fn().mockResolvedValue(undefined),
    };

    const connection = {
      startSession: jest.fn(),
    };

    return new CustomersFinanceService(
      connection as never,
      customerModel as never,
      {} as never,
      {} as never,
      depositModel as never,
      {} as never,
      auditLogsService as never,
    );
  }

  it('creates deposit with 6-digit depositNumber and includes it in response', async () => {
    const custId = new Types.ObjectId();
    const depId = new Types.ObjectId();
    const customer = {
      _id: custId,
      customerCode: 'RQ-1001',
      displayName: 'أحمد علي',
      email: 'a@example.com',
      phone: '01000000000',
    };

    const createMock = jest.fn().mockImplementation(async (payload) => ({
      _id: depId,
      ...payload,
      createdAt: new Date('2026-11-23T08:00:00Z'),
      reviewedAt: null,
      rejectionReason: null,
      internalNotes: '',
      reviewedBy: null,
    }));

    const service = createFinanceService({
      customers: [customer],
      createImpl: createMock,
    });

    const res = await service.createDeposit(
      {
        customerId: custId.toString(),
        amount: 250,
        paymentMethod: 'فودافون كاش',
      },
      { id: 'admin-1', email: 'admin@rq.local', role: 'super_admin' } as never,
      {} as never,
    );

    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        depositNumber: expect.stringMatching(/^\d{6}$/),
      }),
    );
    expect(res.deposit.depositNumber).toMatch(/^\d{6}$/);
    expect(res.deposit.customerCode).toBe('RQ-1001');
  });

  it('searches deposits by depositNumber (exact and prefix) and keeps id-based lookup', async () => {
    const custId = new Types.ObjectId();
    const dep1Id = new Types.ObjectId();
    const dep2Id = new Types.ObjectId();
    const customer = {
      _id: custId,
      customerCode: 'RQ-1001',
      displayName: 'أحمد علي',
      email: 'a@example.com',
      phone: '01000000000',
    };

    const d1 = {
      _id: dep1Id,
      depositNumber: '482910',
      customerId: custId,
      amount: 100,
      paymentMethod: 'فودافون كاش',
      status: 'pending',
      transactionReference: 'REF-1',
      receiptUrl: null,
      reviewedBy: null,
      reviewedAt: null,
      rejectionReason: null,
      internalNotes: '',
      createdAt: new Date('2026-11-23T08:00:00Z'),
    };
    const d2 = {
      _id: dep2Id,
      depositNumber: '915004',
      customerId: custId,
      amount: 300,
      paymentMethod: 'إنستاباي',
      status: 'approved',
      transactionReference: 'REF-2',
      receiptUrl: null,
      reviewedBy: 'admin@rq.local',
      reviewedAt: new Date('2026-11-23T08:30:00Z'),
      rejectionReason: null,
      internalNotes: '',
      createdAt: new Date('2026-11-23T07:00:00Z'),
    };

    const service = createFinanceService({
      deposits: [d1, d2],
      customers: [customer],
    });

    const exact = await service.listDeposits(undefined, '482910');
    expect(exact).toHaveLength(1);
    expect(exact[0].id).toBe(dep1Id.toString());
    expect(exact[0].depositNumber).toBe('482910');

    const withHashPrefix = await service.listDeposits(undefined, '#915');
    expect(withHashPrefix).toHaveLength(1);
    expect(withHashPrefix[0].id).toBe(dep2Id.toString());

    const byId = await service.getDepositById(dep1Id.toString());
    expect(byId.id).toBe(dep1Id.toString());
    expect(byId.depositNumber).toBe('482910');
  });
});
