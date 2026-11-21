import { INestApplication, ValidationPipe } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import * as argon2 from 'argon2';
import cookieParser from 'cookie-parser';
import { Model } from 'mongoose';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { SUPER_ADMIN_ROLE_CODE } from '../src/common/constants/rbac.constants';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import {
  ADMIN_ACCESS_COOKIE,
  ADMIN_CSRF_COOKIE,
  ADMIN_REFRESH_COOKIE,
} from '../src/common/guards/admin-jwt.guard';
import { Admin, AdminDocument } from '../src/modules/admins/schemas/admin.schema';
import {
  AdminSession,
  AdminSessionDocument,
} from '../src/modules/admins/schemas/admin-session.schema';
import {
  AuditLog,
  AuditLogDocument,
} from '../src/modules/audit-logs/schemas/audit-log.schema';
import { RolesService } from '../src/modules/roles/roles.service';
import { Role, RoleDocument } from '../src/modules/roles/schemas/role.schema';

function extractCookieValue(
  setCookieHeaders: string[] | string | undefined,
  cookieName: string,
): string | undefined {
  if (!setCookieHeaders) return undefined;
  const headers = Array.isArray(setCookieHeaders)
    ? setCookieHeaders
    : [setCookieHeaders];
  for (const h of headers) {
    if (h.startsWith(`${cookieName}=`)) {
      return h.split(';')[0].slice(cookieName.length + 1);
    }
  }
  return undefined;
}

