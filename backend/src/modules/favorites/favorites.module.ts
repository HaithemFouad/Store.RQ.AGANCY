import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import {
  StoreProduct,
  StoreProductSchema,
} from '../providers/schemas/store-product.schema';
import {
  StoreSection,
  StoreSectionSchema,
} from '../store/schemas/store-section.schema';
import { FavoritesController } from './favorites.controller';
import { FavoritesService } from './favorites.service';
import {
  CustomerFavorite,
  CustomerFavoriteSchema,
} from './schemas/customer-favorite.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: CustomerFavorite.name, schema: CustomerFavoriteSchema },
      { name: StoreProduct.name, schema: StoreProductSchema },
      { name: StoreSection.name, schema: StoreSectionSchema },
    ]),
    JwtModule.register({}),
  ],
  controllers: [FavoritesController],
  providers: [FavoritesService],
  exports: [FavoritesService],
})
export class FavoritesModule {}
