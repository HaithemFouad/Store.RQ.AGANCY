import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { memoryStorage } from 'multer';
import {
  type AuthenticatedAdminContext,
  CurrentAdmin,
} from '../../common/decorators/current-admin.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { AdminJwtGuard } from '../../common/guards/admin-jwt.guard';
import { CsrfGuard } from '../../common/guards/csrf.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { extractRequestMeta } from '../../common/utils/request-meta.util';
import { BannersService } from './banners.service';
import {
  CreateBannerDto,
  ReorderBannersDto,
  ToggleBannerActiveDto,
  UpdateBannerDto,
} from './dto/banner.dto';

@ApiTags('Public Storefront Banners')
@Controller('store/banners')
export class PublicBannersController {
  constructor(private readonly bannersService: BannersService) {}

  @Get()
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  @ApiOperation({
    summary: 'List active homepage banners sorted by order (public fields only)',
  })
  async listPublic() {
    const banners = await this.bannersService.listPublicBanners();
    return { banners };
  }
}

@ApiTags('Admin Store Banners')
@ApiCookieAuth()
@UseGuards(AdminJwtGuard, CsrfGuard, PermissionsGuard)
@Controller('admin/banners')
export class AdminBannersController {
  constructor(private readonly bannersService: BannersService) {}

  @Get()
  @RequirePermissions('content:store:view')
  @ApiOperation({ summary: 'List all homepage banners for admin management' })
  async listAdmin() {
    const banners = await this.bannersService.listAdminBanners();
    return { banners };
  }

  @Post()
  @RequirePermissions('content:store:manage')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'desktopImage', maxCount: 1 },
        { name: 'mobileImage', maxCount: 1 },
      ],
      {
        storage: memoryStorage(),
        limits: { fileSize: 8 * 1024 * 1024, files: 2 },
      },
    ),
  )
  @ApiOperation({ summary: 'Create a new homepage banner via multipart upload' })
  async create(
    @Body() dto: CreateBannerDto,
    @UploadedFiles()
    files: {
      desktopImage?: Express.Multer.File[];
      mobileImage?: Express.Multer.File[];
    },
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const meta = extractRequestMeta(req);
    const banner = await this.bannersService.createBanner(dto, files || {}, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { banner };
  }

  @Patch('reorder')
  @RequirePermissions('content:store:manage')
  @ApiOperation({ summary: 'Reorder homepage banners' })
  async reorder(
    @Body() dto: ReorderBannersDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const meta = extractRequestMeta(req);
    const banners = await this.bannersService.reorderBanners(dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { banners };
  }

  @Patch(':id')
  @RequirePermissions('content:store:manage')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'desktopImage', maxCount: 1 },
        { name: 'mobileImage', maxCount: 1 },
      ],
      {
        storage: memoryStorage(),
        limits: { fileSize: 8 * 1024 * 1024, files: 2 },
      },
    ),
  )
  @ApiOperation({ summary: 'Update an existing homepage banner' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateBannerDto,
    @UploadedFiles()
    files: {
      desktopImage?: Express.Multer.File[];
      mobileImage?: Express.Multer.File[];
    },
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const meta = extractRequestMeta(req);
    const banner = await this.bannersService.updateBanner(id, dto, files || {}, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { banner };
  }

  @Patch(':id/active')
  @RequirePermissions('content:store:manage')
  @ApiOperation({ summary: 'Toggle homepage banner active status' })
  async toggleActive(
    @Param('id') id: string,
    @Body() dto: ToggleBannerActiveDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const meta = extractRequestMeta(req);
    const banner = await this.bannersService.toggleBannerActive(id, dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { banner };
  }

  @Delete(':id')
  @RequirePermissions('content:store:manage')
  @ApiOperation({ summary: 'Delete a homepage banner and its stored image files' })
  async remove(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const meta = extractRequestMeta(req);
    return this.bannersService.deleteBanner(id, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }
}
