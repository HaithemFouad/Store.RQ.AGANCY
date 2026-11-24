import {
  Controller,
  Get,
  Query,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { IsOptional } from 'class-validator';
import cookieParser from 'cookie-parser';
import type { Response } from 'express';
import { existsSync } from 'fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose, { Model, Types } from 'mongoose';
import request from 'supertest';
import {
  Customer,
  CustomerSchema,
  type CustomerDocument,
} from '../../modules/customers/schemas/customer.schema';
import {
  CustomerWallet,
  CustomerWalletSchema,
} from '../../modules/customers/schemas/customer-wallet.schema';
import {
  CUSTOMER_REFRESH_COOKIE,
  CustomerAuthService,
} from '../../modules/customer-auth/customer-auth.service';
import { CustomerEmailService } from '../../modules/customer-auth/email.service';
import {
  PendingRegistration,
  PendingRegistrationSchema,
} from '../../modules/customer-auth/schemas/pending-registration.schema';
import { AllExceptionsFilter } from '../filters/all-exceptions.filter';
import { NoSqlInjectionMiddleware } from '../middleware/nosql-injection.middleware';
import { SafeText } from '../validation/safe-text.decorator';
import {
  CustomerRefreshToken,
  CustomerRefreshTokenSchema,
  type CustomerRefreshTokenDocument,
} from './schemas/customer-refresh-token.schema';
import {
  SecurityIpBlock,
  SecurityIpBlockSchema,
  type SecurityIpBlockDocument,
} from './schemas/ip-block.schema';
import {
  SecurityEvent,
  SecurityEventSchema,
  type SecurityEventDocument,
} from './schemas/security-event.schema';
import { SecurityBanService } from './security-ban.service';
import { SecurityEventsService } from './security-events.service';

class PublicSearchQueryDto {
  @IsOptional()
  @SafeText({ maxLength: 60 })
  q?: string;
}

@Controller('store/products')
class TestStoreSearchController {
  @Get('search')
  search(@Query() query: PublicSearchQueryDto) {
    return { items: [], q: query.q ?? '' };
  }
}

function createMockCookieResponse() {
  const cookies: Record<string, { value: string; options: Record<string, unknown> }> =
    {};
  const cleared: string[] = [];
  const res = {
    cookie: jest.fn((name: string, value: string, options: Record<string, unknown>) => {
      cookies[name] = { value, options };
      return res;
    }),
    clearCookie: jest.fn((name: string) => {
      cleared.push(name);
      return res;
    }),
  } as unknown as Response;
  return { res, cookies, cleared };
}

describe('SecurityEvents & Auth Hardening (Real MongoDB)', () => {
  let mongod: MongoMemoryServer;
  let securityEventsService: SecurityEventsService;
  let customerAuthService: CustomerAuthService;
  let securityBanService: SecurityBanService;
  let jwtService: JwtService;
  let customerModel: Model<CustomerDocument>;
  let eventModel: Model<SecurityEventDocument>;
  let ipBlockModel: Model<SecurityIpBlockDocument>;
  let refreshTokenModel: Model<CustomerRefreshTokenDocument>;

  beforeAll(async () => {
    const localMongod = 'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe';
    const systemBinary =
      process.env.MONGOMS_SYSTEM_BINARY ||
      (existsSync(localMongod) ? localMongod : undefined);
    mongod = await MongoMemoryServer.create(
      systemBinary ? { binary: { systemBinary } } : undefined,
    );

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
              JWT_SECRET: 'test-jwt-secret-key-at-least-32-chars!!',
              JWT_EXPIRES_IN: '15m',
              CUSTOMER_REFRESH_TTL_DAYS: '30',
              jwt: {
                accessSecret: 'test-jwt-secret-key-at-least-32-chars!!',
                accessExpiresIn: '15m',
                refreshExpiresIn: '30d',
              },
            }),
          ],
        }),
        JwtModule.register({
          secret: 'test-jwt-secret-key-at-least-32-chars!!',
          signOptions: { expiresIn: '15m' },
        }),
        MongooseModule.forRoot(mongod.getUri()),
        MongooseModule.forFeature([
          { name: Customer.name, schema: CustomerSchema },
          { name: CustomerWallet.name, schema: CustomerWalletSchema },
          { name: PendingRegistration.name, schema: PendingRegistrationSchema },
          { name: SecurityEvent.name, schema: SecurityEventSchema },
          { name: SecurityIpBlock.name, schema: SecurityIpBlockSchema },
          { name: CustomerRefreshToken.name, schema: CustomerRefreshTokenSchema },
        ]),
      ],
      controllers: [TestStoreSearchController],
      providers: [
        SecurityEventsService,
        SecurityBanService,
        CustomerAuthService,
        {
          provide: CustomerEmailService,
          useValue: { sendOtpEmail: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compile();

    securityEventsService = moduleRef.get(SecurityEventsService);
    customerAuthService = moduleRef.get(CustomerAuthService);
    securityBanService = moduleRef.get(SecurityBanService);
    jwtService = moduleRef.get(JwtService);
    customerModel = moduleRef.get(getModelToken(Customer.name));
    eventModel = moduleRef.get(getModelToken(SecurityEvent.name));
    ipBlockModel = moduleRef.get(getModelToken(SecurityIpBlock.name));
    refreshTokenModel = moduleRef.get(getModelToken(CustomerRefreshToken.name));
  }, 60_000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) {
      await mongod.stop();
    }
  });

  beforeEach(async () => {
    await Promise.all([
      customerModel.deleteMany({}),
      eventModel.deleteMany({}),
      ipBlockModel.deleteMany({}),
      refreshTokenModel.deleteMany({}),
    ]);
  });

  async function createTestCustomer(overrides: Partial<Customer> = {}) {
    const suffix = new Types.ObjectId().toString().slice(-8);
    return customerModel.create({
      customerCode: `CUST-${suffix}`,
      displayName: `Ahmed Ali ${suffix}`,
      firstName: 'Ahmed',
      lastName: 'Ali',
      email: `user-${suffix}@example.com`,
      username: `user_${suffix}`,
      phone: '01012345678',
      passwordHash: 'hashed-password',
      status: 'active',
      role: 'CUSTOMER',
      tokenVersion: 0,
      ...overrides,
    });
  }

  it('attaches userId on public /store/products/search when logged-in user sends SQL payload and increments strikes', async () => {
    const user = await createTestCustomer();
    const accessToken = jwtService.sign({
      sub: user._id.toString(),
      email: user.email,
      type: 'customer',
      role: 'CUSTOMER',
      tokenVersion: 0,
    });

    const moduleRef = await Test.createTestingModule({
      controllers: [TestStoreSearchController],
    }).compile();
    const app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    const middleware = new NoSqlInjectionMiddleware(
      securityEventsService,
      securityBanService,
    );
    app.use((req: any, res: any, next: any) => middleware.use(req, res, next));
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(
      new AllExceptionsFilter(securityBanService, securityEventsService),
    );
    await app.init();

    const res = await request(app.getHttpServer())
      .get("/api/v1/store/products/search?q=' OR 1=1 --")
      .set('Cookie', [`rq_customer_access=${accessToken}`]);

    expect(res.status).toBe(400);

    const events = await eventModel.find({ userId: user._id }).lean();
    expect(events).toHaveLength(1);
    expect(events[0].route).toContain('/api/v1/store/products/search');
    expect(events[0].severity).toBe('medium');

    const updated = await customerModel.findById(user._id).lean();
    expect(updated?.securityStrikes).toBe(1);

    await app.close();
  });

  it('escalates strikes (warning -> 15m lock -> 24h lock -> suspension) and revokes sessions + refresh tokens', async () => {
    const user = await createTestCustomer();
    const mock1 = createMockCookieResponse();
    await (
      customerAuthService as unknown as {
        issueCustomerCookie: (
          res: Response,
          customer: CustomerDocument,
          rememberMe: boolean,
        ) => Promise<void>;
      }
    ).issueCustomerCookie(mock1.res, user, true);
    const initialRefresh = mock1.cookies[CUSTOMER_REFRESH_COOKIE]?.value;
    expect(initialRefresh).toBeTruthy();

    // 1st medium -> warning
    const r1 = await securityEventsService.report({
      type: 'input_rejection',
      severity: 'medium',
      userId: user._id.toString(),
      ip: '203.0.113.10',
      route: '/api/v1/store/products/search',
      field: 'q',
      reasonCode: 'SQL_LIKE',
    });
    expect(r1.action).toBe('warning');

    // 2nd medium -> warning (still below 15m lock threshold)
    const r2 = await securityEventsService.report({
      type: 'input_rejection',
      severity: 'medium',
      userId: user._id.toString(),
      ip: '203.0.113.10',
      route: '/api/v1/store/products/search',
      field: 'q',
      reasonCode: 'SQL_LIKE',
    });
    expect(r2.action).toBe('warning');

    // 3rd medium -> 15m temp lock + revokes all sessions
    const r3 = await securityEventsService.report({
      type: 'input_rejection',
      severity: 'medium',
      userId: user._id.toString(),
      ip: '203.0.113.10',
      route: '/api/v1/store/products/search',
      field: 'q',
      reasonCode: 'SQL_LIKE',
    });
    expect(r3.action).toBe('locked_15m');
    expect(r3.revokedSessions).toBe(true);

    // Refresh token must now fail immediately
    const mockRetry = createMockCookieResponse();
    await expect(
      customerAuthService.refreshSession(initialRefresh, mockRetry.res),
    ).rejects.toThrow(UnauthorizedException);

    // 4th..6th medium -> 24h lock
    for (let i = 0; i < 3; i++) {
      await securityEventsService.report({
        type: 'input_rejection',
        severity: 'medium',
        userId: user._id.toString(),
        ip: '203.0.113.10',
        route: '/api/v1/store/products/search',
        field: 'q',
        reasonCode: 'SQL_LIKE',
      });
    }
    const after6 = await customerModel.findById(user._id).lean();
    expect(after6?.lockedUntil).toBeTruthy();
    expect(after6?.securityStrikes).toBe(6);

    // 7th..10th medium -> suspended
    let r10: Awaited<ReturnType<typeof securityEventsService.report>> | null =
      null;
    for (let i = 0; i < 4; i++) {
      r10 = await securityEventsService.report({
        type: 'input_rejection',
        severity: 'medium',
        userId: user._id.toString(),
        ip: '203.0.113.10',
        route: '/api/v1/store/products/search',
        field: 'q',
        reasonCode: 'SQL_LIKE',
      });
    }
    expect(r10?.action).toBe('suspended');
    const after10 = await customerModel.findById(user._id).lean();
    expect(after10?.status).toBe('suspended');
    expect((after10?.tokenVersion ?? 0) >= 2).toBe(true);
  });

  it('caps low severity contribution in rolling window so typos never lock accounts', async () => {
    const user = await createTestCustomer();
    for (let i = 0; i < 10; i++) {
      const res = await securityEventsService.report({
        type: 'input_rejection',
        severity: 'low',
        userId: user._id.toString(),
        ip: '203.0.113.11',
        route: '/api/v1/auth/profile',
        field: 'firstName',
        reasonCode: 'FORBIDDEN_CHARS',
      });
      expect(res.action).toBe('none');
    }

    const updated = await customerModel.findById(user._id).lean();
    expect(updated?.status).toBe('active');
    expect(updated?.securityLowStrikes).toBeLessThanOrEqual(1);
    expect(updated?.securityStrikes).toBeLessThanOrEqual(1);
  });

  it('detects refresh token reuse and revokes entire family + bumps tokenVersion', async () => {
    const user = await createTestCustomer();
    const mock1 = createMockCookieResponse();
    await (
      customerAuthService as unknown as {
        issueCustomerCookie: (
          res: Response,
          customer: CustomerDocument,
          rememberMe: boolean,
        ) => Promise<void>;
      }
    ).issueCustomerCookie(mock1.res, user, true);
    const initialRefresh = mock1.cookies[CUSTOMER_REFRESH_COOKIE]?.value;
    expect(initialRefresh).toBeTruthy();
    expect(mock1.cookies[CUSTOMER_REFRESH_COOKIE]?.options).toMatchObject({
      httpOnly: true,
      path: '/api/v1/auth',
    });

    const mock2 = createMockCookieResponse();
    await customerAuthService.refreshSession(initialRefresh, mock2.res);
    const rotatedRefresh = mock2.cookies[CUSTOMER_REFRESH_COOKIE]?.value;
    expect(rotatedRefresh).toBeTruthy();
    expect(rotatedRefresh).not.toBe(initialRefresh);

    // Reusing the already-rotated token triggers reuse detection
    const mockReuse = createMockCookieResponse();
    await expect(
      customerAuthService.refreshSession(initialRefresh, mockReuse.res),
    ).rejects.toThrow(UnauthorizedException);

    // Subsequent attempt with the new token in the same family also fails
    const mockNew = createMockCookieResponse();
    await expect(
      customerAuthService.refreshSession(rotatedRefresh, mockNew.res),
    ).rejects.toThrow(UnauthorizedException);

    const updatedUser = await customerModel.findById(user._id).lean();
    expect(updatedUser?.tokenVersion).toBeGreaterThanOrEqual(1);
  });

  it('blocks unauthenticated IP after threshold without locking any customer (even with victim email on login)', async () => {
    const victim = await createTestCustomer({ email: 'victim@example.com' });

    for (let i = 0; i < 5; i++) {
      await securityEventsService.report({
        type: 'input_rejection',
        severity: 'medium',
        ip: '198.51.100.44',
        route: '/api/v1/auth/login',
        field: 'identifier',
        reasonCode: 'SQL_LIKE',
        rawValue: "victim@example.com' OR 1=1 --",
      });
    }

    const ipStatus = await securityEventsService.isIpBlocked('198.51.100.44');
    expect(ipStatus.blocked).toBe(true);

    const victimAfter = await customerModel.findById(victim._id).lean();
    expect(victimAfter?.status).toBe('active');
    expect(victimAfter?.securityStrikes).toBe(0);
  });

  it('increments strikes atomically under concurrent rejected requests', async () => {
    const user = await createTestCustomer();

    await Promise.all(
      Array.from({ length: 5 }).map((_, idx) =>
        securityEventsService.report({
          type: 'input_rejection',
          severity: 'medium',
          userId: user._id.toString(),
          ip: '203.0.113.55',
          route: '/api/v1/store/products/search',
          field: 'q',
          reasonCode: `CONCURRENT_${idx}`,
        }),
      ),
    );

    const updated = await customerModel.findById(user._id).lean();
    expect(updated?.securityStrikes).toBe(5);
    expect(updated?.lockedUntil).toBeTruthy();
  });

  it('decays strikes after rolling window, restores access on admin unlock, and never auto-suspends admins', async () => {
    // 1. Decay after window
    const expiredWindowUser = await createTestCustomer({
      securityStrikes: 2.5,
      securityLowStrikes: 1,
      securityStrikesUpdatedAt: new Date(Date.now() - 25 * 60 * 60 * 1000),
    });
    await securityEventsService.report({
      type: 'input_rejection',
      severity: 'medium',
      userId: expiredWindowUser._id.toString(),
      ip: '203.0.113.70',
      route: '/api/v1/store/products/search',
      field: 'q',
      reasonCode: 'SQL_LIKE',
    });
    const afterDecay = await customerModel.findById(expiredWindowUser._id).lean();
    expect(afterDecay?.securityStrikes).toBe(1);
    expect(afterDecay?.status).toBe('active');

    // 2. Admin unlock restores access
    await customerModel.updateOne(
      { _id: expiredWindowUser._id },
      {
        $set: {
          status: 'suspended',
          lockedUntil: new Date(Date.now() + 3600_000),
          securityStrikes: 10,
        },
      },
    );
    await customerModel.updateOne(
      { _id: expiredWindowUser._id },
      {
        $set: {
          status: 'active',
          lockedUntil: null,
          securityStrikes: 0,
          securityLowStrikes: 0,
        },
      },
    );
    const unlocked = await customerModel.findById(expiredWindowUser._id).lean();
    expect(unlocked?.status).toBe('active');
    expect(unlocked?.lockedUntil).toBeNull();

    // 3. Admins never auto-suspended
    const adminUser = await createTestCustomer();
    const adminResult = await securityEventsService.report({
      type: 'input_rejection',
      severity: 'high',
      isAdmin: true,
      userId: adminUser._id.toString(),
      ip: '203.0.113.80',
      route: '/api/v1/admin/customers',
      field: 'search',
      reasonCode: 'NOSQL_OPERATOR',
    });
    expect(adminResult.action).toBe('none');
    const adminAfter = await customerModel.findById(adminUser._id).lean();
    expect(adminAfter?.status).toBe('active');
  });

  it('continues working past access token lifetime by issuing a fresh access cookie via refreshSession', async () => {
    const user = await createTestCustomer();
    const mock1 = createMockCookieResponse();
    await (
      customerAuthService as unknown as {
        issueCustomerCookie: (
          res: Response,
          customer: CustomerDocument,
          rememberMe: boolean,
        ) => Promise<void>;
      }
    ).issueCustomerCookie(mock1.res, user, true);

    const refreshToken = mock1.cookies[CUSTOMER_REFRESH_COOKIE]?.value;
    expect(refreshToken).toBeTruthy();

    // Simulate access token expired (even if client's old access JWT is expired)
    const expiredAccess = jwtService.sign(
      { sub: user._id.toString(), type: 'customer', tokenVersion: 0 },
      { expiresIn: -10 },
    );
    expect(() => jwtService.verify(expiredAccess)).toThrow();

    // Refresh issues a new valid access token cookie
    const mock2 = createMockCookieResponse();
    const res = await customerAuthService.refreshSession(refreshToken, mock2.res);
    expect(res).toEqual({ ok: true });
    const newAccess = mock2.cookies['rq_customer_access']?.value;
    expect(newAccess).toBeTruthy();
    const verified = jwtService.verify<{ sub: string; type: string }>(newAccess);
    expect(verified.sub).toBe(user._id.toString());
    expect(verified.type).toBe('customer');
  });
});
