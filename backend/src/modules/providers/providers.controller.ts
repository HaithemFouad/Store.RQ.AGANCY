import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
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
import {
  AddProviderProductToStoreDto,
  CreateProviderDto,
  PreviewProviderProductImportDto,
  UpdateProfitMarginDto,
  UpdateProviderCredentialsDto,
  UpdateProviderDto,
  UpdateProviderSyncSettingsDto,
  UpsertProviderMappingDto,
} from './dto/provider.dto';
import { ProviderAdminOpsService } from './provider-admin-ops.service';
import { ProviderCatalogSyncService } from './provider-catalog-sync.service';
import { ProvidersService } from './providers.service';

@ApiTags('Admin Providers')
@ApiCookieAuth()
@UseGuards(AdminJwtGuard, CsrfGuard, PermissionsGuard)
@Controller('admin/providers')
export class ProvidersController {
  constructor(
    private readonly providersService: ProvidersService,
    private readonly catalogSyncService: ProviderCatalogSyncService,
    private readonly adminOpsService: ProviderAdminOpsService,
  ) {}

  @Get()
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'List all configured service providers (masked secrets)' })
  async list() {
    const providers = await this.providersService.listProviders();
    return { providers };
  }

  @Get('adapters')
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'List dynamically registered provider adapter types' })
  listAdapters() {
    const adapters = this.providersService.getRegisteredAdapters();
    return { adapters };
  }

  @Get('store-products')
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'List store products linked to providers with profit margins' })
  async listStoreProducts(@Query('providerId') providerId?: string) {
    const products =
      await this.catalogSyncService.listStoreProducts(providerId);
    return { products };
  }

  @Post('store-products/:productId/validate-purchase')
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'Validate whether a linked store product is available for purchase' })
  async validateStoreProductPurchase(@Param('productId') productId: string) {
    const product =
      await this.catalogSyncService.assertProductAvailableForPurchase(
        productId,
      );
    return { available: true, productId: product._id.toString() };
  }

  @Patch('mappings/:mappingId/margin')
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'Update profit margin % and recalculate selling price immediately' })
  async updateMappingProfitMargin(
    @Param('mappingId') mappingId: string,
    @Body() dto: UpdateProfitMarginDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.catalogSyncService.updateMappingProfitMargin(
      mappingId,
      dto.profitMarginPct,
      admin,
      extractRequestMeta(req),
    );
  }

  @Get('change-history')
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'List price & availability change history across providers' })
  async getAllChangeHistory(
    @Query('providerId') providerId?: string,
    @Query('changeType') changeType?: string,
  ) {
    const history = await this.catalogSyncService.getChangeHistory({
      providerId,
      changeType,
    });
    return { history };
  }

  @Get(':id')
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'Get a single service provider by ID (masked secrets)' })
  async getOne(@Param('id') id: string) {
    const provider = await this.providersService.getProviderById(id);
    return { provider };
  }

  @Post()
  @RequirePermissions('content:providers:view', 'content:providers:keys')
  @ApiOperation({ summary: 'Create a new service provider with encrypted credentials' })
  async create(
    @Body() dto: CreateProviderDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const provider = await this.providersService.createProvider(
      dto,
      admin,
      extractRequestMeta(req),
    );
    return { provider };
  }

  @Patch(':id')
  @RequirePermissions('content:providers:view', 'content:providers:keys')
  @ApiOperation({ summary: 'Update service provider configuration' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateProviderDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const provider = await this.providersService.updateProvider(
      id,
      dto,
      admin,
      extractRequestMeta(req),
    );
    return { provider };
  }

  @Put(':id/credentials')
  @RequirePermissions('content:providers:keys')
  @ApiOperation({ summary: 'Rotate or update encrypted provider API credentials' })
  async updateCredentials(
    @Param('id') id: string,
    @Body() dto: UpdateProviderCredentialsDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const credentials = await this.providersService.updateCredentials(
      id,
      dto,
      admin,
      extractRequestMeta(req),
    );
    return { credentials };
  }

  @Get(':id/mappings')
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'List product-provider mappings for a provider' })
  async listMappings(@Param('id') id: string) {
    const mappings = await this.providersService.listMappingsByProvider(id);
    return { mappings };
  }

  @Put(':id/mappings')
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'Create or update a product-provider mapping' })
  async upsertMapping(
    @Param('id') id: string,
    @Body() dto: UpsertProviderMappingDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const mapping = await this.providersService.upsertMapping(
      id,
      dto,
      admin,
      extractRequestMeta(req),
    );
    return { mapping };
  }

  @Post(':id/check-connection')
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'Test live connection & credentials against provider API' })
  async checkConnection(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.providersService.checkProviderConnection(
      id,
      admin,
      extractRequestMeta(req),
    );
  }

  @Get(':id/balance')
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'Fetch live balance from provider API' })
  async getBalance(@Param('id') id: string) {
    const res = await this.providersService.fetchProviderBalance(id);
    return { balance: res.balance, currency: res.currency };
  }

  @Get(':id/catalog')
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'Fetch live product catalog from provider API' })
  async getCatalog(@Param('id') id: string) {
    const products = await this.providersService.fetchProviderCatalog(id);
    return { products };
  }

  @Get(':id/catalog/cached')
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'Read cached categories and products from DB without calling external provider' })
  async getCachedCatalog(@Param('id') id: string) {
    return this.catalogSyncService.getCachedCatalog(id);
  }

  @Post(':id/catalog/fetch')
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'Fetch full catalog from provider and cache categories & products in DB' })
  async fetchAndCacheCatalog(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.catalogSyncService.fetchAndCacheFullCatalog(
      id,
      admin,
      extractRequestMeta(req),
    );
  }

  @Get(':id/catalog/:categoryId')
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'Fetch provider category details/products' })
  async getCategoryCatalog(
    @Param('id') id: string,
    @Param('categoryId') categoryId: string,
  ) {
    const products = await this.providersService.fetchProviderCatalog(
      id,
      categoryId,
    );
    return { products };
  }

  @Post(':id/preview-import')
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'Preview provider product import pricing without saving' })
  async previewImport(
    @Param('id') id: string,
    @Body() dto: PreviewProviderProductImportDto,
  ) {
    return this.catalogSyncService.previewProviderProductImport(id, dto);
  }

  @Post(':id/catalog/add-to-store')
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'Add cached provider product to store with independent profit margin %' })
  async addCatalogProductToStore(
    @Param('id') id: string,
    @Body() dto: AddProviderProductToStoreDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.catalogSyncService.addProviderProductToStore(
      id,
      dto,
      admin,
      extractRequestMeta(req),
    );
  }

  @Post(':id/sync')
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'Manually sync prices and availability for a provider' })
  async manualSync(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.catalogSyncService.syncProviderPricesAndAvailability(
      id,
      'manual',
      admin,
      extractRequestMeta(req),
    );
  }

  @Patch(':id/sync-settings')
  @RequirePermissions('content:providers:view', 'content:providers:keys')
  @ApiOperation({ summary: 'Enable or disable automatic 24h sync for a provider' })
  async updateSyncSettings(
    @Param('id') id: string,
    @Body() dto: UpdateProviderSyncSettingsDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.catalogSyncService.updateSyncSettings(
      id,
      dto.autoSyncEnabled,
      admin,
      extractRequestMeta(req),
    );
  }

  @Get(':id/change-history')
  @RequirePermissions('sub:providers:list', 'content:providers:view')
  @ApiOperation({ summary: 'List price & availability change history for a provider' })
  async getProviderChangeHistory(
    @Param('id') id: string,
    @Query('changeType') changeType?: string,
  ) {
    const history = await this.catalogSyncService.getChangeHistory({
      providerId: id,
      changeType,
    });
    return { history };
  }

  @Get(':id/webhook-config')
  @RequirePermissions('content:providers:view')
  @ApiOperation({ summary: 'Get provider webhook URL & masked secret' })
  async getWebhookConfig(
    @Param('id') id: string,
    @Query('reveal') reveal?: string,
    @Req() req?: Request,
  ) {
    const proto =
      (req?.headers['x-forwarded-proto'] as string) || req?.protocol || 'http';
    const host =
      (req?.headers['x-forwarded-host'] as string) ||
      req?.get('host') ||
      'localhost:4000';
    return this.adminOpsService.getWebhookConfig(
      id,
      reveal === '1' || reveal === 'true',
      `${proto}://${host}`,
    );
  }

  @Post(':id/webhook/regenerate-secret')
  @RequirePermissions('content:providers:keys')
  @ApiOperation({ summary: 'Regenerate provider webhook secret' })
  async regenerateWebhookSecret(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.adminOpsService.regenerateWebhookSecret(
      id,
      admin,
      extractRequestMeta(req),
    );
  }

  @Post(':id/webhook/test')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @RequirePermissions('content:providers:edit')
  @ApiOperation({ summary: 'Send a self-test webhook to the provider endpoint' })
  async sendTestWebhook(@Param('id') id: string, @Req() req: Request) {
    const proto =
      (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
    const host =
      (req.headers['x-forwarded-host'] as string) ||
      req.get('host') ||
      'localhost:4000';
    return this.adminOpsService.sendTestWebhook(id, `${proto}://${host}`);
  }

  @Get(':id/webhook-events')
  @RequirePermissions('content:providers:view')
  @ApiOperation({ summary: 'List latest received webhook events for a provider' })
  async listWebhookEvents(@Param('id') id: string) {
    return this.adminOpsService.listWebhookEvents(id);
  }

  @Post(':id/compatibility-test')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @RequirePermissions('content:providers:view')
  @ApiOperation({ summary: 'Run profile, products, and check compatibility tests' })
  async runCompatibilityTest(@Param('id') id: string) {
    return this.adminOpsService.runCompatibilityTest(id);
  }

  @Delete(':id')
  @RequirePermissions('content:providers:keys')
  @ApiOperation({ summary: 'Delete a service provider and its encrypted credentials' })
  async remove(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    return this.providersService.deleteProvider(
      id,
      admin,
      extractRequestMeta(req),
    );
  }
}
