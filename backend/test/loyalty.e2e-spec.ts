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
import { LoyaltyService } from '../src/modules/loyalty/loyalty.service';
import { LoyaltyTier } from '../src/modules/loyalty/schemas/loyalty-tier.schema';
import { RewardCampaign } from '../src/modules/loyalty/schemas/reward-campaign.schema';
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

describe('Loyalty Tiers & Reward Campaigns (e2e)', () => {
  let app: INestApplication;
  let loyaltyService: LoyaltyService;
  let tierModel: Model<LoyaltyTier>;
  let campaignModel: Model<RewardCampaign>;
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

  const createdTierIds: string[] = [];
  const createdCampaignIds: string[] = [];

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

    loyaltyService = moduleFixture.get<LoyaltyService>(LoyaltyService);
    tierModel = moduleFixture.get<Model<LoyaltyTier>>(
      getModelToken(LoyaltyTier.name),
    );
    campaignModel = moduleFixture.get<Model<RewardCampaign>>(
      getModelToken(RewardCampaign.name),
    );
    adminModel = moduleFixture.get<Model<Admin>>(getModelToken(Admin.name));
    roleModel = moduleFixture.get<Model<Role>>(getModelToken(Role.name));
    sessionModel = moduleFixture.get<Model<AdminSession>>(
      getModelToken(AdminSession.name),
    );

    await Promise.all([
      adminModel.deleteMany({ email: 'loyalty-test@roknrawqan.test' }),
      adminModel.deleteMany({ email: 'loyalty-noperm@roknrawqan.test' }),
      roleModel.deleteMany({ code: 'LOYALTY_NO_PERM_TEST' }),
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
      code: 'LOYALTY_NO_PERM_TEST',
      nameAr: 'مراقب بدون صلاحية المستويات',
      nameEn: 'No Loyalty Perm',
      isSystem: false,
      permissionIds: ['content:overview:view'],
    });
    noPermRoleId = noPermRole._id;

    const passwordHash = await argon2.hash('LoyaltyTest123!');
    const admin = await adminModel.create({
      name: 'Loyalty Test Admin',
      email: 'loyalty-test@roknrawqan.test',
      passwordHash,
      roleId: superRole._id,
      status: 'active',
    });
    testAdminId = admin._id;

    const noPermAdmin = await adminModel.create({
      name: 'No Perm Admin',
      email: 'loyalty-noperm@roknrawqan.test',
      passwordHash,
      roleId: noPermRole._id,
      status: 'active',
    });
    noPermAdminId = noPermAdmin._id;

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({
        email: 'loyalty-test@roknrawqan.test',
        password: 'LoyaltyTest123!',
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
        email: 'loyalty-noperm@roknrawqan.test',
        password: 'LoyaltyTest123!',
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
    for (const id of createdCampaignIds) {
      await campaignModel.deleteOne({ _id: id });
    }
    for (const id of createdTierIds) {
      await tierModel.deleteOne({ _id: id });
    }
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
      .get('/api/v1/admin/loyalty/tiers')
      .expect(401);

    await request(app.getHttpServer())
      .get('/api/v1/admin/loyalty/campaigns')
      .expect(401);

    await request(app.getHttpServer())
      .get('/api/v1/admin/loyalty/tiers')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${noPermAccessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${noPermCsrfCookie}`,
      ])
      .expect(403);
  });

  it('creates tiers, rejects duplicate threshold (409), links campaign, blocks deleting linked tier (409), then deletes campaign and tier', async () => {
    // 1. Create tier
    const createTierRes = await request(app.getHttpServer())
      .post('/api/v1/admin/loyalty/tiers')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({
        nameAr: 'عضوية اختبارية',
        nameEn: 'TEST_TIER',
        minSpendingUsd: 999901,
        extraDiscountPct: 5,
        walletCashbackPct: 2.5,
        executionSpeed: 'فوري',
        supportTier: 'أولوية',
        icon: 'diamond',
        isActive: true,
      })
      .expect(201);

    const tier = createTierRes.body.tier;
    expect(tier).toBeDefined();
    expect(tier.id).toBeTruthy();
    expect(tier._id).toBeUndefined();
    expect(tier.__v).toBeUndefined();
    expect(tier.membersCount).toBeUndefined();
    createdTierIds.push(tier.id);

    // 2. Duplicate threshold -> 409
    await request(app.getHttpServer())
      .post('/api/v1/admin/loyalty/tiers')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({
        nameAr: 'عضوية مكررة',
        minSpendingUsd: 999901,
      })
      .expect(409);

    // 3. Create campaign linked to tier
    const createCampRes = await request(app.getHttpServer())
      .post('/api/v1/admin/loyalty/campaigns')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({
        title: 'حملة اختبارية',
        description: 'وصف اختباري',
        targetTier: tier.id,
        rewardType: 'cashback',
        rewardValue: 5,
        isActive: true,
      })
      .expect(201);

    const campaign = createCampRes.body.campaign;
    expect(campaign.id).toBeTruthy();
    expect(campaign._id).toBeUndefined();
    expect(campaign.__v).toBeUndefined();
    expect(campaign.targetTier).toBe(tier.id);
    expect(campaign.claimsCount).toBe(0);
    createdCampaignIds.push(campaign.id);

    // 4. Delete linked tier -> 409
    await request(app.getHttpServer())
      .delete(`/api/v1/admin/loyalty/tiers/${tier.id}`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .expect(409);

    // 5. Update tier -> 200
    const updateTierRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/loyalty/tiers/${tier.id}`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({ minSpendingUsd: 999902, extraDiscountPct: 7.5 })
      .expect(200);
    expect(updateTierRes.body.tier.minSpendingUsd).toBe(999902);
    expect(updateTierRes.body.tier.extraDiscountPct).toBe(7.5);

    // 6. Toggle campaign -> 200
    const toggleRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/loyalty/campaigns/${campaign.id}`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({ isActive: false })
      .expect(200);
    expect(toggleRes.body.campaign.isActive).toBe(false);

    // 7. getTierForSpending helper
    const resolved = await loyaltyService.getTierForSpending(999902);
    expect(resolved).not.toBeNull();
    expect(resolved?.minSpendingUsd).toBeLessThanOrEqual(999902);

    // 7. Invalid ObjectId -> 404
    await request(app.getHttpServer())
      .patch('/api/v1/admin/loyalty/tiers/not-an-object-id')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({ nameAr: 'تعديل' })
      .expect(404);

    // 8. Delete campaign -> 200
    await request(app.getHttpServer())
      .delete(`/api/v1/admin/loyalty/campaigns/${campaign.id}`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .expect(200);

    // 9. Now delete tier -> 200
    await request(app.getHttpServer())
      .delete(`/api/v1/admin/loyalty/tiers/${tier.id}`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .expect(200);
  });
});
