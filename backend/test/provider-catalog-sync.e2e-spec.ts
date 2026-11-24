import * as http from 'http';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import * as argon2 from 'argon2';
import cookieParser from 'cookie-parser';
import { Model, Types } from 'mongoose';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import {
  ADMIN_ACCESS_COOKIE,
  ADMIN_CSRF_COOKIE,
} from '../src/common/guards/admin-jwt.guard';
import { Admin, AdminDocument } from '../src/modules/admins/schemas/admin.schema';
import {
  AdminSession,
  AdminSessionDocument,
} from '../src/modules/admins/schemas/admin-session.schema';
import { ProviderCatalogSyncService } from '../src/modules/providers/provider-catalog-sync.service';
import {
  ProductChangeHistory,
  ProductChangeHistoryDocument,
} from '../src/modules/providers/schemas/product-change-history.schema';
import {
  ProductProviderMapping,
  ProductProviderMappingDocument,
} from '../src/modules/providers/schemas/product-provider-mapping.schema';
import {
  ProviderCategory,
  ProviderCategoryDocument,
} from '../src/modules/providers/schemas/provider-category.schema';
import {
  ProviderCredential,
  ProviderCredentialDocument,
} from '../src/modules/providers/schemas/provider-credential.schema';
import {
  ProviderProduct,
  ProviderProductDocument,
} from '../src/modules/providers/schemas/provider-product.schema';
import {
  ServiceProvider,
  ServiceProviderDocument,
} from '../src/modules/providers/schemas/service-provider.schema';
import {
  StoreProduct,
  StoreProductDocument,
} from '../src/modules/providers/schemas/store-product.schema';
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