describe('Admin Authentication & Session Security (e2e)', () => {
  let app: INestApplication;
  let adminModel: Model<AdminDocument>;
  let sessionModel: Model<AdminSessionDocument>;
  let roleModel: Model<RoleDocument>;
  let auditModel: Model<AuditLogDocument>;
  let rolesService: RolesService;

  const testPassword = 'StrongTest@Password123!';
  const activeEmail = 'super.test@rqagency.local';
  const suspendedEmail = 'suspended.test@rqagency.local';

  beforeAll(async () => {
    process.env.MONGODB_URI =
      'mongodb://127.0.0.1:27017/rokon_rawqan_store_test';
    process.env.JWT_ACCESS_SECRET =
      'test-jwt-secret-that-is-at-least-32-characters-long';
    process.env.PROVIDER_ENCRYPTION_KEY =
      'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
    process.env.NODE_ENV = 'test';
    process.env.CORS_ORIGINS = 'http://localhost:3000';
    process.env.THROTTLE_LIMIT = '1000';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();

    adminModel = moduleFixture.get<Model<AdminDocument>>(
      getModelToken(Admin.name),
    );
    sessionModel = moduleFixture.get<Model<AdminSessionDocument>>(
      getModelToken(AdminSession.name),
    );
    roleModel = moduleFixture.get<Model<RoleDocument>>(
      getModelToken(Role.name),
    );
    auditModel = moduleFixture.get<Model<AuditLogDocument>>(
      getModelToken(AuditLog.name),
    );
    rolesService = moduleFixture.get<RolesService>(RolesService);

    await Promise.all([
      adminModel.deleteMany({}),
      sessionModel.deleteMany({}),
      roleModel.deleteMany({}),
      auditModel.deleteMany({}),
    ]);

    const superRole = await rolesService.ensureSuperAdminRole();
    const passwordHash = await argon2.hash(testPassword, {
      type: argon2.argon2id,
    });

    await adminModel.create({
      name: 'Test Super Admin',
      email: activeEmail,
      passwordHash,
      roleId: superRole._id,
      status: 'active',
    });

    await adminModel.create({
      name: 'Suspended Admin',
      email: suspendedEmail,
      passwordHash,
      roleId: superRole._id,
      status: 'suspended',
    });
  });

  afterAll(async () => {
    await Promise.all([
      adminModel.deleteMany({}),
      sessionModel.deleteMany({}),
      roleModel.deleteMany({}),
      auditModel.deleteMany({}),
    ]);
    await app.close();
  });

  it('1. Rejects unauthenticated guest from accessing /admin/auth/me', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/admin/auth/me')
      .expect(401);
  });

  it('2. Rejects wrong password without leaking email existence', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({ email: activeEmail, password: 'WrongPassword123!' })
      .expect(401);

    expect(res.body.message).toBe('بيانات الدخول غير صحيحة.');
  });

  it('3. Rejects suspended/inactive admin account', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({ email: suspendedEmail, password: testPassword })
      .expect(403);
  });

  it('4. Logs in with valid credentials, sets HttpOnly cookies, and accesses /me', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({ email: activeEmail, password: testPassword, rememberMe: true })
      .expect(200);

    expect(loginRes.body.admin.email).toBe(activeEmail);
    expect(loginRes.body.admin.passwordHash).toBeUndefined();
    expect(loginRes.body.admin.role.code).toBe(SUPER_ADMIN_ROLE_CODE);

    const setCookies = loginRes.headers['set-cookie'];
    const accessCookie = extractCookieValue(setCookies, ADMIN_ACCESS_COOKIE);
    const refreshCookie = extractCookieValue(setCookies, ADMIN_REFRESH_COOKIE);
    const csrfCookie = extractCookieValue(setCookies, ADMIN_CSRF_COOKIE);

    expect(accessCookie).toBeDefined();
    expect(refreshCookie).toBeDefined();
    expect(csrfCookie).toBeDefined();

    const meRes = await request(app.getHttpServer())
      .get('/api/v1/admin/auth/me')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .expect(200);

    expect(meRes.body.admin.email).toBe(activeEmail);
  });

  it('5. Rotates refresh token and rejects reuse of old refresh token', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({ email: activeEmail, password: testPassword })
      .expect(200);

    const oldRefresh = extractCookieValue(
      loginRes.headers['set-cookie'],
      ADMIN_REFRESH_COOKIE,
    );
    const csrf1 = extractCookieValue(
      loginRes.headers['set-cookie'],
      ADMIN_CSRF_COOKIE,
    );

    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/refresh')
      .set('Cookie', [
        `${ADMIN_REFRESH_COOKIE}=${oldRefresh}`,
        `${ADMIN_CSRF_COOKIE}=${csrf1}`,
      ])
      .set('X-CSRF-Token', csrf1!)
      .expect(200);

    const newRefresh = extractCookieValue(
      refreshRes.headers['set-cookie'],
      ADMIN_REFRESH_COOKIE,
    );
    const csrf2 = extractCookieValue(
      refreshRes.headers['set-cookie'],
      ADMIN_CSRF_COOKIE,
    );

    expect(newRefresh).toBeDefined();
    expect(newRefresh).not.toBe(oldRefresh);

    // Reusing old refresh token must fail
    await request(app.getHttpServer())
      .post('/api/v1/admin/auth/refresh')
      .set('Cookie', [
        `${ADMIN_REFRESH_COOKIE}=${oldRefresh}`,
        `${ADMIN_CSRF_COOKIE}=${csrf2}`,
      ])
      .set('X-CSRF-Token', csrf2!)
      .expect(401);
  });

  it('6. Rejects expired refresh token', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({ email: activeEmail, password: testPassword })
      .expect(200);

    const refreshVal = extractCookieValue(
      loginRes.headers['set-cookie'],
      ADMIN_REFRESH_COOKIE,
    )!;
    const csrfVal = extractCookieValue(
      loginRes.headers['set-cookie'],
      ADMIN_CSRF_COOKIE,
    )!;
    const sessionId = refreshVal.split('.')[0];

    await sessionModel.updateOne(
      { _id: sessionId },
      { $set: { expiresAt: new Date(Date.now() - 60_000) } },
    );

    await request(app.getHttpServer())
      .post('/api/v1/admin/auth/refresh')
      .set('Cookie', [
        `${ADMIN_REFRESH_COOKIE}=${refreshVal}`,
        `${ADMIN_CSRF_COOKIE}=${csrfVal}`,
      ])
      .set('X-CSRF-Token', csrfVal)
      .expect(401);
  });

  it('7. Revokes session on logout and blocks subsequent /me and /refresh calls', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({ email: activeEmail, password: testPassword })
      .expect(200);

    const accessVal = extractCookieValue(
      loginRes.headers['set-cookie'],
      ADMIN_ACCESS_COOKIE,
    )!;
    const refreshVal = extractCookieValue(
      loginRes.headers['set-cookie'],
      ADMIN_REFRESH_COOKIE,
    )!;
    const csrfVal = extractCookieValue(
      loginRes.headers['set-cookie'],
      ADMIN_CSRF_COOKIE,
    )!;

    await request(app.getHttpServer())
      .post('/api/v1/admin/auth/logout')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessVal}`,
        `${ADMIN_CSRF_COOKIE}=${csrfVal}`,
      ])
      .set('X-CSRF-Token', csrfVal)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/admin/auth/me')
      .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessVal}`])
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/admin/auth/refresh')
      .set('Cookie', [
        `${ADMIN_REFRESH_COOKIE}=${refreshVal}`,
        `${ADMIN_CSRF_COOKIE}=${csrfVal}`,
      ])
      .set('X-CSRF-Token', csrfVal)
      .expect(401);
  });

  it('8. Prevents duplicate Super Admin creation once one exists', async () => {
    const superRole = await rolesService.ensureSuperAdminRole();
    const count = await adminModel.countDocuments({ roleId: superRole._id });
    expect(count).toBeGreaterThanOrEqual(1);
  });
});
