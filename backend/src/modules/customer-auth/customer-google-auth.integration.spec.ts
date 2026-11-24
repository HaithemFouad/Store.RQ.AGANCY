import {
  Controller,
  Get,
  INestApplication,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import * as argon2 from 'argon2';
import cookieParser from 'cookie-parser';
import { existsSync } from 'fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose, { ClientSession, Model, Types } from 'mongoose';
import request from 'supertest';
import {
  ADMIN_ACCESS_COOKIE,
  AdminJwtGuard,
} from '../../common/guards/admin-jwt.guard';
import { AllExceptionsFilter } from '../../common/filters/all-exceptions.filter';
import {
  CustomerRefreshToken,
  CustomerRefreshTokenSchema,
} from '../../common/security/schemas/customer-refresh-token.schema';
import { AdminsService } from '../admins/admins.service';
import { RolesService } from '../roles/roles.service';
import { CustomersFinanceService } from '../customers/customers-finance.service';
import {
  Customer,
  CustomerSchema,
  type CustomerDocument,
} from '../customers/schemas/customer.schema';
import {
  CustomerWallet,
  CustomerWalletSchema,
  type CustomerWalletDocument,
} from '../customers/schemas/customer-wallet.schema';
import { CustomerAuthController } from './customer-auth.controller';
import {
  CUSTOMER_ACCESS_COOKIE,
  CUSTOMER_REFRESH_COOKIE,
  CustomerAuthService,
} from './customer-auth.service';
import { CustomerEmailService } from './email.service';
import {
  PendingRegistration,
  PendingRegistrationSchema,
} from './schemas/pending-registration.schema';

@Controller('admin/test-protected')
@UseGuards(AdminJwtGuard)
class TestAdminProtectedController {
  @Get()
  ping() {
    return { ok: true };
  }
}

function parseSetCookies(setCookieHeader: string[] | string | undefined): Record<string, string> {
  const list = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];
  const jar: Record<string, string> = {};
  for (const raw of list) {
    const [pair] = raw.split(';');
    const eqIdx = pair.indexOf('=');
    if (eqIdx <= 0) continue;
    const name = pair.slice(0, eqIdx).trim();
    const val = pair.slice(eqIdx + 1).trim();
    jar[name] = val;
  }
  return jar;
}

