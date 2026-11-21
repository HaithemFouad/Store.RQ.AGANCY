import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminsModule } from '../admins/admins.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { AuthModule } from '../auth/auth.module';
import { RolesModule } from '../roles/roles.module';
import { BrandOneCardAdapter } from './adapters/brand-one-card.adapter';
import {
  CustomRestAdapter,
  SmmV2Adapter,
  Top1StoreAdapter,
} from './adapters/generic-rest.adapter';
import { ManualProviderAdapter } from './adapters/manual.adapter';
import { ProviderAdapterRegistry } from './adapters/provider-adapter.registry';
import { CredentialsService } from './credentials.service';
import { ProviderCatalogSyncService } from './provider-catalog-sync.service';
import { ProviderSyncScheduler } from './provider-sync.scheduler';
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
    ]),
    AuthModule,
    AdminsModule,
    RolesModule,
    AuditLogsModule,
  ],
  controllers: [ProvidersController],
  providers: [
    CredentialsService,
    BrandOneCardAdapter,
    Top1StoreAdapter,
    SmmV2Adapter,
    CustomRestAdapter,
    ManualProviderAdapter,
    ProviderAdapterRegistry,
    ProvidersService,
    ProviderCatalogSyncService,
    ProviderSyncScheduler,
  ],
  exports: [
    CredentialsService,
    ProviderAdapterRegistry,
    ProvidersService,
    ProviderCatalogSyncService,
    MongooseModule,
  ],
})
export class ProvidersModule {}
