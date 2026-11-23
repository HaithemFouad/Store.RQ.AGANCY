import {
  BadRequestException,
  Body,
  Controller,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiConsumes,
  ApiCookieAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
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
import { StoreService } from './store.service';

@ApiTags('Admin Store Images')
@ApiCookieAuth()
@UseGuards(AdminJwtGuard, CsrfGuard, PermissionsGuard)
@Controller('admin/store/images')
export class StoreImagesController {
  constructor(private readonly storeService: StoreService) {}

  @Post()
  @RequirePermissions('content:store:manage')
  @ApiOperation({
    summary:
      'Upload and optimize a store product or section image (WebP thumb 300px + full 1000px)',
  })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB max
        files: 1,
      },
    }),
  )
  async uploadImage(
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
    @Query('kind') queryKind?: string,
    @Body('kind') bodyKind?: string,
  ) {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('يرجى إرفاق ملف صورة صالح (حقل file).');
    }

    const rawKind = (queryKind || bodyKind || '').trim().toLowerCase();
    if (rawKind !== 'product' && rawKind !== 'section') {
      throw new BadRequestException(
        'يجب تحديد نوع الصورة (kind = product أو section).',
      );
    }

    const reqMeta = extractRequestMeta(req);
    return this.storeService.uploadStoreImage(rawKind, file.buffer, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  }
}
