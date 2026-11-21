import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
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
  CreateStoreSectionDto,
  ReorderStoreSectionsDto,
  UpdateStoreSectionDto,
} from './dto/store.dto';
import { StoreService } from './store.service';

@ApiTags('Admin Store Sections')
@ApiCookieAuth()
@UseGuards(AdminJwtGuard, CsrfGuard, PermissionsGuard)
@Controller('admin/store/sections')
export class StoreSectionsController {
  constructor(private readonly storeService: StoreService) {}

  @Get()
  @RequirePermissions('content:store:view')
  @ApiOperation({ summary: 'List all store sections' })
  async list() {
    const sections = await this.storeService.listSections();
    return { sections };
  }

  @Get(':id')
  @RequirePermissions('content:store:view')
  @ApiOperation({ summary: 'Get a single store section by ID' })
  async getById(@Param('id') id: string) {
    const section = await this.storeService.getSectionById(id);
    return { section };
  }

  @Post()
  @RequirePermissions('content:store:manage')
  @ApiOperation({ summary: 'Create a store section' })
  async create(
    @Body() dto: CreateStoreSectionDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    const section = await this.storeService.createSection(dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
    return { section };
  }

  @Post('reorder')
  @RequirePermissions('content:store:manage')
  @ApiOperation({ summary: 'Reorder store sections' })
  async reorder(
    @Body() dto: ReorderStoreSectionsDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    const sections = await this.storeService.reorderSections(dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
    return { sections };
  }

  @Patch(':id')
  @RequirePermissions('content:store:manage')
  @ApiOperation({ summary: 'Update a store section' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateStoreSectionDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    const section = await this.storeService.updateSection(id, dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
    return { section };
  }

  @Delete(':id')
  @RequirePermissions('content:store:manage')
  @ApiOperation({ summary: 'Delete or archive a store section' })
  async remove(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    return this.storeService.deleteOrArchiveSection(id, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  }
}
