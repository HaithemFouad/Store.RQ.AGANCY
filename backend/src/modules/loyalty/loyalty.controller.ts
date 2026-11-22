import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { AdminJwtGuard } from '../../common/guards/admin-jwt.guard';
import { CsrfGuard } from '../../common/guards/csrf.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import {
  CreateLoyaltyTierDto,
  CreateRewardCampaignDto,
  UpdateLoyaltyTierDto,
  UpdateRewardCampaignDto,
} from './dto/loyalty.dto';
import { LoyaltyService } from './loyalty.service';

@ApiTags('Admin Loyalty')
@ApiCookieAuth()
@UseGuards(AdminJwtGuard, CsrfGuard, PermissionsGuard)
@RequirePermissions('sub:customers:levels')
@Controller('admin/loyalty')
export class AdminLoyaltyController {
  constructor(private readonly loyaltyService: LoyaltyService) {}

  /* ───────────────────────── Tiers ───────────────────────── */

  @Get('tiers')
  @ApiOperation({ summary: 'List all loyalty tiers sorted by minSpendingUsd' })
  async listTiers() {
    const tiers = await this.loyaltyService.listTiers();
    return { tiers };
  }

  @Post('tiers')
  @ApiOperation({ summary: 'Create a new loyalty tier' })
  async createTier(@Body() dto: CreateLoyaltyTierDto) {
    const tier = await this.loyaltyService.createTier(dto);
    return { tier };
  }

  @Patch('tiers/:id')
  @ApiOperation({ summary: 'Update a loyalty tier' })
  async updateTier(
    @Param('id') id: string,
    @Body() dto: UpdateLoyaltyTierDto,
  ) {
    const tier = await this.loyaltyService.updateTier(id, dto);
    return { tier };
  }

  @Delete('tiers/:id')
  @ApiOperation({ summary: 'Delete a loyalty tier' })
  async deleteTier(@Param('id') id: string) {
    return this.loyaltyService.deleteTier(id);
  }

  /* ───────────────────────── Campaigns ───────────────────────── */

  @Get('campaigns')
  @ApiOperation({ summary: 'List all reward campaigns (newest first)' })
  async listCampaigns() {
    const campaigns = await this.loyaltyService.listCampaigns();
    return { campaigns };
  }

  @Post('campaigns')
  @ApiOperation({ summary: 'Create a new reward campaign' })
  async createCampaign(@Body() dto: CreateRewardCampaignDto) {
    const campaign = await this.loyaltyService.createCampaign(dto);
    return { campaign };
  }

  @Patch('campaigns/:id')
  @ApiOperation({ summary: 'Update or toggle a reward campaign' })
  async updateCampaign(
    @Param('id') id: string,
    @Body() dto: UpdateRewardCampaignDto,
  ) {
    const campaign = await this.loyaltyService.updateCampaign(id, dto);
    return { campaign };
  }

  @Delete('campaigns/:id')
  @ApiOperation({ summary: 'Delete a reward campaign' })
  async deleteCampaign(@Param('id') id: string) {
    return this.loyaltyService.deleteCampaign(id);
  }
}