describe('Provider Catalog, Profit Margin & 24h Auto-Sync (e2e)', () => {
  let app: INestApplication;
  let adminModel: Model<AdminDocument>;
  let sessionModel: Model<AdminSessionDocument>;
  let roleModel: Model<RoleDocument>;
  let providerModel: Model<ServiceProviderDocument>;
  let credentialModel: Model<ProviderCredentialDocument>;
  let categoryModel: Model<ProviderCategoryDocument>;
  let providerProductModel: Model<ProviderProductDocument>;
  let mappingModel: Model<ProductProviderMappingDocument>;
  let storeProductModel: Model<StoreProductDocument>;
  let historyModel: Model<ProductChangeHistoryDocument>;
  let syncService: ProviderCatalogSyncService;

  let accessCookie = '';
  let csrfCookie = '';
  let mockServer: http.Server;
  let mockBaseUrl = '';
  let externalCatalogFetchCount = 0;

  let remoteCatalogMode:
    | 'initial'
    | 'price_and_unavailable'
    | 'restored_partial'
    | 'fail_500' = 'initial';

  beforeAll(async () => {
    mockServer = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      if (req.url?.startsWith('/client/api/products')) {
        externalCatalogFetchCount += 1;
        if (remoteCatalogMode === 'fail_500') {
          res.statusCode = 500;
          res.end(JSON.stringify({ status: 'ERROR', message: 'Upstream down' }));
          return;
        }
        if (remoteCatalogMode === 'initial') {
          res.end(
            JSON.stringify([
              {
                id: 'EXT-100',
                name: 'PUBG 60 UC',
                category_id: '10',
                category_name: 'ألعاب',
                price: 100,
                currency: 'EGP',
                available: true,
              },
              {
                id: 'EXT-200',
                name: 'iTunes 10 USD',
                category_id: '20',
                category_name: 'بطاقات رقمية',
                price: 500,
                currency: 'EGP',
                available: true,
              },
              {
                id: 'EXT-300',
                name: 'Uncategorized Item',
                price: 50,
                currency: 'EGP',
              },
            ]),
          );
          return;
        }
        if (remoteCatalogMode === 'price_and_unavailable') {
          res.end(
            JSON.stringify([
              {
                id: 'EXT-100',
                name: 'PUBG 60 UC',
                category_id: '10',
                category_name: 'ألعاب',
                price: 150,
                currency: 'EGP',
                available: false,
              },
              {
                id: 'EXT-200',
                name: 'iTunes 10 USD',
                category_id: '20',
                category_name: 'بطاقات رقمية',
                price: 500,
                currency: 'EGP',
                available: true,
              },
            ]),
          );
          return;
        }
        if (remoteCatalogMode === 'restored_partial') {
          // EXT-300 omitted from response; must NOT be deleted!
          res.end(
            JSON.stringify([
              {
                id: 'EXT-100',
                name: 'PUBG 60 UC',
                category_id: '10',
                category_name: 'ألعاب',
                price: 150,
                currency: 'EGP',
                available: true,
              },
            ]),
          );
          return;
        }
      }
      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'Not Found' }));
    });

    await new Promise<void>((resolve) => {
      mockServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = mockServer.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to start mock server');
    }
    mockBaseUrl = `http://127.0.0.1:${addr.port}`;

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

    adminModel = moduleFixture.get<Model<AdminDocument>>(
      getModelToken(Admin.name),
    );
    sessionModel = moduleFixture.get<Model<AdminSessionDocument>>(
      getModelToken(AdminSession.name),
    );
    roleModel = moduleFixture.get<Model<RoleDocument>>(
      getModelToken(Role.name),
    );
    providerModel = moduleFixture.get<Model<ServiceProviderDocument>>(
      getModelToken(ServiceProvider.name),
    );
    credentialModel = moduleFixture.get<Model<ProviderCredentialDocument>>(
      getModelToken(ProviderCredential.name),
    );
    categoryModel = moduleFixture.get<Model<ProviderCategoryDocument>>(
      getModelToken(ProviderCategory.name),
    );
    providerProductModel = moduleFixture.get<Model<ProviderProductDocument>>(
      getModelToken(ProviderProduct.name),
    );
    mappingModel = moduleFixture.get<Model<ProductProviderMappingDocument>>(
      getModelToken(ProductProviderMapping.name),
    );
    storeProductModel = moduleFixture.get<Model<StoreProductDocument>>(
      getModelToken(StoreProduct.name),
    );
    historyModel = moduleFixture.get<Model<ProductChangeHistoryDocument>>(
      getModelToken(ProductChangeHistory.name),
    );
    syncService = moduleFixture.get<ProviderCatalogSyncService>(
      ProviderCatalogSyncService,
    );

    const rolesService = moduleFixture.get<RolesService>(RolesService);
    const superRole = await rolesService.ensureSuperAdminRole();

    await Promise.all([
      providerModel.deleteMany({}),
      credentialModel.deleteMany({}),
      categoryModel.deleteMany({}),
      providerProductModel.deleteMany({}),
      mappingModel.deleteMany({}),
      storeProductModel.deleteMany({}),
      historyModel.deleteMany({}),
      adminModel.deleteMany({ email: 'catalog-sync@roknrawqan.test' }),
    ]);

    const passwordHash = await argon2.hash('CatalogSyncPass123!');
    await adminModel.create({
      name: 'Catalog Sync Admin',
      email: 'catalog-sync@roknrawqan.test',
      passwordHash,
      roleId: superRole._id,
      status: 'active',
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({
        email: 'catalog-sync@roknrawqan.test',
        password: 'CatalogSyncPass123!',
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
    await new Promise<void>((resolve) => {
      mockServer.close(() => resolve());
    });
    await Promise.all([
      providerModel.deleteMany({}),
      credentialModel.deleteMany({}),
      categoryModel.deleteMany({}),
      providerProductModel.deleteMany({}),
      mappingModel.deleteMany({}),
      storeProductModel.deleteMany({}),
      historyModel.deleteMany({}),
      sessionModel.deleteMany({}),
      adminModel.deleteMany({ email: 'catalog-sync@roknrawqan.test' }),
    ]);
    await app.close();
  });

  let providerId = '';
  let storeProductId100 = '';
  let mappingId100 = '';
  let mappingId200 = '';

  it('1-3. Fetches full catalog once, caches categories & products, and opens cached catalog without external calls', async () => {
    const provRes = await request(app.getHttpServer())
      .post('/api/v1/admin/providers')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({
        name: 'Brand One Catalog Test',
        code: 'BOC_CATALOG_TEST',
        integrationType: 'api',
        adapterType: 'technorex_compatible',
        baseUrl: mockBaseUrl,
        authType: 'api-token',
        authParamName: 'api-token',
        productsEndpoint: '/client/api/products',
        apiToken: 'catalog_test_token_1234',
        status: 'active',
      })
      .expect(201);

    providerId = provRes.body.provider.id;
    expect(externalCatalogFetchCount).toBe(0);

    // 1. Fetch all products for the first time
    const fetchRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/providers/${providerId}/catalog/fetch`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .expect(201);

    expect(externalCatalogFetchCount).toBe(1);
    expect(fetchRes.body.products).toHaveLength(3);
    expect(fetchRes.body.categories).toHaveLength(3);
    expect(
      fetchRes.body.categories.some(
        (c: { name: string; isDefault: boolean }) =>
          c.name === 'منتجات أخرى' && c.isDefault === true,
      ),
    ).toBe(true);

    // 2. Open cached catalog multiple times -> zero new external HTTP requests!
    await request(app.getHttpServer())
      .get(`/api/v1/admin/providers/${providerId}/catalog/cached`)
      .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
      .expect(200);

    const cachedRes = await request(app.getHttpServer())
      .get(`/api/v1/admin/providers/${providerId}/catalog/cached`)
      .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
      .expect(200);

    expect(externalCatalogFetchCount).toBe(1);
    expect(cachedRes.body.products).toHaveLength(3);
  });

  it('4-6. Adds products with independent profit margins, prevents duplicates, and recalculates on margin update', async () => {
    // 4 & 6. Add EXT-100 with 20% margin (cost 100 -> sell 120)
    const add100 = await request(app.getHttpServer())
      .post(`/api/v1/admin/providers/${providerId}/catalog/add-to-store`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({
        externalProductId: 'EXT-100',
        profitMarginPct: 20,
        profitMode: 'MARKUP',
      })
      .expect(201);

    expect(add100.body.storeProduct.costPrice).toBe(100);
    expect(add100.body.storeProduct.profitMarginPct).toBe(20);
    expect(add100.body.storeProduct.sellPrice).toBe(120);
    storeProductId100 = add100.body.storeProduct.id;
    mappingId100 = add100.body.mappingId;

    // 5. Prevent adding EXT-100 a second time
    await request(app.getHttpServer())
      .post(`/api/v1/admin/providers/${providerId}/catalog/add-to-store`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({
        externalProductId: 'EXT-100',
        profitMarginPct: 10,
        profitMode: 'MARKUP',
      })
      .expect(409);

    // 6. Add EXT-200 with a different margin: 25% (cost 500 -> sell 625)
    const add200 = await request(app.getHttpServer())
      .post(`/api/v1/admin/providers/${providerId}/catalog/add-to-store`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({
        externalProductId: 'EXT-200',
        profitMarginPct: 25,
        profitMode: 'MARKUP',
      })
      .expect(201);

    expect(add200.body.storeProduct.sellPrice).toBe(625);
    mappingId200 = add200.body.mappingId;

    // Update EXT-200 margin from 25% to 10% -> sellPrice immediately becomes 550
    const marginRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/providers/mappings/${mappingId200}/margin`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({ profitMarginPct: 10 })
      .expect(200);

    expect(marginRes.body.calculatedSellPrice).toBe(550);
  });

  it('7-14. Syncs price & availability, preserves margin, blocks unavailable purchase, restores availability, handles failures & locks', async () => {
    // 7 & 8 & 11. Cost 100 -> 150 (margin stays 20% -> sellPrice becomes 180) and EXT-100 becomes unavailable
    remoteCatalogMode = 'price_and_unavailable';
    const syncRes1 = await request(app.getHttpServer())
      .post(`/api/v1/admin/providers/${providerId}/sync`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .expect(201);

    expect(syncRes1.body.stats.priceChangedCount).toBe(1);
    expect(syncRes1.body.stats.becameUnavailableCount).toBe(1);

    const sp1 = await storeProductModel.findById(storeProductId100).exec();
    expect(sp1!.costPrice).toBe(150);
    expect(sp1!.profitMarginPct).toBe(20);
    expect(sp1!.sellPrice).toBe(180);
    expect(sp1!.availability).toBe('unavailable');
    expect(sp1!.isAvailableForPurchase).toBe(false);

    // 14. Unavailable product cannot be purchased
    await request(app.getHttpServer())
      .post(
        `/api/v1/admin/providers/store-products/${storeProductId100}/validate-purchase`,
      )
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .expect(400);

    // 9 & 12. Product returns to available, and omitted EXT-300 is NOT deleted!
    remoteCatalogMode = 'restored_partial';
    const syncRes2 = await request(app.getHttpServer())
      .post(`/api/v1/admin/providers/${providerId}/sync`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .expect(201);

    expect(syncRes2.body.stats.becameAvailableCount).toBe(1);

    const spRestored = await storeProductModel
      .findById(storeProductId100)
      .exec();
    expect(spRestored!.availability).toBe('available');
    expect(spRestored!.isAvailableForPurchase).toBe(true);

    // Purchase validation succeeds again
    await request(app.getHttpServer())
      .post(
        `/api/v1/admin/providers/store-products/${storeProductId100}/validate-purchase`,
      )
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .expect(201);

    // Verify omitted EXT-300 still exists in provider_products
    const ext300 = await providerProductModel
      .findOne({ providerId: new Types.ObjectId(providerId), externalId: 'EXT-300' })
      .exec();
    expect(ext300).not.toBeNull();

    // 10. Provider connection/500 failure during scheduled sync does NOT mark products unavailable
    remoteCatalogMode = 'fail_500';
    await syncService.syncAllActiveProviders();
    const spAfterFail = await storeProductModel
      .findById(storeProductId100)
      .exec();
    expect(spAfterFail!.availability).toBe('available');
    expect(spAfterFail!.isAvailableForPurchase).toBe(true);

    // 13. Concurrent sync lock prevents duplicate sync execution
    await providerModel
      .updateOne(
        { _id: new Types.ObjectId(providerId) },
        { $set: { syncLockUntil: new Date(Date.now() + 60_000) } },
      )
      .exec();
    await request(app.getHttpServer())
      .post(`/api/v1/admin/providers/${providerId}/sync`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .expect(409);

    // Verify change history logged price_change & availability_change
    const historyRes = await request(app.getHttpServer())
      .get(`/api/v1/admin/providers/${providerId}/change-history`)
      .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
      .expect(200);

    expect(
      historyRes.body.history.some(
        (h: { changeType: string; oldPrice: number; newPrice: number }) =>
          h.changeType === 'price_change' &&
          h.oldPrice === 100 &&
          h.newPrice === 150,
      ),
    ).toBe(true);
    expect(
      historyRes.body.history.some(
        (h: { changeType: string; newAvailability: string }) =>
          h.changeType === 'availability_change' &&
          h.newAvailability === 'unavailable',
      ),
    ).toBe(true);
  });
});
