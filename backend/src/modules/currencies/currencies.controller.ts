import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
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
import { CUSTOMER_ACCESS_COOKIE } from '../customer-auth/customer-auth.service';
import { CbeRateSource } from './cbe-rate-source.service';
import { CurrenciesService } from './currencies.service';
import {
  CreateStoreCurrencyDto,
  PreviewCurrencyConversionDto,
  ReorderStoreCurrenciesDto,
  ToggleStoreCurrencyActiveDto,
  UpdateCustomerCurrencyPreferenceDto,
  UpdateStoreCurrencyDto,
  UpdateStoreCurrencyRateDto,
} from './dto/currency.dto';

@ApiTags('Public Store Currencies')
@Controller('store/currencies')
export class PublicCurrenciesController {
  constructor(private readonly currenciesService: CurrenciesService) {}

  @Get()
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  @ApiOperation({
    summary:
      'List active display currencies and the store base currency (public fields only)',
  })
  async listPublicCurrencies() {
    return this.currenciesService.listPublicCurrencies();
  }
}

@ApiTags('Admin Store Currencies')
@ApiCookieAuth()
@UseGuards(AdminJwtGuard, CsrfGuard, PermissionsGuard)
@Controller('admin/currencies')
export class AdminCurrenciesController {
  constructor(
    private readonly currenciesService: CurrenciesService,
    private readonly cbeRateSource: CbeRateSource,
  ) {}

  @Get('usd-egp-reference')
  @RequirePermissions(
    'sub:store:currencies',
    'sub:store:products',
    'content:store:view',
  )
  @ApiOperation({
    summary:
      'Get daily Central Bank of Egypt USD/EGP reference rate for display only',
  })
  async getUsdEgpReference() {
    return this.cbeRateSource.getReferenceRate();
  }

  @Post('usd-egp-reference/refresh')
  @Throttle({ default: { limit: 1, ttl: 60000 } })
  @RequirePermissions(
    'sub:store:currencies',
    'sub:store:products',
    'content:store:view',
  )
  @ApiOperation({
    summary: 'Trigger immediate refresh of CBE USD/EGP reference rate (rate-limited 1/min)',
  })
  async refreshUsdEgpReference() {
    return this.cbeRateSource.refreshIfNewerDate();
  }

  @Post('usd-egp-reference/manual')
  @RequirePermissions(
    'sub:store:currencies',
    'sub:store:products',
    'content:store:view',
  )
  @ApiOperation({
    summary: 'Manually set fallback CBE USD/EGP reference rate (source: manual)',
  })
  async setManualUsdEgpReference(
    @Body() dto: { rate: string | number; rateDate: string; rateType?: string },
  ) {
    return this.cbeRateSource.setManualReferenceRate(dto);
  }

  @Get()
  @RequirePermissions('sub:store:currencies')
  @ApiOperation({
    summary:
      'List store currency settings, ISO catalogue, configured currencies, and rate history',
  })
  async list() {
    return this.currenciesService.listAdminCurrencies();
  }

  @Patch('store-rate')
  @RequirePermissions('sub:store:currencies')
  @ApiOperation({
    summary:
      'Set or update the store base currency (EGP) rate per 1 USD (required before activating extra currencies)',
  })
  async updateStoreRate(
    @Body() dto: UpdateStoreCurrencyRateDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    return this.currenciesService.updateStoreCurrencyRate(dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  }

  @Post()
  @RequirePermissions('sub:store:currencies')
  @ApiOperation({
    summary: 'Add a currency from the built-in ISO 4217 catalogue',
  })
  async create(
    @Body() dto: CreateStoreCurrencyDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    return this.currenciesService.addCurrency(dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  }

  @Post('preview-convert')
  @RequirePermissions('sub:store:currencies')
  @ApiOperation({
    summary: 'Preview conversion from store currency to a configured currency',
  })
  async previewConvert(@Body() dto: PreviewCurrencyConversionDto) {
    return this.currenciesService.previewConvert(dto);
  }

  @Patch('reorder')
  @RequirePermissions('sub:store:currencies')
  @ApiOperation({ summary: 'Reorder display currencies' })
  async reorder(
    @Body() dto: ReorderStoreCurrenciesDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    return this.currenciesService.reorderCurrencies(dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  }

  @Patch(':code')
  @RequirePermissions('sub:store:currencies')
  @ApiOperation({
    summary:
      'Update currency ratePerUsd or decimals (rejects >30% change without confirmLargeChange=true)',
  })
  async update(
    @Param('code') code: string,
    @Body() dto: UpdateStoreCurrencyDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    return this.currenciesService.updateCurrency(code, dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  }

  @Patch(':code/active')
  @RequirePermissions('sub:store:currencies')
  @ApiOperation({
    summary: 'Enable or disable a display currency (never hard-deleted)',
  })
  async toggleActive(
    @Param('code') code: string,
    @Body() dto: ToggleStoreCurrencyActiveDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    return this.currenciesService.toggleCurrencyActive(code, dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  }
}

@ApiTags('Customer Currency Preferences')
@Controller('auth/preferences')
export class CustomerCurrencyPreferencesController {
  constructor(
    private readonly currenciesService: CurrenciesService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private extractCustomerId(req: Request): string {
    const token = req.cookies?.[CUSTOMER_ACCESS_COOKIE] as string | undefined;
    if (!token) {
      throw new UnauthorizedException('يرجى تسجيل الدخول للمتابعة.');
    }

    let payload: { sub?: string; type?: string };
    try {
      payload = this.jwtService.verify<{ sub?: string; type?: string }>(token, {
        secret: this.configService.get<string>('jwt.accessSecret'),
      });
    } catch {
      throw new UnauthorizedException('انتهت صلاحية الجلسة، يرجى تسجيل الدخول.');
    }

    if (payload.type !== 'customer' || !payload.sub) {
      throw new UnauthorizedException('جلسة غير صالحة.');
    }

    return payload.sub;
  }

  @Get()
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({
    summary:
      'Get logged-in customer currency preference (treats disabled secondary currency as null)',
  })
  async getPreferences(@Req() req: Request) {
    const customerId = this.extractCustomerId(req);
    return this.currenciesService.getCustomerCurrencyPreference(customerId);
  }

  @Patch()
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({
    summary:
      'Set or clear logged-in customer secondary display currency (must be active and != store base currency)',
  })
  async updatePreferences(
    @Req() req: Request,
    @Body() dto: UpdateCustomerCurrencyPreferenceDto,
  ) {
    const customerId = this.extractCustomerId(req);
    return this.currenciesService.updateCustomerCurrencyPreference(
      customerId,
      dto,
    );
  }
}
