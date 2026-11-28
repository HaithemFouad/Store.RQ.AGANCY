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
import { AdminsService } from './admins.service';
import {
  CreateAdminDto,
  UpdateAdminDto,
  UpdateAdminStatusDto,
} from './dto/admin.dto';

@ApiTags('Admin Users')
@ApiCookieAuth()
@UseGuards(AdminJwtGuard, CsrfGuard, PermissionsGuard)
@Controller('admin/users')
export class AdminsController {
  constructor(private readonly adminsService: AdminsService) {}

  @Get()
  @RequirePermissions('sub:admin:users', 'content:admin:view')
  @ApiOperation({ summary: 'List all admin user accounts' })
  async list() {
    const users = await this.adminsService.listAdmins();
    return { users };
  }

  @Get(':id')
  @RequirePermissions('sub:admin:users', 'content:admin:view')
  @ApiOperation({ summary: 'Get single admin user account by ID' })
  async getById(@Param('id') id: string) {
    const user = await this.adminsService.getAdminById(id);
    return { user };
  }

  @Post()
  @RequirePermissions('content:admin:manage')
  @ApiOperation({ summary: 'Create a new admin user account' })
  async create(
    @Body() dto: CreateAdminDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    const user = await this.adminsService.createAdminAccount(dto, admin, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
    return { user };
  }

  @Patch(':id')
  @RequirePermissions('content:admin:manage')
  @ApiOperation({ summary: 'Update an admin user account' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    const user = await this.adminsService.updateAdminAccount(id, dto, admin, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
    return { user };
  }

  @Patch(':id/status')
  @RequirePermissions('content:admin:manage')
  @ApiOperation({ summary: 'Update admin user active/inactive/suspended status' })
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateAdminStatusDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    const user = await this.adminsService.updateAdminStatus(
      id,
      dto.status,
      admin,
      {
        actorId: admin.id,
        actorEmail: admin.email,
        ipAddress: reqMeta.ipAddress,
        userAgent: reqMeta.userAgent,
      },
    );
    return { user };
  }

  @Delete(':id')
  @RequirePermissions('content:admin:manage')
  @ApiOperation({ summary: 'Delete an admin user account' })
  async remove(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    return this.adminsService.deleteAdminAccount(id, admin, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  }
}
