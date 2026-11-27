import { InternalServerErrorException } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import {
  MongooseModule,
  getConnectionToken,
  getModelToken,
} from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { existsSync } from 'fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose, { Model } from 'mongoose';
import { validateEnv } from '../../config/env.validation';
import {
  decryptApiToken,
  encryptApiToken,
} from '../../common/utils/token-crypto.util';
import { BrandOneCardAdapter } from './adapters/brand-one-card.adapter';
import { ClientApiV1Adapter } from './adapters/client-api-v1.adapter';
import {
  CustomRestAdapter,
  SmmV2Adapter,
  Top1StoreAdapter,
} from './adapters/generic-rest.adapter';
import { ManualProviderAdapter } from './adapters/manual.adapter';
import { ProviderAdapterRegistry } from './adapters/provider-adapter.registry';
import { CredentialsService } from './credentials.service';
import {
  runLinkProvidersMigration,
  validateMigrationKeys,
} from './migrations/link-providers.migration';
import { ProviderAdminOpsService } from './provider-admin-ops.service';
import {
  ProviderCredential,
  ProviderCredentialSchema,
  type ProviderCredentialDocument,
} from './schemas/provider-credential.schema';
import {
  ServiceProvider,
  ServiceProviderSchema,
  type ServiceProviderDocument,
} from './schemas/service-provider.schema';
import {
  StoreProduct,
  StoreProductSchema,
  type StoreProductDocument,
} from './schemas/store-product.schema';
import {
  WebhookEvent,
  WebhookEventSchema,
} from './schemas/webhook-event.schema';

const CREDENTIAL_KEY =
  'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const WEBHOOK_KEY =
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
const OTHER_KEY =
  'cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc';

