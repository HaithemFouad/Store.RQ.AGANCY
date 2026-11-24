import type { Request, Response } from 'express';
import { extname } from 'node:path';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  SAFE_TEXT_DEFAULTS,
  SAFE_TEXT_ERROR_MSG,
  isValidSafeText,
} from '../../common/validation/safe-input.constants';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  type AuthenticatedAdminContext,
  CurrentAdmin,
} from '../../common/decorators/current-admin.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { AdminJwtGuard } from '../../common/guards/admin-jwt.guard';
import { CsrfGuard } from '../../common/guards/csrf.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { extractRequestMeta } from '../../common/utils/request-meta.util';
import { Optional } from '@nestjs/common';
import { CustomersFinanceService } from './customers-finance.service';
import { OrderFulfillmentService } from './order-fulfillment.service';
import {
  AddOrderNoteDto,
  CreateDepositDto,
  CreateOrderDto,
  FreezeWalletDto,
  ReviewDepositDto,
  TransitionOrderDto,
  WalletAdjustmentDto,
} from './dto/customers.dto';

@ApiTags('Admin Finance & Orders (Customer Single Source)')
@ApiCookieAuth()
@UseGuards(AdminJwtGuard, CsrfGuard, PermissionsGuard)
@Controller('admin')
export class AdminFinanceBridgeController {
  constructor(
    private readonly financeService: CustomersFinanceService,
    @Optional() private readonly fulfillmentService?: OrderFulfillmentService,
  ) {}

  // ---------------- WALLETS ----------------
  @Get('wallets')
  @RequirePermissions('sub:deposits:wallets', 'content:deposits:view')
  async listWallets() {
    return this.financeService.listWallets();
  }

  @Get('wallets/:customerId')
  @RequirePermissions('sub:deposits:wallets', 'content:deposits:view')
  async getWalletDetail(@Param('customerId') customerId: string) {
    return this.financeService.getWalletDetail(customerId);
  }

  @Post('wallets/:customerId/credit')
  @RequirePermissions('content:deposits:adjust')
  async creditWallet(
    @Param('customerId') customerId: string,
    @Body() dto: WalletAdjustmentDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.financeService.creditCustomerWallet(
      customerId,
      dto,
      admin,
      extractRequestMeta(req),
    );
  }

  @Post('wallets/:customerId/debit')
  @RequirePermissions('content:deposits:adjust')
  async debitWallet(
    @Param('customerId') customerId: string,
    @Body() dto: WalletAdjustmentDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.financeService.debitCustomerWallet(
      customerId,
      dto,
      admin,
      extractRequestMeta(req),
    );
  }

  @Patch('wallets/:customerId/freeze')
  @RequirePermissions('content:deposits:adjust')
  async freezeWallet(
    @Param('customerId') customerId: string,
    @Body() dto: FreezeWalletDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.financeService.toggleFreezeWallet(
      customerId,
      dto.freeze,
      admin,
      extractRequestMeta(req),
    );
  }

  // ---------------- DEPOSITS ----------------
  @Get('deposits')
  @RequirePermissions('sub:deposits:requests', 'content:deposits:view')
  async listDeposits(
    @Query('search') search?: string,
    @Query('q') q?: string,
    @Query('status') status?: string,
  ) {
    const rawSearch = (search ?? q ?? '').trim();
    if (
      rawSearch &&
      !isValidSafeText(rawSearch, {
        allow: '#',
        maxLength: SAFE_TEXT_DEFAULTS.searchMax,
      })
    ) {
      throw new BadRequestException(SAFE_TEXT_ERROR_MSG);
    }
    let deposits = await this.financeService.listDeposits(undefined, rawSearch);
    const cleanStatus = status?.trim().toLowerCase();
    if (cleanStatus && cleanStatus !== 'all') {
      deposits = deposits.filter((d) => d.status === cleanStatus);
    }
    return { deposits };
  }

