import { existsSync } from 'fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose, { Model, Types } from 'mongoose';
import { DepositExpiryScheduler } from './deposit-expiry.scheduler';
import {
  CustomerDeposit,
  CustomerDepositSchema,
  type CustomerDepositDocument,
} from './schemas/customer-deposit.schema';

describe('DepositExpiryScheduler (Real MongoDB via mongodb-memory-server)', () => {
  let mongod: MongoMemoryServer;
  let depositModel: Model<CustomerDepositDocument>;
  let scheduler: DepositExpiryScheduler;

  beforeAll(async () => {
    const localMongod = 'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe';
    const systemBinary =
      process.env.MONGOMS_SYSTEM_BINARY ||
      (existsSync(localMongod) ? localMongod : undefined);
    mongod = await MongoMemoryServer.create(
      systemBinary ? { binary: { systemBinary } } : undefined,
    );
    await mongoose.connect(mongod.getUri());
    depositModel = mongoose.model(
      CustomerDeposit.name,
      CustomerDepositSchema,
    ) as unknown as Model<CustomerDepositDocument>;
    scheduler = new DepositExpiryScheduler(depositModel);
  }, 60_000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) {
      await mongod.stop();
    }
  });

  it('expires only expired-with-expiresAt and legacy-without-expiresAt > 20m, leaving fresh pending untouched', async () => {
    const now = new Date('2026-11-23T12:00:00.000Z');
    const twentyOneMinutesAgo = new Date(now.getTime() - 21 * 60 * 1000);

    // 1. Expired doc with explicit expiresAt < now
    const expiredWithExpiry = await depositModel.create({
      customerId: new Types.ObjectId(),
      depositNumber: '111111',
      amount: 100,
      paymentMethod: 'فودافون كاش',
      status: 'pending',
      expiresAt: new Date(now.getTime() - 60_000),
    });

    // 2. Legacy doc without expiresAt, createdAt > 20 min ago (insert raw to control createdAt)
    const legacyId = new Types.ObjectId();
    await depositModel.collection.insertOne({
      _id: legacyId,
      customerId: new Types.ObjectId(),
      depositNumber: '222222',
      amount: 150,
      paymentMethod: 'إنستاباي',
      status: 'pending',
      createdAt: twentyOneMinutesAgo,
      updatedAt: twentyOneMinutesAgo,
    });

    // 3. Fresh pending doc with expiresAt > now
    const freshPending = await depositModel.create({
      customerId: new Types.ObjectId(),
      depositNumber: '333333',
      amount: 200,
      paymentMethod: 'فودافون كاش',
      status: 'pending',
      expiresAt: new Date(now.getTime() + 15 * 60 * 1000),
    });

    const modifiedCount = await scheduler.expirePendingDeposits(now);
    expect(modifiedCount).toBe(2);

    const doc1 = await depositModel.findById(expiredWithExpiry._id).exec();
    const doc2 = await depositModel.findById(legacyId).exec();
    const doc3 = await depositModel.findById(freshPending._id).exec();

    expect(doc1?.status).toBe('expired');
    expect(doc2?.status).toBe('expired');
    expect(doc3?.status).toBe('pending');
  });
});
