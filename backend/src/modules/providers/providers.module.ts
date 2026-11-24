import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminsModule } from '../admins/admins.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { AuthModule } from '../auth/auth.module';
import { CustomersModule } from '../customers/customers.module';
import { RolesModule } from '../roles/roles.module';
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
import { ProviderAdminOpsService } from './provider-admin-ops.service';
import { ProviderCatalogSyncService } from './provider-catalog-sync.service';
import { ProviderSyncScheduler } from './provider-sync.scheduler';
import { ProviderWebhooksController } from './provider-webhooks.controller';
import { ProvidersController } from './providers.controller';
import { ProvidersService } from './providers.service';
import {
  ProductChangeHistory,
  ProductChangeHistorySchema,
} from './schemas/product-change-history.schema';
import {
  ProductProviderMapping,
  ProductProviderMappingSchema,
} from './schemas/product-provider-mapping.schema';
import {
  ProviderCategory,
  ProviderCategorySchema,
} from './schemas/provider-category.schema';
import {
  ProviderCredential,
  ProviderCredentialSchema,
} from './schemas/provider-credential.schema';
import {
  ProviderProduct,
  ProviderProductSchema,
} from './schemas/provider-product.schema';
import {
  ServiceProvider,
  ServiceProviderSchema,
} from './schemas/service-provider.schema';
import {
  StoreProduct,
  StoreProductSchema,
} from './schemas/store-product.schema';
import {
  WebhookEvent,
  WebhookEventSchema,
} from './schemas/webhook-event.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ServiceProvider.name, schema: ServiceProviderSchema },
      { name: ProviderCredential.name, schema: ProviderCredentialSchema },
      {
        name: ProductProviderMapping.name,
        schema: ProductProviderMappingSchema,
      },
      { name: ProviderCategory.name, schema: ProviderCategorySchema },
      { name: ProviderProduct.name, schema: ProviderProductSchema },
      { name: StoreProduct.name, schema: StoreProductSchema },
      { name: ProductChangeHistory.name, schema: ProductChangeHistorySchema },
      { name: WebhookEvent.name, schema: WebhookEventSchema },
    ]),
    AuthModule,
    AdminsModule,
    RolesModule,
    AuditLogsModule,
    forwardRef(() => CustomersModule),
  ],
  controllers: [ProvidersController, ProviderWebhooksController],
  providers: [
    CredentialsService,
    ClientApiV1Adapter,
    BrandOneCardAdapter,
    Top1StoreAdapter,
    SmmV2Adapter,
    CustomRestAdapter,
    ManualProviderAdapter,
    ProviderAdapterRegistry,
    ProvidersService,
    ProviderAdminOpsService,
    ProviderCatalogSyncService,
    ProviderSyncScheduler,
  ],
  exports: [
    CredentialsService,
    ProviderAdapterRegistry,
    ProvidersService,
    ProviderAdminOpsService,
    ProviderCatalogSyncService,
    MongooseModule,
  ],
})
export class ProvidersModule {}
