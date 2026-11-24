import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminsModule } from '../admins/admins.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { AuthModule } from '../auth/auth.module';
import {
  ProductProviderMapping,
  ProductProviderMappingSchema,
} from '../providers/schemas/product-provider-mapping.schema';
import {
  ServiceProvider,
  ServiceProviderSchema,
} from '../providers/schemas/service-provider.schema';
import {
  StoreProduct,
  StoreProductSchema,
} from '../providers/schemas/store-product.schema';
import { RolesModule } from '../roles/roles.module';
import {
  StoreSection,
  StoreSectionSchema,
} from './schemas/store-section.schema';
import { PublicStoreController } from './public-store.controller';
import { StoreImagesController } from './store-images.controller';
import { StoreProductsController } from './store-products.controller';
import { StoreSectionsController } from './store-sections.controller';
import { StoreService } from './store.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: StoreSection.name, schema: StoreSectionSchema },
      { name: StoreProduct.name, schema: StoreProductSchema },
      { name: ServiceProvider.name, schema: ServiceProviderSchema },
      {
        name: ProductProviderMapping.name,
        schema: ProductProviderMappingSchema,
      },
    ]),
    AdminsModule,
    RolesModule,
    AuthModule,
    AuditLogsModule,
  ],
  controllers: [
    PublicStoreController,
    StoreImagesController,
    StoreSectionsController,
    StoreProductsController,
  ],
  providers: [StoreService],
  exports: [StoreService],
})
export class StoreModule {}
