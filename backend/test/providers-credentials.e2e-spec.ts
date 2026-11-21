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
import {
  AuditLog,
  AuditLogDocument,
} from '../src/modules/audit-logs/schemas/audit-log.schema';
import { CredentialsService } from '../src/modules/providers/credentials.service';
import {
  ProductProviderMapping,
  ProductProviderMappingDocument,
} from '../src/modules/providers/schemas/product-provider-mapping.schema';
import {
  ProviderCredential,
  ProviderCredentialDocument,
} from '../src/modules/providers/schemas/provider-credential.schema';
import {
  ServiceProvider,
  ServiceProviderDocument,
} from '../src/modules/providers/schemas/service-provider.schema';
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

describe('Providers Schemas & Credentials Security (Phase 1 e2e)', () => {
  let app: INestApplication;
  let adminModel: Model<AdminDocument>;
  let sessionModel: Model<AdminSessionDocument>;
  let roleModel: Model<RoleDocument>;
  let auditModel: Model<AuditLogDocument>;
  let providerModel: Model<ServiceProviderDocument>;
  let credentialModel: Model<ProviderCredentialDocument>;
  let mappingModel: Model<ProductProviderMappingDocument>;
  let rolesService: RolesService;
  let credentialsService: CredentialsService;

  let accessCookie = '';
  let csrfCookie = '';

  const testPassword = 'StrongTest@Password123!';
  const adminEmail = 'providers.test@rqagency.local';

  beforeAll(async () => {
    process.env.MONGODB_URI =
      'mongodb://127.0.0.1:27017/rokon_rawqan_store_test';
    process.env.JWT_ACCESS_SECRET =
      'test-jwt-secret-that-is-at-least-32-characters-long';
    process.env.PROVIDER_ENCRYPTION_KEY =
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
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
    providerModel = moduleFixture.get<Model<ServiceProviderDocument>>(
      getModelToken(ServiceProvider.name),
    );
    credentialModel = moduleFixture.get<Model<ProviderCredentialDocument>>(
      getModelToken(ProviderCredential.name),
    );
    mappingModel = moduleFixture.get<Model<ProductProviderMappingDocument>>(
      getModelToken(ProductProviderMapping.name),
    );
    rolesService = moduleFixture.get<RolesService>(RolesService);
    credentialsService =
      moduleFixture.get<CredentialsService>(CredentialsService);

    await Promise.all([
      adminModel.deleteMany({}),
      sessionModel.deleteMany({}),
      roleModel.deleteMany({}),
      auditModel.deleteMany({}),
      providerModel.deleteMany({}),
      credentialModel.deleteMany({}),
      mappingModel.deleteMany({}),
    ]);

    await mappingModel.syncIndexes();

    const superRole = await rolesService.ensureSuperAdminRole();
    const passwordHash = await argon2.hash(testPassword, {
      type: argon2.argon2id,
    });
    await adminModel.create({
      name: 'Provider Test Admin',
      email: adminEmail,
      passwordHash,
      roleId: superRole._id,
      status: 'active',
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({ email: adminEmail, password: testPassword })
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
    await Promise.all([
      adminModel.deleteMany({}),
      sessionModel.deleteMany({}),
      roleModel.deleteMany({}),
      auditModel.deleteMany({}),
      providerModel.deleteMany({}),
      credentialModel.deleteMany({}),
      mappingModel.deleteMany({}),
    ]);
    await app.close();
  });

  let createdProviderId = '';

  it('1. Creates a service provider in MongoDB and stores encrypted credentials separately', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/admin/providers')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({
        name: 'Brand One Card',
        code: 'brand_one_card',
        baseUrl: 'https://api.brandonecard.example',
        integrationType: 'api',
        adapterType: 'technorex_compatible',
        authType: 'key_secret',
        authParamName: 'Authorization',
        apiToken: 'boc_live_token_9876543210',
        apiKey: 'boc_key_1234',
        apiSecret: 'boc_secret_5678',
        webhookSecret: 'boc_whsec_abcd',
      })
      .expect(201);

    createdProviderId = res.body.provider.id;
    expect(createdProviderId).toBeDefined();
    expect(res.body.provider.code).toBe('BRAND_ONE_CARD');
    expect(res.body.provider.adapterType).toBe('technorex_compatible');
    expect(res.body.provider.tokenConfigured).toBe(true);
    expect(res.body.provider.maskedToken).toBe('••••3210');

    // Verify raw secrets are NEVER returned in HTTP response
    expect(res.body.provider.apiToken).toBeUndefined();
    expect(res.body.provider.apiKey).toBeUndefined();
    expect(res.body.provider.apiSecret).toBeUndefined();
    expect(res.body.provider.webhookSecret).toBeUndefined();
    expect(res.body.provider.encryptedPayload).toBeUndefined();
    expect(res.body.provider.iv).toBeUndefined();
    expect(res.body.provider.authTag).toBeUndefined();
  });

  it('2. Internally decrypts stored credentials accurately while keeping GET API masked', async () => {
    const decrypted =
      await credentialsService.getDecryptedCredentialsInternal(
        new Types.ObjectId(createdProviderId),
      );
    expect(decrypted).toEqual({
      apiToken: 'boc_live_token_9876543210',
      apiKey: 'boc_key_1234',
      apiSecret: 'boc_secret_5678',
      webhookSecret: 'boc_whsec_abcd',
    });

    const getRes = await request(app.getHttpServer())
      .get(`/api/v1/admin/providers/${createdProviderId}`)
      .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
      .expect(200);

    expect(getRes.body.provider.tokenConfigured).toBe(true);
    expect(getRes.body.provider.maskedToken).toBe('••••3210');
    expect(getRes.body.provider.hasApiKey).toBe(true);
    expect(getRes.body.provider.hasApiSecret).toBe(true);
    expect(getRes.body.provider.hasWebhookSecret).toBe(true);
    expect(getRes.body.provider.apiToken).toBeUndefined();
    expect(getRes.body.provider.apiSecret).toBeUndefined();
    expect(getRes.body.provider.webhookSecret).toBeUndefined();
  });

  it('3. Uses a unique random IV on every encryption operation', () => {
    const env1 = credentialsService.encryptSecrets({
      apiToken: 'same-secret-value',
    });
    const env2 = credentialsService.encryptSecrets({
      apiToken: 'same-secret-value',
    });

    expect(env1.iv).not.toBe(env2.iv);
    expect(env1.encryptedPayload).not.toBe(env2.encryptedPayload);
  });

  it('4. Rejects invalid PROVIDER_ENCRYPTION_KEY values', () => {
    expect(() => CredentialsService.parseEncryptionKey('')).toThrow();
    expect(() => CredentialsService.parseEncryptionKey('too-short')).toThrow();
    expect(() =>
      CredentialsService.parseEncryptionKey('z'.repeat(64)),
    ).toThrow();
  });

  it('5. Enforces unique (productId, providerId) compound index while allowing multiple providers per product', async () => {
    const secondProvider = await providerModel.create({
      name: 'Top1Store',
      code: 'TOP1STORE',
      integrationType: 'api',
      adapterType: 'top1store',
      status: 'active',
    });

    await mappingModel.create({
      productId: 'pubg-global',
      productName: 'PUBG Mobile Global',
      sectionId: 'games',
      providerId: new Types.ObjectId(createdProviderId),
      externalProductId: 'BOC-PUBG-60',
      role: 'primary',
      priority: 1,
      mappingStatus: 'mapped',
    });

    // Same product linked to a SECOND provider must succeed (Many-to-Many)
    await mappingModel.create({
      productId: 'pubg-global',
      productName: 'PUBG Mobile Global',
      sectionId: 'games',
      providerId: secondProvider._id,
      externalProductId: 'T1S-PUBG-60',
      role: 'fallback',
      priority: 2,
      mappingStatus: 'mapped',
    });

    // Duplicate (productId, providerId) must fail with MongoDB duplicate key error
    await expect(
      mappingModel.create({
        productId: 'pubg-global',
        providerId: new Types.ObjectId(createdProviderId),
        externalProductId: 'DUPLICATE-ATTEMPT',
        role: 'fallback',
        priority: 3,
      }),
    ).rejects.toThrow(/E11000|duplicate key/i);
  });

  it('6. Lists registered adapters and executes check-connection + catalog against a local mock provider', async () => {
    const adaptersRes = await request(app.getHttpServer())
      .get('/api/v1/admin/providers/adapters')
      .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
      .expect(200);

    expect(Array.isArray(adaptersRes.body.adapters)).toBe(true);
    expect(
      adaptersRes.body.adapters.some(
        (a: { adapterType: string }) =>
          a.adapterType === 'technorex_compatible',
      ),
    ).toBe(true);

    const mockServer = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      if (req.url?.startsWith('/client/api/profile')) {
        res.end(
          JSON.stringify({
            status: 'OK',
            balance: '250.75',
            currency: 'USD',
            name: 'Mock Brand One',
          }),
        );
        return;
      }
      if (req.url?.startsWith('/client/api/products')) {
        res.end(
          JSON.stringify([
            {
              id: 501,
              name: 'Free Fire 100 Diamonds',
              price: '0.95',
              category_name: 'Games',
              available: true,
            },
          ]),
        );
        return;
      }
      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'Not Found' }));
    });

    await new Promise<void>((resolve) => {
      mockServer.listen(0, '127.0.0.1', () => resolve());
    });

    try {
      const address = mockServer.address();
      if (!address || typeof address === 'string') {
        throw new Error('Failed to bind local mock provider server');
      }
      const mockBaseUrl = `http://127.0.0.1:${address.port}`;

      const localProviderRes = await request(app.getHttpServer())
        .post('/api/v1/admin/providers')
        .set('Cookie', [
          `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
          `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
        ])
        .set('X-CSRF-Token', csrfCookie)
        .send({
          name: 'Local Mock Technorex',
          code: 'LOCAL_MOCK_TECH',
          integrationType: 'api',
          adapterType: 'technorex_compatible',
          baseUrl: mockBaseUrl,
          authType: 'api-token',
          authParamName: 'api-token',
          orderMethod: 'POST',
          profileEndpoint: '/client/api/profile',
          productsEndpoint: '/client/api/products',
          apiToken: 'local_mock_token_1234',
        })
        .expect(201);

      const localProviderId = localProviderRes.body.provider.id;

      const checkRes = await request(app.getHttpServer())
        .post(`/api/v1/admin/providers/${localProviderId}/check-connection`)
        .set('Cookie', [
          `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
          `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
        ])
        .set('X-CSRF-Token', csrfCookie)
        .expect(201);

      expect(checkRes.body.ok).toBe(true);
      expect(checkRes.body.balance).toBe('250.75');

      const balanceRes = await request(app.getHttpServer())
        .get(`/api/v1/admin/providers/${localProviderId}/balance`)
        .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
        .expect(200);

      expect(balanceRes.body.balance).toBe('250.75');
      expect(balanceRes.body.currency).toBe('USD');

      const catalogRes = await request(app.getHttpServer())
        .get(`/api/v1/admin/providers/${localProviderId}/catalog`)
        .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
        .expect(200);

      expect(Array.isArray(catalogRes.body.products)).toBe(true);
      expect(catalogRes.body.products).toHaveLength(1);
      expect(catalogRes.body.products[0].externalId).toBe('501');
      expect(catalogRes.body.products[0].name).toBe('Free Fire 100 Diamonds');

      // Update provider & rotate credentials & switch adapterType
      const updateRes = await request(app.getHttpServer())
        .patch(`/api/v1/admin/providers/${localProviderId}`)
        .set('Cookie', [
          `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
          `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
        ])
        .set('X-CSRF-Token', csrfCookie)
        .send({
          name: 'Local Mock Updated',
          adapterType: 'top1store',
          status: 'inactive',
        })
        .expect(200);

      expect(updateRes.body.provider.name).toBe('Local Mock Updated');
      expect(updateRes.body.provider.adapterType).toBe('top1store');
      expect(updateRes.body.provider.status).toBe('inactive');

      // Re-enable provider
      const enableRes = await request(app.getHttpServer())
        .patch(`/api/v1/admin/providers/${localProviderId}`)
        .set('Cookie', [
          `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
          `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
        ])
        .set('X-CSRF-Token', csrfCookie)
        .send({ status: 'active' })
        .expect(200);

      expect(enableRes.body.provider.status).toBe('active');

      // Rotate credentials
      const credsRes = await request(app.getHttpServer())
        .put(`/api/v1/admin/providers/${localProviderId}/credentials`)
        .set('Cookie', [
          `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
          `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
        ])
        .set('X-CSRF-Token', csrfCookie)
        .send({ apiToken: 'rotated_token_9999' })
        .expect(200);

      expect(credsRes.body.credentials.tokenConfigured).toBe(true);
      expect(credsRes.body.credentials.maskedToken).toBe('••••9999');

      // Delete provider
      const delRes = await request(app.getHttpServer())
        .delete(`/api/v1/admin/providers/${localProviderId}`)
        .set('Cookie', [
          `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
          `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
        ])
        .set('X-CSRF-Token', csrfCookie)
        .expect(200);

      expect(delRes.body.deleted).toBe(true);
    } finally {
      await new Promise<void>((resolve) => {
        mockServer.close(() => resolve());
      });
    }
  });

  it('7. Creates Manual Provider and rejects non-whitelisted legacy fields (apiPreset)', async () => {
    const manualRes = await request(app.getHttpServer())
      .post('/api/v1/admin/providers')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({
        name: 'Manual Fulfillment Desk',
        code: 'MANUAL_DESK',
        integrationType: 'manual',
        adapterType: 'manual',
        baseUrl: '',
        description: 'Manual execution by staff',
      })
      .expect(201);

    expect(manualRes.body.provider.integrationType).toBe('manual');
    expect(manualRes.body.provider.adapterType).toBe('manual');
    expect(manualRes.body.provider.status).toBe('active');

    // Legacy apiPreset must be rejected by global ValidationPipe
    await request(app.getHttpServer())
      .post('/api/v1/admin/providers')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({
        name: 'Legacy Preset Attempt',
        code: 'LEGACY_PRESET',
        integrationType: 'api',
        apiPreset: 'custom',
      })
      .expect(400);
  });

  it('8. Enforces 401 on expired/missing session and 403 on insufficient permissions', async () => {
    // 401 when missing auth cookie
    await request(app.getHttpServer())
      .get('/api/v1/admin/providers')
      .expect(401);

    // 401 when invalid auth cookie
    await request(app.getHttpServer())
      .get('/api/v1/admin/providers')
      .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=invalid.jwt.token`])
      .expect(401);

    // Create a restricted role & admin without provider permissions
    const limitedRole = await roleModel.create({
      code: 'view_orders_only_test',
      nameAr: 'عرض الطلبات فقط',
      nameEn: 'View Only Orders',
      permissions: ['sub:orders:list'],
      isSystem: false,
    });

    const passwordHash = await argon2.hash('LimitedPass123!');
    const limitedEmail = 'limited-audit@roknrawqan.test';
    await adminModel.create({
      name: 'Limited Admin',
      email: limitedEmail,
      passwordHash,
      roleId: limitedRole._id,
      status: 'active',
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({ email: limitedEmail, password: 'LimitedPass123!' })
      .expect(200);

    const limitedAccess = extractCookieValue(
      loginRes.headers['set-cookie'],
      ADMIN_ACCESS_COOKIE,
    )!;

    await request(app.getHttpServer())
      .get('/api/v1/admin/providers')
      .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${limitedAccess}`])
      .expect(403);
  });

  it('9. Preserves token across name/baseUrl updates and surfaces real catalog errors (invalid token, missing token, connection error, empty response)', async () => {
    let mode: 'ok' | 'invalid_token' | 'status_error' | 'empty' = 'ok';

    const mockServer = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      if (mode === 'invalid_token') {
        res.statusCode = 401;
        res.end(JSON.stringify({ status: 'ERROR', message: 'Invalid api-token' }));
        return;
      }
      if (mode === 'status_error') {
        res.statusCode = 200;
        res.end(
          JSON.stringify({
            status: 'ERROR',
            message: 'Account suspended for token secret_token_abc_1234',
          }),
        );
        return;
      }
      if (mode === 'empty') {
        res.end(JSON.stringify([]));
        return;
      }
      if (req.url?.startsWith('/client/api/products')) {
        expect(req.headers['api-token']).toBe('secret_token_abc_1234');
        res.end(
          JSON.stringify([
            { id: 901, name: 'PUBG 60 UC', price: '0.99', category_name: 'Games' },
          ]),
        );
        return;
      }
      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'Not Found' }));
    });

    await new Promise<void>((resolve) => {
      mockServer.listen(0, '127.0.0.1', () => resolve());
    });

    try {
      const address = mockServer.address();
      if (!address || typeof address === 'string') {
        throw new Error('Failed to bind mock server');
      }
      const mockBaseUrl = `http://127.0.0.1:${address.port}`;

      // 1. Add provider with token
      const createRes = await request(app.getHttpServer())
        .post('/api/v1/admin/providers')
        .set('Cookie', [
          `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
          `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
        ])
        .set('X-CSRF-Token', csrfCookie)
        .send({
          name: 'BrandOne Token Lifecycle',
          code: 'BOC_LIFECYCLE',
          integrationType: 'api',
          adapterType: 'technorex_compatible',
          baseUrl: 'https://initial.invalid',
          authType: 'api-token',
          authParamName: 'api-token',
          orderMethod: 'POST',
          productsEndpoint: '/client/api/products',
          apiToken: 'secret_token_abc_1234',
        })
        .expect(201);

      const provId = createRes.body.provider.id;
      expect(createRes.body.provider.tokenConfigured).toBe(true);
      expect(createRes.body.provider.maskedToken).toBe('••••1234');

      // 2 & 3. Update name without passing token -> token preserved
      const renameRes = await request(app.getHttpServer())
        .patch(`/api/v1/admin/providers/${provId}`)
        .set('Cookie', [
          `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
          `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
        ])
        .set('X-CSRF-Token', csrfCookie)
        .send({ name: 'BrandOne Renamed' })
        .expect(200);

      expect(renameRes.body.provider.tokenConfigured).toBe(true);
      expect(renameRes.body.provider.maskedToken).toBe('••••1234');

      // 4. Update baseUrl without losing credentials
      const reurlRes = await request(app.getHttpServer())
        .patch(`/api/v1/admin/providers/${provId}`)
        .set('Cookie', [
          `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
          `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
        ])
        .set('X-CSRF-Token', csrfCookie)
        .send({ baseUrl: mockBaseUrl })
        .expect(200);

      expect(reurlRes.body.provider.tokenConfigured).toBe(true);

      // 5 & 6. Fetch catalog after save and after simulated reload
      const cat1 = await request(app.getHttpServer())
        .get(`/api/v1/admin/providers/${provId}/catalog`)
        .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
        .expect(200);
      expect(cat1.body.products).toHaveLength(1);
      expect(cat1.body.products[0].externalId).toBe('901');

      // 7a. Invalid token (HTTP 401 from provider)
      mode = 'invalid_token';
      const invRes = await request(app.getHttpServer())
        .get(`/api/v1/admin/providers/${provId}/catalog`)
        .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
        .expect(401);
      expect(invRes.body.message).toContain('فشل التحقق');

      // 7b. HTTP 200 with status: ERROR (sanitized without leaking token)
      mode = 'status_error';
      const err200Res = await request(app.getHttpServer())
        .get(`/api/v1/admin/providers/${provId}/catalog`)
        .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
        .expect(422);
      expect(err200Res.body.message).toContain('[REDACTED]');
      expect(err200Res.body.message).not.toContain('secret_token_abc_1234');

      // 10. Empty catalog response
      mode = 'empty';
      const emptyRes = await request(app.getHttpServer())
        .get(`/api/v1/admin/providers/${provId}/catalog`)
        .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
        .expect(200);
      expect(emptyRes.body.products).toEqual([]);

      // 8. Provider without token
      const noTokRes = await request(app.getHttpServer())
        .post('/api/v1/admin/providers')
        .set('Cookie', [
          `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
          `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
        ])
        .set('X-CSRF-Token', csrfCookie)
        .send({
          name: 'No Token Provider',
          code: 'NO_TOKEN_PROV',
          integrationType: 'api',
          adapterType: 'technorex_compatible',
          baseUrl: mockBaseUrl,
        })
        .expect(201);

      const noTokCat = await request(app.getHttpServer())
        .get(`/api/v1/admin/providers/${noTokRes.body.provider.id}/catalog`)
        .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
        .expect(400);
      expect(noTokCat.body.message).toContain('API Token');

      // 9. Connection failure (closed server)
      await new Promise<void>((resolve) => {
        mockServer.close(() => resolve());
      });
      const connFailRes = await request(app.getHttpServer())
        .get(`/api/v1/admin/providers/${provId}/catalog`)
        .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
        .expect(502);
      expect(connFailRes.body.message).toContain('تعذر الاتصال بخادم المزود');
    } finally {
      if (mockServer.listening) {
        await new Promise<void>((resolve) => {
          mockServer.close(() => resolve());
        });
      }
    }
  });
});
