import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { Types } from 'mongoose';
import request from 'supertest';
import { CUSTOMER_ACCESS_COOKIE } from '../src/modules/customer-auth/customer-auth.service';
import { CustomerDepositsController } from '../src/modules/customers/customer-deposits.controller';
import { DepositOcrService } from '../src/modules/customers/deposit-ocr.service';
import { CustomerDeposit } from '../src/modules/customers/schemas/customer-deposit.schema';
import { PaymentMethod } from '../src/modules/payment-methods/schemas/payment-method.schema';

describe('CustomerDepositsController (e2e) — 409 on second active request', () => {
  let app: INestApplication;
  const customerId = new Types.ObjectId();
  const activeDepositId = new Types.ObjectId();

  const storedDeposits: Array<Record<string, any>> = [];

  beforeAll(async () => {
    const depositModelMock = {
      updateMany: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ modifiedCount: 0 }),
      }),
      findOne: jest.fn().mockImplementation((query: Record<string, any>) => ({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockImplementation(async () => {
            if (query.status?.$in) {
              return (
                storedDeposits.find(
                  (d) =>
                    d.customerId.equals(customerId) &&
                    query.status.$in.includes(d.status),
                ) ?? null
              );
            }
            return null;
          }),
        }),
      })),
      create: jest.fn().mockImplementation(async (doc: Record<string, any>) => {
        const created = {
          _id: activeDepositId,
          ...doc,
          rejectionReason: null,
          reviewedAt: null,
          confirmedAt: null,
          receiptUploadedAt: null,
          createdAt: new Date(),
        };
        storedDeposits.push(created);
        return created;
      }),
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [CustomerDepositsController],
      providers: [
        {
          provide: getModelToken(CustomerDeposit.name),
          useValue: depositModelMock,
        },
        {
          provide: getModelToken(PaymentMethod.name),
          useValue: {
            findOne: jest.fn().mockReturnValue({
              lean: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue(null),
              }),
            }),
          },
        },
        {
          provide: JwtService,
          useValue: {
            verify: jest.fn().mockReturnValue({
              sub: customerId.toString(),
              type: 'customer',
            }),
          },
        },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue('test-secret') },
        },
        {
          provide: DepositOcrService,
          useValue: { analyzeReceiptUrl: jest.fn() },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates first request (201) and returns 409 carrying activeDeposit on second request', async () => {
    const first = await request(app.getHttpServer())
      .post('/deposits')
      .set('Cookie', [`${CUSTOMER_ACCESS_COOKIE}=valid-jwt`])
      .send({
        amount: 100,
        paymentMethod: 'فودافون كاش',
        senderNumber: '01012345678',
      })
      .expect(201);

    expect(first.body.deposit.status).toBe('pending');
    expect(first.body.deposit.depositNumber).toMatch(/^\d{6}$/);

    const second = await request(app.getHttpServer())
      .post('/deposits')
      .set('Cookie', [`${CUSTOMER_ACCESS_COOKIE}=valid-jwt`])
      .send({
        amount: 250,
        paymentMethod: 'إنستاباي',
        senderNumber: '01112345678',
      })
      .expect(409);

    expect(second.body.activeDeposit).toBeDefined();
    expect(second.body.activeDeposit.id).toBe(activeDepositId.toString());
    expect(second.body.activeDeposit.status).toBe('pending');
  });
});
