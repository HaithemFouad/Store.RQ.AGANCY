import { INestApplication, ValidationPipe } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import * as argon2 from 'argon2';
import cookieParser from 'cookie-parser';
import { Model, Types } from 'mongoose';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { SUPER_ADMIN_ROLE_CODE } from '../src/common/constants/rbac.constants';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import {
  ADMIN_ACCESS_COOKIE,
  ADMIN_CSRF_COOKIE,
} from '../src/common/guards/admin-jwt.guard';
import { AdminSession } from '../src/modules/admins/schemas/admin-session.schema';
import { Admin } from '../src/modules/admins/schemas/admin.schema';
import { Role } from '../src/modules/roles/schemas/role.schema';

function extractCookieValue(
  setCookieHeaders: string[] | string | undefined,
  name: string,
): string | null {
  if (!setCookieHeaders) return null;
  const arr = Array.isArray(setCookieHeaders)
    ? setCookieHeaders
    : [setCookieHeaders];
  for (const cookie of arr) {
    const [pair] = cookie.split(';');
    const idx = pair.indexOf('=');
    if (idx > 0 && pair.slice(0, idx).trim() === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}

describe('Admin Reports Overview (e2e)', () => {
  let app: INestApplication;
  let adminModel: Model<Admin>;
  let roleModel: Model<Role>;
  let sessionModel: Model<AdminSession>;

  let accessCookie = '';
  let csrfCookie = '';
  let noPermAccessCookie = '';
  let noPermCsrfCookie = '';
  let testAdminId: Types.ObjectId;
  let noPermAdminId: Types.ObjectId;
  let noPermRoleId: Types.ObjectId;

  beforeAll(async () => {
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
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());

    await app.init();

    adminModel = moduleFixture.get<Model<Admin>>(getModelToken(Admin.name));
    roleModel = moduleFixture.get<Model<Role>>(getModelToken(Role.name));
    sessionModel = moduleFixture.get<Model<AdminSession>>(
      getModelToken(AdminSession.name),
    );

    await Promise.all([
      adminModel.deleteMany({ email: 'reports-test@roknrawqan.test' }),
      adminModel.deleteMany({ email: 'reports-noperm@roknrawqan.test' }),
      roleModel.deleteMany({ code: 'REPORTS_NO_PERM_TEST' }),
    ]);

    let superRole = await roleModel
      .findOne({ code: SUPER_ADMIN_ROLE_CODE })
      .exec();
    if (!superRole) {
      superRole = await roleModel.create({
        code: SUPER_ADMIN_ROLE_CODE,
        nameAr: 'مدير عام',
        nameEn: 'Super Admin',
        isSystem: true,
        permissionIds: [],
      });
    }

    const noPermRole = await roleModel.create({
      code: 'REPORTS_NO_PERM_TEST',
      nameAr: 'مراقب بدون صلاحية التقارير',
      nameEn: 'No Reports Perm',
      isSystem: false,
      permissionIds: ['content:overview:view'],
    });
    noPermRoleId = noPermRole._id;

    const passwordHash = await argon2.hash('ReportsTest123!');
    const admin = await adminModel.create({
      name: 'Reports Test Admin',
      email: 'reports-test@roknrawqan.test',
      passwordHash,
      roleId: superRole._id,
      status: 'active',
    });
    testAdminId = admin._id;

    const noPermAdmin = await adminModel.create({
      name: 'No Perm Reports Admin',
      email: 'reports-noperm@roknrawqan.test',
      passwordHash,
      roleId: noPermRole._id,
      status: 'active',
    });
    noPermAdminId = noPermAdmin._id;

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({
        email: 'reports-test@roknrawqan.test',
        password: 'ReportsTest123!',
      })
      .expect(200);

    accessCookie = extractCookieValue(
      loginRes.headers['set-cookie'],
      ADMIN_ACCESS_COOKIE,
    )!;
    csrfCookie = extractCookieValue(
      loginRes.headers['set-cookie'],
      ADMIN_CSRF_COOKIE,
    )!;

    const noPermLoginRes = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({
        email: 'reports-noperm@roknrawqan.test',
        password: 'ReportsTest123!',
      })
      .expect(200);

    noPermAccessCookie = extractCookieValue(
      noPermLoginRes.headers['set-cookie'],
      ADMIN_ACCESS_COOKIE,
    )!;
    noPermCsrfCookie = extractCookieValue(
      noPermLoginRes.headers['set-cookie'],
      ADMIN_CSRF_COOKIE,
    )!;
  });

  afterAll(async () => {
    if (testAdminId) {
      await sessionModel.deleteMany({ adminId: testAdminId });
      await adminModel.deleteOne({ _id: testAdminId });
    }
    if (noPermAdminId) {
      await sessionModel.deleteMany({ adminId: noPermAdminId });
      await adminModel.deleteOne({ _id: noPermAdminId });
    }
    if (noPermRoleId) {
      await roleModel.deleteOne({ _id: noPermRoleId });
    }
    await app.close();
  });

  it('rejects unauthenticated and unauthorized requests with 401 / 403', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/admin/reports/overview')
      .expect(401);

    await request(app.getHttpServer())
      .get('/api/v1/admin/reports/overview')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${noPermAccessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${noPermCsrfCookie}`,
      ])
      .expect(403);
  });

  it('returns reports overview for valid ranges and rejects invalid range with 400', async () => {
    for (const range of ['today', '7days', '30days', 'year']) {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/admin/reports/overview?range=${range}`)
        .set('Cookie', [
          `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
          `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
        ])
        .expect(200);

      expect(res.body.range).toBe(range);
      expect(res.body.kpis).toBeDefined();
      expect(typeof res.body.kpis.totalSales).toBe('number');
      expect(typeof res.body.kpis.totalDeposits).toBe('number');
      expect(Array.isArray(res.body.series)).toBe(true);
      expect(res.body.series.length).toBeGreaterThan(0);
      expect(Array.isArray(res.body.providerPerf)).toBe(true);
      expect(Array.isArray(res.body.paymentGatewaysPerf)).toBe(true);
    }

    await request(app.getHttpServer())
      .get('/api/v1/admin/reports/overview?range=invalid')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .expect(400);
  });
});