describe('Provider Encryption Keys, Admin Ops & Migration Safety', () => {
  let mongod: MongoMemoryServer;
  let providerModel: Model<ServiceProviderDocument>;
  let credentialModel: Model<ProviderCredentialDocument>;
  let storeProductModel: Model<StoreProductDocument>;
  let credentialsService: CredentialsService;
  let adminOpsService: ProviderAdminOpsService;
  let testConnection: mongoose.Connection;
  let moduleRef: import('@nestjs/testing').TestingModule;

  beforeAll(async () => {
    const localMongod =
      'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe';
    const systemBinary =
      process.env.MONGOMS_SYSTEM_BINARY ||
      (existsSync(localMongod) ? localMongod : undefined);
    mongod = await MongoMemoryServer.create(
      systemBinary ? { binary: { systemBinary } } : undefined,
    );

    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
              security: {
                providerEncryptionKey: CREDENTIAL_KEY,
                providerTokenEncryptionKey: WEBHOOK_KEY,
              },
              PROVIDER_ENCRYPTION_KEY: CREDENTIAL_KEY,
              PROVIDER_TOKEN_ENCRYPTION_KEY: WEBHOOK_KEY,
            }),
          ],
        }),
        MongooseModule.forRoot(mongod.getUri()),
        MongooseModule.forFeature([
          { name: ServiceProvider.name, schema: ServiceProviderSchema },
          { name: ProviderCredential.name, schema: ProviderCredentialSchema },
          { name: StoreProduct.name, schema: StoreProductSchema },
          { name: WebhookEvent.name, schema: WebhookEventSchema },
        ]),
      ],
      providers: [
        ClientApiV1Adapter,
        BrandOneCardAdapter,
        Top1StoreAdapter,
        SmmV2Adapter,
        CustomRestAdapter,
        ManualProviderAdapter,
        ProviderAdapterRegistry,
        CredentialsService,
        ProviderAdminOpsService,
      ],
    }).compile();

    providerModel = moduleRef.get(getModelToken(ServiceProvider.name));
    credentialModel = moduleRef.get(getModelToken(ProviderCredential.name));
    storeProductModel = moduleRef.get(getModelToken(StoreProduct.name));
    credentialsService = moduleRef.get(CredentialsService);
    adminOpsService = moduleRef.get(ProviderAdminOpsService);
    testConnection = moduleRef.get(getConnectionToken());
  }, 60_000);

  afterAll(async () => {
    await moduleRef?.close();
    await mongoose.disconnect();
    await mongod?.stop();
  });

  beforeEach(async () => {
    await Promise.all([
      providerModel.deleteMany({}),
      credentialModel.deleteMany({}),
      storeProductModel.deleteMany({}),
    ]);
  });

  it('encrypts ProviderCredential with PROVIDER_ENCRYPTION_KEY and webhookSecret with PROVIDER_TOKEN_ENCRYPTION_KEY', async () => {
    await runLinkProvidersMigration({
      apply: true,
      connection: testConnection,
      env: {
        PROVIDER_ENCRYPTION_KEY: CREDENTIAL_KEY,
        PROVIDER_TOKEN_ENCRYPTION_KEY: WEBHOOK_KEY,
        TOP1STORE_API_TOKEN: 'top1-live-token-123456',
      },
    });

    const provider = await providerModel
      .findOne({ slug: 'top1store' })
      .select('+webhookSecret')
      .exec();
    expect(provider).toBeTruthy();
    expect(provider!.webhookSecret).toBeTruthy();

    // webhookSecret must decrypt with WEBHOOK_KEY and NOT CREDENTIAL_KEY
    expect(decryptApiToken(provider!.webhookSecret, WEBHOOK_KEY)).toBeTruthy();
    expect(decryptApiToken(provider!.webhookSecret, CREDENTIAL_KEY)).toBeNull();

    // ProviderCredential must decrypt via CredentialsService (which uses PROVIDER_ENCRYPTION_KEY)
    const cred = await credentialModel
      .findOne({ providerId: provider!._id })
      .select('+encryptedPayload +iv +authTag')
      .exec();
    expect(cred).toBeTruthy();

    const decrypted = credentialsService.decryptSecrets({
      encryptedPayload: cred!.encryptedPayload,
      iv: cred!.iv,
      authTag: cred!.authTag,
    });
    expect(decrypted.apiToken).toBe('top1-live-token-123456');

    const serviceDecrypted =
      await credentialsService.getDecryptedCredentialsInternal(provider!._id);
    expect(serviceDecrypted?.apiToken).toBe('top1-live-token-123456');
  });

  it('does NOT replace webhookSecret when decryption fails and throws InternalServerErrorException', async () => {
    const encryptedWithWrongKey = encryptApiToken('original-secret-abc', OTHER_KEY);
    const provider = await providerModel.create({
      name: 'TestProvider',
      code: 'TEST_PROV',
      slug: 'test-prov',
      baseUrl: 'https://api.test.local',
      integrationType: 'api',
      adapterType: 'top1store',
      adapterKey: 'client-api-v1',
      status: 'active',
      webhookEnabled: true,
      webhookSecret: encryptedWithWrongKey,
    });

    await expect(
      adminOpsService.getWebhookConfig(
        provider._id.toString(),
        false,
        'https://api.example.com',
      ),
    ).rejects.toThrow(InternalServerErrorException);

    // Stored encrypted secret must remain completely untouched
    const reloaded = await providerModel
      .findById(provider._id)
      .select('+webhookSecret')
      .exec();
    expect(reloaded?.webhookSecret).toBe(encryptedWithWrongKey);

    // Explicit regeneration still works via regenerateWebhookSecret
    const regen = await adminOpsService.regenerateWebhookSecret(
      provider._id.toString(),
      { id: 'admin-1', email: 'admin@test.local', role: 'super_admin' } as any,
      { ipAddress: '127.0.0.1', userAgent: 'jest' },
    );
    expect(regen.ok).toBe(true);

    const cfgAfterRegen = await adminOpsService.getWebhookConfig(
      provider._id.toString(),
      true,
      'https://api.example.com',
    );
    expect(cfgAfterRegen.webhookUrl).toContain('/test-prov/');
  });

  it('fails migration early if keys are missing or invalid without writing to DB', async () => {
    expect(() =>
      validateMigrationKeys({
        JWT_SECRET: 'super-secret-jwt-fallback-that-must-not-work',
      }),
    ).toThrow(/PROVIDER_ENCRYPTION_KEY/);

    expect(() =>
      validateMigrationKeys({
        PROVIDER_ENCRYPTION_KEY: 'too-short',
        PROVIDER_TOKEN_ENCRYPTION_KEY: WEBHOOK_KEY,
      }),
    ).toThrow(/PROVIDER_ENCRYPTION_KEY/);

    expect(() =>
      validateMigrationKeys({
        PROVIDER_ENCRYPTION_KEY: CREDENTIAL_KEY,
        JWT_SECRET: 'super-secret-jwt-fallback-that-must-not-work',
      }),
    ).toThrow(/PROVIDER_TOKEN_ENCRYPTION_KEY/);

    await expect(
      runLinkProvidersMigration({
        apply: true,
        connection: testConnection,
        env: {
          PROVIDER_ENCRYPTION_KEY: CREDENTIAL_KEY,
          // Missing PROVIDER_TOKEN_ENCRYPTION_KEY
        },
      }),
    ).rejects.toThrow(/PROVIDER_TOKEN_ENCRYPTION_KEY/);

    expect(await providerModel.countDocuments({})).toBe(0);
    expect(await credentialModel.countDocuments({})).toBe(0);
  });

  it('makes zero database modifications in DRY_RUN mode', async () => {
    const legacyProvider = await providerModel.create({
      name: 'LegacyProvider',
      code: 'LEGACY_PROV',
      baseUrl: 'https://api.legacy.local',
      integrationType: 'api',
      adapterType: 'top1store',
      status: 'active',
    });

    const unlinkedProduct = await storeProductModel.create({
      name: 'Unlinked API Product',
      slug: 'unlinked-api-product',
      sectionId: new mongoose.Types.ObjectId(),
      fulfillment: 'api',
      providerId: null,
      sellPrice: 100,
    });

    await runLinkProvidersMigration({
      apply: false,
      connection: testConnection,
      env: {
        PROVIDER_ENCRYPTION_KEY: CREDENTIAL_KEY,
        PROVIDER_TOKEN_ENCRYPTION_KEY: WEBHOOK_KEY,
        TOP1STORE_API_TOKEN: 'dry-run-token',
      },
    });

    // No new providers or credentials created
    expect(await providerModel.countDocuments({})).toBe(1);
    expect(await credentialModel.countDocuments({})).toBe(0);

    // Legacy provider remains unmodified
    const reloadedLegacy = await providerModel
      .findById(legacyProvider._id)
      .select('+webhookSecret')
      .exec();
    expect(reloadedLegacy?.slug).toBeUndefined();
    expect(reloadedLegacy?.webhookSecret).toBeUndefined();

    // Unlinked product remains unlinked
    const reloadedProduct = await storeProductModel
      .findById(unlinkedProduct._id)
      .exec();
    expect(reloadedProduct?.providerId).toBeNull();
  });

  it('requires PROVIDER_TOKEN_ENCRYPTION_KEY in production while keeping dev/test compatible', () => {
    const baseEnv = {
      MONGODB_URI: 'mongodb://127.0.0.1:27017/test',
      JWT_ACCESS_SECRET: 'a'.repeat(32),
      PROVIDER_ENCRYPTION_KEY: CREDENTIAL_KEY,
    };

    // Missing in production -> throws
    expect(() =>
      validateEnv({
        ...baseEnv,
        NODE_ENV: 'production',
      }),
    ).toThrow(/PROVIDER_TOKEN_ENCRYPTION_KEY/);

    // Invalid in production -> throws
    expect(() =>
      validateEnv({
        ...baseEnv,
        NODE_ENV: 'production',
        PROVIDER_TOKEN_ENCRYPTION_KEY: 'weak-key',
      }),
    ).toThrow(/PROVIDER_TOKEN_ENCRYPTION_KEY/);

    // Valid in production -> passes
    expect(() =>
      validateEnv({
        ...baseEnv,
        NODE_ENV: 'production',
        PROVIDER_TOKEN_ENCRYPTION_KEY: WEBHOOK_KEY,
        CORS_ORIGINS: 'https://store.rqagency.com',
      }),
    ).not.toThrow();

    // Optional in development/test -> passes when omitted
    expect(() =>
      validateEnv({
        ...baseEnv,
        NODE_ENV: 'development',
      }),
    ).not.toThrow();
    expect(() =>
      validateEnv({
        ...baseEnv,
        NODE_ENV: 'test',
      }),
    ).not.toThrow();
  });
});
