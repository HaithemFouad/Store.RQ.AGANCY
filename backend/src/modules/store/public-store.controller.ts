import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  PublicProductSearchQueryDto,
  PublicProductsQueryDto,
} from './dto/store.dto';
import { StoreService } from './store.service';

@ApiTags('Public Storefront')
@Controller('store')
export class PublicStoreController {
  constructor(private readonly storeService: StoreService) {}

  @Get('sections')
  @ApiOperation({
    summary: 'List active non-archived store sections for the public homepage',
  })
  async listActiveSections() {
    const sections = await this.storeService.listPublicSections();
    return { sections };
  }

  @Get('sections/:slugOrId')
  @ApiOperation({
    summary:
      'Resolve a public store section by canonical slug, previousSlugs, or legacy ObjectId',
  })
  async getSectionBySlugOrId(@Param('slugOrId') slugOrId: string) {
    return this.storeService.getPublicSectionBySlugOrId(slugOrId);
  }

  @Get('products')
  @ApiOperation({
    summary:
      'List active non-archived store products with cursor-based pagination (default 20, max 50)',
  })
  async listProducts(@Query() query: PublicProductsQueryDto) {
    return this.storeService.listPublicProducts(query);
  }

  @Get('products/search')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({
    summary: 'Search active store products (minimum 2 characters, limited results)',
  })
  async searchProducts(@Query() query: PublicProductSearchQueryDto) {
    return this.storeService.searchPublicProducts(query);
  }

  @Get('products/:id')
  @ApiOperation({
    summary: 'Get a single active store product by ID (public fields only)',
  })
  async getProductById(@Param('id') id: string) {
    const product = await this.storeService.getPublicProductById(id);
    return { product };
  }
}
