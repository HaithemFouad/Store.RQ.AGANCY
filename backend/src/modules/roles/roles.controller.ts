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
import { ALL_ADMIN_PERMISSION_IDS } from '../../common/constants/rbac.constants';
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
  CreateRoleDto,
  UpdateRoleDto,
  UpdateRoleStatusDto,
} from './dto/role.dto';
import { RolesService } from './roles.service';

@ApiTags('Admin Roles & Permissions')
@ApiCookieAuth()
@UseGuards(AdminJwtGuard, CsrfGuard, PermissionsGuard)
@Controller('admin/roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @RequirePermissions('sub:admin:roles', 'content:admin:view')
  @ApiOperation({ summary: 'List all admin roles' })
  async list() {
    const roles = await this.rolesService.listRoles();
    return { roles };
  }

  @Get('permissions')
  @RequirePermissions('sub:admin:roles', 'content:admin:view')
  @ApiOperation({ summary: 'List all canonical RBAC permission IDs' })
  listPermissions() {
    return { permissionIds: [...ALL_ADMIN_PERMISSION_IDS] };
  }

  @Get(':id')
  @RequirePermissions('sub:admin:roles', 'content:admin:view')
  @ApiOperation({ summary: 'Get a single role by ID' })
  async getById(@Param('id') id: string) {
    const role = await this.rolesService.getRoleById(id);
    return { role };
  }

  @Post()
  @RequirePermissions('content:admin:manage')
  @ApiOperation({ summary: 'Create a new admin role' })
  async create(
    @Body() dto: CreateRoleDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    const role = await this.rolesService.createRole(dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
    return { role };
  }

  @Patch(':id')
  @RequirePermissions('content:admin:manage')
  @ApiOperation({ summary: 'Update an admin role and its permissions' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateRoleDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    const role = await this.rolesService.updateRole(id, dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
    return { role };
  }

  @Patch(':id/status')
  @RequirePermissions('content:admin:manage')
  @ApiOperation({ summary: 'Update role active/inactive/suspended status' })
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateRoleStatusDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    const role = await this.rolesService.updateRoleStatus(id, dto.status, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
    return { role };
  }

  @Delete(':id')
  @RequirePermissions('content:admin:manage')
  @ApiOperation({ summary: 'Delete an admin role' })
  async remove(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    return this.rolesService.deleteRole(id, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  }
}
