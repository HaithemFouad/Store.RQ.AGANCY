import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  type AuthenticatedAdminContext,
  CurrentAdmin,
} from '../../common/decorators/current-admin.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { AdminJwtGuard } from '../../common/guards/admin-jwt.guard';
import { CsrfGuard } from '../../common/guards/csrf.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { extractRequestMeta } from '../../common/utils/request-meta.util';
import {
  BulkUpdateProductStatusDto,
  CreateStoreProductDto,
  UpdateProductStatusDto,
  UpdateStoreProductDto,
} from './dto/store.dto';
import { StoreService } from './store.service';

@ApiTags('Admin Store Products')
@ApiCookieAuth()
@UseGuards(AdminJwtGuard, CsrfGuard, PermissionsGuard)
@Controller('admin/products')
export class StoreProductsController {
  constructor(private readonly storeService: StoreService) {}

  @Get()
  @RequirePermissions('content:store:view')
  @ApiOperation({ summary: 'List store products (optionally filtered by sectionId)' })
  async list(@Query('sectionId') sectionId?: string) {
    const products = await this.storeService.listProducts(sectionId);
    return { products };
  }

  @Get(':id')
  @RequirePermissions('content:store:view')
  @ApiOperation({ summary: 'Get a single store product by ID' })
  async getById(@Param('id') id: string) {
    const product = await this.storeService.getProductById(id);
    return { product };
  }

  @Post()
  @RequirePermissions('content:store:manage')
  @ApiOperation({ summary: 'Create a new store product' })
  async create(
    @Body() dto: CreateStoreProductDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    const product = await this.storeService.createProduct(dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
    return { product };
  }

  @Post('bulk-status')
  @RequirePermissions('content:store:manage')
  @ApiOperation({ summary: 'Bulk activate or deactivate store products' })
  async bulkStatus(
    @Body() dto: BulkUpdateProductStatusDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    return this.storeService.bulkUpdateProductStatus(dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  }

  @Patch(':id')
  @RequirePermissions('content:store:manage')
  @ApiOperation({ summary: 'Update a store product' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateStoreProductDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    const product = await this.storeService.updateProduct(id, dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
    return { product };
  }

  @Patch(':id/status')
  @RequirePermissions('content:store:manage')
  @ApiOperation({ summary: 'Toggle active status of a store product' })
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateProductStatusDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    const product = await this.storeService.updateProductStatus(id, dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
    return { product };
  }

  @Delete(':id')
  @RequirePermissions('content:store:manage')
  @ApiOperation({ summary: 'Delete or archive a store product' })
  async remove(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    return this.storeService.deleteOrArchiveProduct(id, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  }
}
