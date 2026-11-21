import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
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
import {
  CreatePaymentMethodDto,
  DeletePaymentMethodImageDto,
  ReorderPaymentMethodsDto,
  TogglePaymentMethodStatusDto,
  UpdatePaymentMethodDto,
} from './dto/payment-method.dto';
import { PAYMENT_METHOD_IMAGE_MAX_BYTES } from './payment-method-image.util';
import { PaymentMethodsService } from './payment-methods.service';

@ApiTags('Admin Payment Methods')
@ApiCookieAuth()
@UseGuards(AdminJwtGuard, CsrfGuard, PermissionsGuard)
@Controller('admin/payment-methods')
export class AdminPaymentMethodsController {
  constructor(private readonly paymentMethodsService: PaymentMethodsService) {}

  @Get()
  @RequirePermissions('content:pm:view')
  @ApiOperation({ summary: 'List all payment methods for admin' })
  async list(@Query('includeArchived') includeArchived?: string) {
    const methods = await this.paymentMethodsService.listAdmin(
      includeArchived === 'true',
    );
    return { methods };
  }

  @Get('image/:imageKey')
  @RequirePermissions('content:pm:view')
  @ApiOperation({ summary: 'Serve private payment method image for admin' })
  async getImage(
    @Param('imageKey') imageKey: string,
    @Res() res: Response,
  ) {
    const { buffer, mimeType } =
      await this.paymentMethodsService.readPrivateImage(imageKey);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.send(buffer);
  }

  @Get(':id')
  @RequirePermissions('content:pm:view')
  @ApiOperation({ summary: 'Get single payment method by ID' })
  async getById(@Param('id') id: string) {
    const method = await this.paymentMethodsService.getAdminById(id);
    return { method };
  }

  @Post()
  @RequirePermissions('content:pm:manage')
  @ApiOperation({ summary: 'Create a new payment method' })
  async create(
    @Body() dto: CreatePaymentMethodDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    const method = await this.paymentMethodsService.create(dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
    return { method };
  }

  @Post('reorder')
  @RequirePermissions('content:pm:manage')
  @ApiOperation({ summary: 'Reorder payment methods' })
  async reorder(
    @Body() dto: ReorderPaymentMethodsDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    const methods = await this.paymentMethodsService.reorder(dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
    return { methods };
  }

  @Post('upload-image')
  @RequirePermissions('content:pm:manage')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: PAYMENT_METHOD_IMAGE_MAX_BYTES },
    }),
  )
  @ApiOperation({
    summary:
      'Upload payment method image (validates magic bytes, strips EXIF, stores privately)',
  })
  async uploadImage(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('previousImageKey') previousImageKey: string | undefined,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('يرجى إرفاق ملف صورة صالح.');
    }
    const reqMeta = extractRequestMeta(req);
    return this.paymentMethodsService.uploadImage(
      file.buffer,
      previousImageKey,
      {
        actorId: admin.id,
        actorEmail: admin.email,
        ipAddress: reqMeta.ipAddress,
        userAgent: reqMeta.userAgent,
      },
    );
  }

  @Delete('image')
  @RequirePermissions('content:pm:manage')
  @ApiOperation({ summary: 'Delete private payment method image' })
  async deleteImage(
    @Body() dto: DeletePaymentMethodImageDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    return this.paymentMethodsService.deleteImage(dto.imageKey, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  }

  @Patch(':id')
  @RequirePermissions('content:pm:manage')
  @ApiOperation({ summary: 'Update payment method configuration' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdatePaymentMethodDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    const method = await this.paymentMethodsService.update(id, dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
    return { method };
  }

  @Patch(':id/status')
  @RequirePermissions('content:pm:manage')
  @ApiOperation({ summary: 'Activate or deactivate a payment method' })
  async toggleStatus(
    @Param('id') id: string,
    @Body() dto: TogglePaymentMethodStatusDto,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    const method = await this.paymentMethodsService.toggleStatus(id, dto, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
    return { method };
  }

  @Delete(':id')
  @RequirePermissions('content:pm:manage')
  @ApiOperation({ summary: 'Soft-delete / archive a payment method' })
  async archive(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdminContext,
    @Req() req: Request,
  ) {
    const reqMeta = extractRequestMeta(req);
    return this.paymentMethodsService.archive(id, {
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  }
}

@ApiTags('Customer Payment Methods')
@Controller('payment-methods')
export class CustomerPaymentMethodsController {
  constructor(private readonly paymentMethodsService: PaymentMethodsService) {}

  @Get()
  @ApiOperation({
    summary:
      'List active payment methods for customers (strips verificationConfig and internal admin fields)',
  })
  async listActive() {
    const methods = await this.paymentMethodsService.listActiveForCustomer();
    return { methods };
  }

  @Get('image/:imageKey')
  @ApiOperation({
    summary: 'Serve image for an active non-archived payment method',
  })
  async getActiveImage(
    @Param('imageKey') imageKey: string,
    @Res() res: Response,
  ) {
    const { buffer, mimeType } =
      await this.paymentMethodsService.readCustomerActiveImage(imageKey);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(buffer);
  }
}
