import { INestApplication, ValidationPipe } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import * as argon2 from 'argon2';
import cookieParser from 'cookie-parser';
import { Model } from 'mongoose';
import sharp from 'sharp';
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
import { AuditLog } from '../src/modules/audit-logs/schemas/audit-log.schema';
import { PaymentMethod } from '../src/modules/payment-methods/schemas/payment-method.schema';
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

describe('Payment Methods & Image Security (Phase 1 e2e)', () => {
  let app: INestApplication;
  let pmModel: Model<PaymentMethod>;
  let adminModel: Model<Admin>;
  let roleModel: Model<Role>;
  let sessionModel: Model<AdminSession>;
  let auditModel: Model<AuditLog>;

  let accessCookie = '';
  let csrfCookie = '';
  const createdImageKeys: string[] = [];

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

    pmModel = moduleFixture.get<Model<PaymentMethod>>(
      getModelToken(PaymentMethod.name),
    );
    adminModel = moduleFixture.get<Model<Admin>>(
      getModelToken(Admin.name),
    );
    roleModel = moduleFixture.get<Model<Role>>(getModelToken(Role.name));
    sessionModel = moduleFixture.get<Model<AdminSession>>(
      getModelToken(AdminSession.name),
    );
    auditModel = moduleFixture.get<Model<AuditLog>>(
      getModelToken(AuditLog.name),
    );

    await Promise.all([
      pmModel.deleteMany({}),
      adminModel.deleteMany({ email: 'pm-test@roknrawqan.test' }),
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

    const passwordHash = await argon2.hash('PmTestPass123!');
    await adminModel.create({
      name: 'PM Admin',
      email: 'pm-test@roknrawqan.test',
      passwordHash,
      roleId: superRole._id,
      status: 'active',
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({
        email: 'pm-test@roknrawqan.test',
        password: 'PmTestPass123!',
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
  });

  afterAll(async () => {
    for (const key of createdImageKeys) {
      await request(app.getHttpServer())
        .delete('/api/v1/admin/payment-methods/image')
        .set('Cookie', [
          `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
          `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
        ])
        .set('X-CSRF-Token', csrfCookie)
        .send({ imageKey: key });
    }
    await Promise.all([
      pmModel.deleteMany({}),
      sessionModel.deleteMany({}),
      auditModel.deleteMany({ module: 'payment-methods' }),
      adminModel.deleteMany({ email: 'pm-test@roknrawqan.test' }),
    ]);
    await app.close();
  });

  it('1. Rejects unauthenticated admin access and missing CSRF', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/admin/payment-methods')
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/admin/payment-methods')
      .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
      .send({ code: 'test', nameAr: 'اختبار', category: 'local_wallet' })
      .expect(403);
  });

  it('2. Creates, updates, activates, and soft-deletes a payment method while customer endpoint hides verificationConfig & inactive/archived methods', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/admin/payment-methods')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({
        code: 'instapay_test',
        nameAr: 'إنستاباي اختبار',
        nameEn: 'InstaPay Test',
        category: 'bank_instapay',
        currency: 'EGP',
        minAmount: 100,
        maxAmount: 50000,
        isActive: false,
        receiverWallets: [
          {
            id: 'w-1',
            title: 'حساب أساسي',
            accountValue: 'rokn@instapay',
            identifierType: 'ipa',
            status: 'active',
          },
          {
            id: 'w-2',
            title: 'حساب احتياطي',
            accountValue: 'backup@instapay',
            identifierType: 'ipa',
            status: 'backup',
          },
        ],
        verificationConfig: {
          providerType: 'instapay',
          timeWindowMinutes: 45,
          amountTolerancePct: 0,
          autoApproveEnabled: false,
        },
      })
      .expect(201);

    const methodId = createRes.body.method.id;
    expect(createRes.body.method.isActive).toBe(false);
    expect(createRes.body.method.receiverWallets[0].identifierType).toBe('ipa');

    // Customer endpoint must NOT list inactive methods
    const custBefore = await request(app.getHttpServer())
      .get('/api/v1/payment-methods')
      .expect(200);
    expect(custBefore.body.methods).toHaveLength(0);

    // Activate it
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/payment-methods/${methodId}/status`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({ isActive: true })
      .expect(200);

    // Customer endpoint returns active method, strips verificationConfig & backup wallets
    const custActive = await request(app.getHttpServer())
      .get('/api/v1/payment-methods')
      .expect(200);
    expect(custActive.body.methods).toHaveLength(1);
    const pubMethod = custActive.body.methods[0];
    expect(pubMethod.slug).toBe('instapay_test');
    expect(pubMethod.verificationConfig).toBeUndefined();
    expect(pubMethod.isArchived).toBeUndefined();
    expect(pubMethod.receiverWallets).toHaveLength(1);
    expect(pubMethod.receiverWallets[0].identifierType).toBe('ipa');

    // Soft-delete / archive
    const delRes = await request(app.getHttpServer())
      .delete(`/api/v1/admin/payment-methods/${methodId}`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .expect(200);
    expect(delRes.body.archived).toBe(true);

    // Record still exists in DB (soft delete) and is excluded from customer endpoint
    const dbDoc = await pmModel.findById(methodId).exec();
    expect(dbDoc?.isArchived).toBe(true);
    expect(dbDoc?.isActive).toBe(false);

    const custAfter = await request(app.getHttpServer())
      .get('/api/v1/payment-methods')
      .expect(200);
    expect(custAfter.body.methods).toHaveLength(0);
  });

  it('3. Validates magic bytes, strips EXIF, serves privately, and deletes payment method image', async () => {
    // Reject spoofed file with invalid magic bytes
    await request(app.getHttpServer())
      .post('/api/v1/admin/payment-methods/upload-image')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .attach('file', Buffer.from('not-a-valid-png'), {
        filename: 'fake.png',
        contentType: 'image/png',
      })
      .expect(400);

    // Upload real WEBP with EXIF
    const webpWithExif = await sharp({
      create: {
        width: 20,
        height: 20,
        channels: 3,
        background: { r: 255, g: 200, b: 0 },
      },
    })
      .withExif({ IFD0: { Make: 'PhoneMaker' } })
      .webp()
      .toBuffer();

    const uploadRes = await request(app.getHttpServer())
      .post('/api/v1/admin/payment-methods/upload-image')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .attach('file', webpWithExif, {
        filename: 'icon.webp',
        contentType: 'image/webp',
      })
      .expect(201);

    const { imageKey, imageUrl } = uploadRes.body as {
      imageKey: string;
      imageUrl: string;
    };
    expect(imageKey).toMatch(/\.webp$/);
    createdImageKeys.push(imageKey);

    // Unauthorized access to admin image route fails
    await request(app.getHttpServer()).get(imageUrl).expect(401);

    // Authorized access succeeds and EXIF is stripped
    const getImgRes = await request(app.getHttpServer())
      .get(imageUrl)
      .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
      .expect(200);
    const meta = await sharp(getImgRes.body as Buffer).metadata();
    expect(meta.exif).toBeUndefined();

    // Delete image
    await request(app.getHttpServer())
      .delete('/api/v1/admin/payment-methods/image')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({ imageKey })
      .expect(200);

    // Fetching deleted image returns 404
    await request(app.getHttpServer())
      .get(imageUrl)
      .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
      .expect(404);
  });
});