  @Get('deposits/:id/receipt')
  @RequirePermissions('sub:deposits:requests', 'content:deposits:view')
  async getDepositReceipt(@Param('id') id: string, @Res() res: Response) {
    const filePath = await this.financeService.getDepositReceiptFilePath(id);
    const ext = extname(filePath).toLowerCase();
    const contentType =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : ext === '.pdf'
            ? 'application/pdf'
            : 'image/jpeg';
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');
    return res.sendFile(filePath);
  }

  @Get('deposits/:id')
  @RequirePermissions('sub:deposits:requests', 'content:deposits:view')
  async getDeposit(@Param('id') id: string) {
    const deposit = await this.financeService.getDepositById(id);
    return { deposit };
  }

  @Post('deposits/:id/recheck-ocr')
  @RequirePermissions('sub:deposits:requests', 'content:deposits:view')
  async recheckDepositOcr(@Param('id') id: string) {
    const deposit = await this.financeService.recheckDepositOcr(id);
    return { deposit };
  }

  @Post('deposits')
  @RequirePermissions('content:deposits:approve')
  async createDeposit(
    @Body() dto: CreateDepositDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.financeService.createDeposit(
      dto,
      admin,
      extractRequestMeta(req),
    );
  }

  @Post('deposits/:id/approve')
  @RequirePermissions('content:deposits:approve')
  async approveDeposit(
    @Param('id') id: string,
    @Body() dto: ReviewDepositDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.financeService.approveDeposit(
      id,
      dto,
      admin,
      extractRequestMeta(req),
    );
  }

  @Post('deposits/:id/reject')
  @RequirePermissions('content:deposits:approve')
  async rejectDeposit(
    @Param('id') id: string,
    @Body() dto: ReviewDepositDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.financeService.rejectDeposit(
      id,
      dto,
      admin,
      extractRequestMeta(req),
    );
  }

  // ---------------- ORDERS ----------------
  @Get('orders')
  @RequirePermissions('sub:orders:all', 'content:orders:view')
  async listOrders() {
    return this.financeService.listOrders();
  }

  @Get('orders/:id')
  @RequirePermissions('sub:orders:all', 'content:orders:view')
  async getOrder(@Param('id') id: string) {
    const order = await this.financeService.getOrderById(id);
    return { order };
  }

  @Post('orders')
  @RequirePermissions('content:orders:view', 'content:orders:dispatch')
  async createOrder(
    @Body() dto: CreateOrderDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.financeService.createOrder(
      dto,
      admin,
      extractRequestMeta(req),
    );
  }

  @Patch('orders/:id/transition')
  @RequirePermissions('content:orders:dispatch', 'content:orders:refund')
  async transitionOrder(
    @Param('id') id: string,
    @Body() dto: TransitionOrderDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.financeService.transitionOrder(
      id,
      dto.status,
      dto.note,
      admin,
      extractRequestMeta(req),
    );
  }

  @Post('orders/:id/sync-now')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @RequirePermissions('content:orders:dispatch', 'content:orders:view')
  async syncOrderNow(@Param('id') id: string) {
    const order = await this.fulfillmentService?.syncOrderNow(id);
    return {
      ok: Boolean(order),
      status: order?.status ?? null,
      providerStatus: order?.providerStatus ?? null,
      lastSyncAt: order?.lastSyncAt ?? null,
    };
  }

  @Post('orders/:id/notes')
  @RequirePermissions('content:orders:view')
  async addOrderNote(
    @Param('id') id: string,
    @Body() dto: AddOrderNoteDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
  ) {
    return this.financeService.addOrderNote(id, dto.note, admin);
  }

  // ---------------- DASHBOARD OVERVIEW ----------------
  @Get('dashboard/overview')
  @RequirePermissions('sub:overview:kpis', 'content:overview:view')
  async getDashboardOverview() {
    return this.financeService.getDashboardOverview();
  }
}