describe('Customer Google Auth (Integration)', () => {
  let mongod: MongoMemoryServer;
  let app: INestApplication;
  let customerModel: Model<CustomerDocument>;
  let walletModel: Model<CustomerWalletDocument>;
  let authService: CustomerAuthService;
  let verifyIdTokenMock: jest.Mock;

  const googleClientId = 'test-google-client-id.apps.googleusercontent.com';

  beforeAll(async () => {
    const localMongod = 'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe';
    mongod = await MongoMemoryServer.create(
      existsSync(localMongod) ? { binary: { systemBinary: localMongod } } : undefined,
    );
    const uri = mongod.getUri();

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
              nodeEnv: 'test',
              corsOrigins: ['http://localhost:3000'],
              google: {
                clientId: googleClientId,
              },
              cookies: {
                secure: false,
                sameSite: 'lax',
                domain: undefined,
              },
              jwt: {
                accessSecret: 'test-access-secret-at-least-32-chars!!',
                refreshSecret: 'test-refresh-secret-at-least-32-chars!',
                accessTtl: '15m',
                refreshTtl: '30d',
              },
            }),
          ],
        }),
        MongooseModule.forRoot(uri),
        MongooseModule.forFeature([
          { name: Customer.name, schema: CustomerSchema },
          { name: CustomerWallet.name, schema: CustomerWalletSchema },
          { name: PendingRegistration.name, schema: PendingRegistrationSchema },
          { name: CustomerRefreshToken.name, schema: CustomerRefreshTokenSchema },
        ]),
        JwtModule.register({}),
      ],
      controllers: [CustomerAuthController, TestAdminProtectedController],
      providers: [
        CustomerAuthService,
        AdminJwtGuard,
        {
          provide: CustomerEmailService,
          useValue: {
            sendRegistrationOtp: jest.fn(),
            sendResetPasswordOtp: jest.fn(),
          },
        },
        {
          provide: AdminsService,
          useValue: {
            findActiveSessionById: jest.fn().mockResolvedValue(null),
            findById: jest.fn().mockResolvedValue(null),
          },
        },
        {
          provide: RolesService,
          useValue: {
            getPermissionsForRole: jest.fn().mockResolvedValue([]),
          },
        },
        {
          provide: CustomersFinanceService,
          useFactory: (wModel: Model<CustomerWalletDocument>) => ({
            ensureWalletForCustomer: async (
              customerId: Types.ObjectId | string,
              session?: ClientSession | null,
            ) => {
              const id = new Types.ObjectId(customerId);
              const existing = await wModel
                .findOne({ customerId: id })
                .session(session ?? null);
              if (existing) return existing;
              const [created] = await wModel.create(
                [{ customerId: id, balance: 0, currency: 'USD' }],
                session ? { session } : undefined,
              );
              return created;
            },
          }),
          inject: [getModelToken(CustomerWallet.name)],
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();

    customerModel = moduleRef.get<Model<CustomerDocument>>(getModelToken(Customer.name));
    walletModel = moduleRef.get<Model<CustomerWalletDocument>>(
      getModelToken(CustomerWallet.name),
    );
    authService = moduleRef.get(CustomerAuthService);

    verifyIdTokenMock = jest.fn();
    (authService as unknown as {
      googleOAuthClient: { verifyIdToken: jest.Mock };
    }).googleOAuthClient = {
      verifyIdToken: verifyIdTokenMock,
    };

    await Promise.all([customerModel.syncIndexes(), walletModel.syncIndexes()]);
  }, 60_000);

  afterAll(async () => {
    await app?.close();
    await mongoose.disconnect();
    await mongod?.stop();
  }, 30_000);

  beforeEach(async () => {
    verifyIdTokenMock.mockReset();
    await Promise.all([customerModel.deleteMany({}), walletModel.deleteMany({})]);
  });

  it('creates a new customer + zero-balance wallet and sets HttpOnly cookies on first Google login', async () => {
    const validExp = Math.floor(Date.now() / 1000) + 3600;
    verifyIdTokenMock.mockResolvedValue({
      getPayload: () => ({
        sub: 'google-sub-1001',
        email: 'NewUser@Example.com',
        email_verified: true,
        name: 'Sara Ahmed',
        given_name: 'Sara',
        family_name: 'Ahmed',
        iss: 'https://accounts.google.com',
        aud: googleClientId,
        exp: validExp,
      }),
    });

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/google')
      .send({ credential: 'valid-google-id-token-1001' })
      .expect(200);

    expect(verifyIdTokenMock).toHaveBeenCalledWith({
      idToken: 'valid-google-id-token-1001',
      audience: googleClientId,
    });

    expect(res.body.customer).toMatchObject({
      email: 'newuser@example.com',
      displayName: 'Sara Ahmed',
      role: 'CUSTOMER',
      emailVerified: true,
      walletBalance: 0,
    });
    expect(typeof res.body.customer.tier).toBe('string');
    expect(res.body.customer.customerCode).toMatch(/^#\d{4}$/);

    const cookies = parseSetCookies(res.headers['set-cookie']);
    expect(cookies[CUSTOMER_ACCESS_COOKIE]).toBeTruthy();
    expect(cookies[CUSTOMER_REFRESH_COOKIE]).toBeTruthy();

    const dbCustomer = await customerModel
      .findOne({ email: 'newuser@example.com' })
      .lean();
    expect(dbCustomer).toBeTruthy();
    expect(dbCustomer?.googleId).toBe('google-sub-1001');
    expect(dbCustomer?.authProvider).toBe('google');
    expect(dbCustomer?.role).toBe('CUSTOMER');

    const wallets = await walletModel.find({ customerId: dbCustomer?._id }).lean();
    expect(wallets).toHaveLength(1);
    expect(wallets[0].balance).toBe(0);
  });

  it('links Google ID to an existing verified-email customer without duplicating customer/wallet or altering role/tier/balance', async () => {
    const existing = await customerModel.create({
      customerCode: '#8801',
      displayName: 'Existing VIP',
      firstName: 'Existing',
      lastName: 'VIP',
      email: 'vip@example.com',
      username: 'vipuser',
      passwordHash: await argon2.hash('StrongPass123!'),
      role: 'CUSTOMER',
      tier: 'GOLD',
      emailVerified: true,
      authProvider: 'local',
    });
    await walletModel.create({
      customerId: existing._id,
      balance: 42.5,
      currency: 'USD',
    });

    verifyIdTokenMock.mockResolvedValue({
      getPayload: () => ({
        sub: 'google-sub-vip',
        email: 'vip@example.com',
        email_verified: true,
        name: 'Google Name Should Not Overwrite',
        iss: 'https://accounts.google.com',
        aud: googleClientId,
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/google')
      .send({ credential: 'valid-google-vip-token-12345' })
      .expect(200);

    expect(res.body.customer).toMatchObject({
      id: existing._id.toString(),
      customerCode: '#8801',
      displayName: 'Existing VIP',
      tier: 'GOLD',
      role: 'CUSTOMER',
      walletBalance: 42.5,
    });

    const customersCount = await customerModel.countDocuments({
      email: 'vip@example.com',
    });
    const walletsCount = await walletModel.countDocuments({
      customerId: existing._id,
    });
    expect(customersCount).toBe(1);
    expect(walletsCount).toBe(1);

    const updated = await customerModel.findById(existing._id).lean();
    expect(updated?.googleId).toBe('google-sub-vip');
    expect(updated?.authProvider).toBe('both');
  });

  it('rejects an invalid Google ID token with 401', async () => {
    verifyIdTokenMock.mockRejectedValue(new Error('Invalid token signature'));

    await request(app.getHttpServer())
      .post('/api/v1/auth/google')
      .send({ credential: 'tampered-google-id-token-12345' })
      .expect(401);

    expect(await customerModel.countDocuments({})).toBe(0);
    expect(await walletModel.countDocuments({})).toBe(0);
  });

  it('rejects an unverified Google email with 401', async () => {
    verifyIdTokenMock.mockResolvedValue({
      getPayload: () => ({
        sub: 'google-sub-unverified',
        email: 'unverified@example.com',
        email_verified: false,
        iss: 'https://accounts.google.com',
        aud: googleClientId,
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });

    await request(app.getHttpServer())
      .post('/api/v1/auth/google')
      .send({ credential: 'unverified-email-token-12345' })
      .expect(401);

    expect(await customerModel.countDocuments({})).toBe(0);
  });

  it('rejects conflicting Google ID (already linked to another customer or email linked to a different Google ID) with 409', async () => {
    await customerModel.create({
      customerCode: 'CUST-111001',
      displayName: 'First User',
      email: 'first@example.com',
      role: 'CUSTOMER',
      emailVerified: true,
      googleId: 'google-sub-shared',
      authProvider: 'google',
    });

    await customerModel.create({
      customerCode: 'CUST-111002',
      displayName: 'Second User',
      email: 'second@example.com',
      role: 'CUSTOMER',
      emailVerified: true,
      googleId: 'google-sub-second',
      authProvider: 'google',
    });

    // Case A: googleId already belongs to first@example.com, token claims second@example.com
    verifyIdTokenMock.mockResolvedValueOnce({
      getPayload: () => ({
        sub: 'google-sub-shared',
        email: 'second@example.com',
        email_verified: true,
        iss: 'https://accounts.google.com',
        aud: googleClientId,
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });

    await request(app.getHttpServer())
      .post('/api/v1/auth/google')
      .send({ credential: 'conflict-token-a-1234567890' })
      .expect(409);

    // Case B: email second@example.com already linked to google-sub-second, token brings new googleId
    verifyIdTokenMock.mockResolvedValueOnce({
      getPayload: () => ({
        sub: 'google-sub-different',
        email: 'second@example.com',
        email_verified: true,
        iss: 'https://accounts.google.com',
        aud: googleClientId,
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });

    await request(app.getHttpServer())
      .post('/api/v1/auth/google')
      .send({ credential: 'conflict-token-b-1234567890' })
      .expect(409);
  });

  it('handles concurrent first-time Google logins without creating duplicate customers or wallets', async () => {
    verifyIdTokenMock.mockResolvedValue({
      getPayload: () => ({
        sub: 'google-sub-race',
        email: 'race@example.com',
        email_verified: true,
        name: 'Race User',
        iss: 'https://accounts.google.com',
        aud: googleClientId,
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });

    const responses = await Promise.all([
      request(app.getHttpServer())
        .post('/api/v1/auth/google')
        .send({ credential: 'race-token-123456789012345' }),
      request(app.getHttpServer())
        .post('/api/v1/auth/google')
        .send({ credential: 'race-token-123456789012345' }),
    ]);

    expect(responses.every((r) => r.status === 200)).toBe(true);
    expect(await customerModel.countDocuments({ email: 'race@example.com' })).toBe(1);
    expect(await walletModel.countDocuments({})).toBe(1);
  });

  it('persists session across /auth/refresh and /auth/me, rejects customer token on AdminJwtGuard, and keeps local login working', async () => {
    verifyIdTokenMock.mockResolvedValue({
      getPayload: () => ({
        sub: 'google-sub-session',
        email: 'session@example.com',
        email_verified: true,
        name: 'Session User',
        iss: 'https://accounts.google.com',
        aud: googleClientId,
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/google')
      .send({ credential: 'session-token-1234567890123' })
      .expect(200);

    const loginCookies = parseSetCookies(loginRes.headers['set-cookie']);
    const accessCookie = loginCookies[CUSTOMER_ACCESS_COOKIE];
    const refreshCookie = loginCookies[CUSTOMER_REFRESH_COOKIE];

    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', [`${CUSTOMER_ACCESS_COOKIE}=${accessCookie}`])
      .expect(200);
    expect(meRes.body.customer.email).toBe('session@example.com');

    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', [`${CUSTOMER_REFRESH_COOKIE}=${refreshCookie}`])
      .expect(200);
    const refreshedCookies = parseSetCookies(refreshRes.headers['set-cookie']);
    expect(refreshedCookies[CUSTOMER_ACCESS_COOKIE]).toBeTruthy();

    // Admin endpoint must reject customer JWT (even if placed in rq_admin_access)
    await request(app.getHttpServer())
      .get('/api/v1/admin/test-protected')
      .set('Cookie', [
        `${CUSTOMER_ACCESS_COOKIE}=${refreshedCookies[CUSTOMER_ACCESS_COOKIE]}`,
        `${ADMIN_ACCESS_COOKIE}=${refreshedCookies[CUSTOMER_ACCESS_COOKIE]}`,
      ])
      .expect(401);

    // Logout clears cookies
    const logoutRes = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', [`${CUSTOMER_REFRESH_COOKIE}=${refreshCookie}`])
      .expect(200);
    const clearedCookies = parseSetCookies(logoutRes.headers['set-cookie']);
    expect(clearedCookies[CUSTOMER_ACCESS_COOKIE]).toBe('');

    // Traditional local login still works
    const localCustomer = await customerModel.create({
      customerCode: 'CUST-999001',
      displayName: 'Local User',
      email: 'local@example.com',
      passwordHash: await argon2.hash('LocalPass123!'),
      role: 'CUSTOMER',
      emailVerified: true,
      authProvider: 'local',
    });
    await walletModel.create({
      customerId: localCustomer._id,
      balance: 10,
      currency: 'USD',
    });

    const localLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'local@example.com', password: 'LocalPass123!' })
      .expect(200);
    expect(localLoginRes.body.customer.email).toBe('local@example.com');
  });

  it('completes missing country, phone, and currency for Google-authenticated customer via /auth/complete-profile without OTP', async () => {
    verifyIdTokenMock.mockResolvedValue({
      getPayload: () => ({
        sub: 'google-sub-complete',
        email: 'complete@example.com',
        email_verified: true,
        name: 'Complete User',
        iss: 'https://accounts.google.com',
        aud: googleClientId,
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });

    const googleRes = await request(app.getHttpServer())
      .post('/api/v1/auth/google')
      .send({ credential: 'complete-profile-token-123456' })
      .expect(200);

    const cookies = parseSetCookies(googleRes.headers['set-cookie']);
    const accessCookie = cookies[CUSTOMER_ACCESS_COOKIE];

    const completeRes = await request(app.getHttpServer())
      .post('/api/v1/auth/complete-profile')
      .set('Cookie', [`${CUSTOMER_ACCESS_COOKIE}=${accessCookie}`])
      .send({
        countryName: 'مصر',
        phone: '+201012345678',
        currency: 'EGP',
      })
      .expect(200);

    expect(completeRes.body.customer).toMatchObject({
      email: 'complete@example.com',
      countryName: 'مصر',
      phone: '+201012345678',
      currency: 'EGP',
      emailVerified: true,
    });

    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', [`${CUSTOMER_ACCESS_COOKIE}=${accessCookie}`])
      .expect(200);

    expect(meRes.body.customer.phone).toBe('+201012345678');
    expect(meRes.body.customer.countryName).toBe('مصر');

    // Unauthenticated request must be rejected with 401
    await request(app.getHttpServer())
      .post('/api/v1/auth/complete-profile')
      .send({
        countryName: 'مصر',
        phone: '+201012345678',
        currency: 'EGP',
      })
      .expect(401);
  });
});
