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
import { CustomersFinanceService } from './customers-finance.service';
import { CustomersService } from './customers.service';
import {
  AddCustomerNoteDto,
  AddCustomerRestrictionDto,
  CreateCustomerDto,
  FreezeWalletDto,
  ReviewKycDto,
  SaveSegmentDto,
  UpdateCustomerApiSettingsDto,
  UpdateCustomerDto,
  UpdateCustomerRoleTierDto,
  UpdateCustomerStatusDto,
  UpdateCustomerWholesaleDto,
  WalletAdjustmentDto,
} from './dto/customers.dto';

@ApiTags('Admin Customers')
@ApiCookieAuth()
@UseGuards(AdminJwtGuard, CsrfGuard, PermissionsGuard)
@Controller('admin/customers')
export class CustomersController {
  constructor(
    private readonly customersService: CustomersService,
    private readonly financeService: CustomersFinanceService,
  ) {}

  @Get()
  @RequirePermissions('sub:customers:all', 'content:customers:view')
  @ApiOperation({ summary: 'List customers with search, filters, sorting, pagination & KPIs' })
  async list(
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('role') role?: string,
    @Query('tier') tier?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortDir') sortDir?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.customersService.listCustomers({
      search,
      status,
      role,
      tier,
      sortBy,
      sortDir,
      page,
      limit,
    });
  }

  @Get('segments')
  @RequirePermissions('sub:customers:all', 'content:customers:view')
  async listSegments() {
    const segments = await this.customersService.listSegments();
    return { segments };
  }

  @Post('segments')
  @RequirePermissions('content:customers:view', 'sub:customers:levels')
  async saveSegment(@Body() dto: SaveSegmentDto) {
    return this.customersService.saveSegment(dto);
  }

  @Delete('segments/:segmentId')
  @RequirePermissions('content:customers:view', 'sub:customers:levels')
  async deleteSegment(@Param('segmentId') segmentId: string) {
    return this.customersService.deleteSegment(segmentId);
  }

  @Get('kyc')
  @RequirePermissions('sub:customers:kyc', 'content:customers:view')
  async listKyc() {
    const requests = await this.customersService.listKycRequests();
    return { requests };
  }

  @Patch('kyc/:kycId')
  @RequirePermissions('content:customers:kyc_action')
  async reviewKyc(
    @Param('kycId') kycId: string,
    @Body() dto: ReviewKycDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.customersService.reviewKycRequest(
      kycId,
      dto,
      admin,
      extractRequestMeta(req),
    );
  }

  @Get(':id')
  @RequirePermissions('sub:customers:detail', 'content:customers:view')
  @ApiOperation({ summary: 'Get customer profile with wallet, orders, deposits & transactions' })
  async getOne(@Param('id') id: string) {
    return this.customersService.getCustomerDetail(id);
  }

  @Post()
  @RequirePermissions('content:customers:view', 'sub:customers:all')
  @ApiOperation({ summary: 'Create a customer and initialize wallet atomically' })
  async create(
    @Body() dto: CreateCustomerDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.customersService.createCustomer(
      dto,
      admin,
      extractRequestMeta(req),
    );
  }

  @Patch(':id')
  @RequirePermissions('content:customers:view', 'sub:customers:detail')
  @ApiOperation({ summary: 'Update customer basic profile fields' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateCustomerDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.customersService.updateCustomer(
      id,
      dto,
      admin,
      extractRequestMeta(req),
    );
  }

  @Patch(':id/status')
  @RequirePermissions('content:customers:ban')
  @ApiOperation({ summary: 'Change customer account status (active/restricted/suspended/banned)' })
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateCustomerStatusDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.customersService.updateCustomerStatus(
      id,
      dto,
      admin,
      extractRequestMeta(req),
    );
  }

  @Patch(':id/role-tier')
  @RequirePermissions('sub:customers:levels', 'content:customers:view')
  async updateRoleTier(
    @Param('id') id: string,
    @Body() dto: UpdateCustomerRoleTierDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.customersService.updateRoleAndTier(
      id,
      dto,
      admin,
      extractRequestMeta(req),
    );
  }

  @Patch(':id/wholesale')
  @RequirePermissions('sub:customers:levels', 'content:customers:view')
  async updateWholesale(
    @Param('id') id: string,
    @Body() dto: UpdateCustomerWholesaleDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.customersService.updateWholesaleAndSegments(
      id,
      dto,
      admin,
      extractRequestMeta(req),
    );
  }

  @Patch(':id/api-settings')
  @RequirePermissions('content:customers:view', 'sub:customers:detail')
  async updateApiSettings(
    @Param('id') id: string,
    @Body() dto: UpdateCustomerApiSettingsDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.customersService.updateApiSettings(
      id,
      dto,
      admin,
      extractRequestMeta(req),
    );
  }

  @Post(':id/api-token/regenerate')
  @RequirePermissions('content:customers:view', 'sub:customers:detail')
  async regenerateApiToken(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.customersService.regenerateApiToken(
      id,
      admin,
      extractRequestMeta(req),
    );
  }

  @Post(':id/notes')
  @RequirePermissions('sub:customers:detail', 'content:customers:view')
  async addNote(
    @Param('id') id: string,
    @Body() dto: AddCustomerNoteDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
  ) {
    return this.customersService.addNote(id, dto.content, admin);
  }

  @Delete(':id/notes/:noteId')
  @RequirePermissions('sub:customers:detail', 'content:customers:view')
  async deleteNote(
    @Param('id') id: string,
    @Param('noteId') noteId: string,
  ) {
    return this.customersService.deleteNote(id, noteId);
  }

  @Post(':id/restrictions')
  @RequirePermissions('content:customers:ban')
  async addRestriction(
    @Param('id') id: string,
    @Body() dto: AddCustomerRestrictionDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.customersService.addRestriction(
      id,
      dto.type,
      dto.reason,
      admin,
      extractRequestMeta(req),
    );
  }

  @Patch(':id/restrictions/:restrictionId')
  @RequirePermissions('content:customers:ban')
  async toggleRestriction(
    @Param('id') id: string,
    @Param('restrictionId') restrictionId: string,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.customersService.toggleRestriction(
      id,
      restrictionId,
      admin,
      extractRequestMeta(req),
    );
  }

  @Get(':id/wallet')
  @RequirePermissions('sub:customers:detail', 'sub:deposits:wallets')
  async getWallet(@Param('id') id: string) {
    return this.financeService.getWalletDetail(id);
  }

  @Post(':id/wallet/credit')
  @RequirePermissions('content:deposits:adjust')
  async creditWallet(
    @Param('id') id: string,
    @Body() dto: WalletAdjustmentDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.financeService.creditCustomerWallet(
      id,
      dto,
      admin,
      extractRequestMeta(req),
    );
  }

  @Post(':id/wallet/debit')
  @RequirePermissions('content:deposits:adjust')
  async debitWallet(
    @Param('id') id: string,
    @Body() dto: WalletAdjustmentDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.financeService.debitCustomerWallet(
      id,
      dto,
      admin,
      extractRequestMeta(req),
    );
  }

  @Patch(':id/wallet/freeze')
  @RequirePermissions('content:deposits:adjust')
  async freezeWallet(
    @Param('id') id: string,
    @Body() dto: FreezeWalletDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.financeService.toggleFreezeWallet(
      id,
      dto.freeze,
      admin,
      extractRequestMeta(req),
    );
  }

  @Get(':id/transactions')
  @RequirePermissions('sub:customers:detail', 'sub:deposits:wallets')
  async getTransactions(@Param('id') id: string) {
    const detail = await this.financeService.getWalletDetail(id);
    return { transactions: detail.transactions };
  }

  @Get(':id/deposits')
  @RequirePermissions('sub:customers:detail', 'sub:deposits:requests')
  async getDeposits(@Param('id') id: string) {
    const customer = await this.customersService.resolveCustomer(id);
    const deposits = await this.financeService.listDeposits(customer._id);
    return { deposits };
  }

  @Get(':id/orders')
  @RequirePermissions('sub:customers:detail', 'sub:orders:all')
  async getOrders(@Param('id') id: string) {
    const customer = await this.customersService.resolveCustomer(id);
    return this.financeService.listOrders(customer._id);
  }
}
