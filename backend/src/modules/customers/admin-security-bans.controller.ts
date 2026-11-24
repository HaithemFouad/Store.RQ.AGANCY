import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import {
  type AuthenticatedAdminContext,
  CurrentAdmin,
} from '../../common/decorators/current-admin.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { AdminJwtGuard } from '../../common/guards/admin-jwt.guard';
import { CsrfGuard } from '../../common/guards/csrf.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { SecurityBanService } from '../../common/security/security-ban.service';
import { SecurityEventsService } from '../../common/security/security-events.service';

@ApiTags('Admin Security Bans & Events')
@ApiCookieAuth('rq_admin_access')
@Controller('admin/security-bans')
@UseGuards(AdminJwtGuard, PermissionsGuard, CsrfGuard)
export class AdminSecurityBansController {
  constructor(
    private readonly securityBanService: SecurityBanService,
    private readonly securityEventsService: SecurityEventsService,
  ) {}

  @Get()
  @RequirePermissions('sub:customers:list', 'content:customers:view')
  async listBans() {
    const bans = await this.securityBanService.listBannedCustomers();
    return { bans };
  }

  @Get('events')
  @RequirePermissions('sub:customers:list', 'content:customers:view')
  async listEvents(
    @Query('severity') severity?: string,
    @Query('userId') userId?: string,
    @Query('ip') ip?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const events = await this.securityEventsService.listEvents({
      severity,
      userId,
      ip,
      from,
      to,
    });
    return { events };
  }

  @Get('ip-blocks')
  @RequirePermissions('sub:customers:list', 'content:customers:view')
  async listIpBlocks() {
    const blocks = await this.securityEventsService.listIpBlocks();
    return { blocks };
  }

  @Post('ip-blocks/:ip/unblock')
  @RequirePermissions('content:customers:ban')
  async unblockIp(
    @Param('ip') ip: string,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
  ) {
    await this.securityEventsService.unblockIp(ip, {
      id: admin.id,
      email: admin.email,
    });
    return { ok: true };
  }

  @Post(':customerId/unlock')
  @RequirePermissions('content:customers:ban')
  async unlockCustomer(
    @Param('customerId') customerId: string,
    @Body() body: { reason?: string },
    @CurrentAdmin() admin: AuthenticatedAdminContext,
  ) {
    const updated = await this.securityEventsService.unlockCustomer(
      customerId,
      body?.reason || '',
      { id: admin.id, email: admin.email },
    );
    if (!updated) {
      throw new NotFoundException('العميل غير موجود.');
    }
    return { ok: true };
  }

  @Post(':customerId/suspend')
  @RequirePermissions('content:customers:ban')
  async suspendCustomer(
    @Param('customerId') customerId: string,
    @Body() body: { reason?: string },
    @CurrentAdmin() admin: AuthenticatedAdminContext,
  ) {
    const updated = await this.securityEventsService.suspendCustomer(
      customerId,
      body?.reason || 'تعليق إداري أمني',
      { id: admin.id, email: admin.email },
    );
    if (!updated) {
      throw new NotFoundException('العميل غير موجود.');
    }
    return { ok: true };
  }

  @Post(':customerId/terminate-sessions')
  @RequirePermissions('content:customers:ban')
  async terminateSessions(
    @Param('customerId') customerId: string,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
  ) {
    const res = await this.securityEventsService.terminateSessionsAdmin(
      customerId,
      { id: admin.id, email: admin.email },
    );
    if (!res) {
      throw new NotFoundException('العميل غير موجود.');
    }
    return res;
  }

  @Post(':customerId/permanent')
  @RequirePermissions('content:customers:ban')
  async permanentBan(@Param('customerId') customerId: string) {
    const updated = await this.securityBanService.permanentBan(customerId);
    if (!updated) {
      throw new NotFoundException('العميل غير موجود.');
    }
    return { ok: true };
  }

  @Post(':customerId/unban')
  @RequirePermissions('content:customers:ban')
  async unban(@Param('customerId') customerId: string) {
    const updated = await this.securityBanService.unban(customerId);
    if (!updated) {
      throw new NotFoundException('العميل غير موجود.');
    }
    return { ok: true };
  }
}
