import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Patch,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { createHash, randomBytes } from 'crypto';
import type { Request } from 'express';
import { Model, Types } from 'mongoose';
import {
  decryptApiToken,
  encryptApiToken,
} from '../../common/utils/token-crypto.util';
import { CUSTOMER_ACCESS_COOKIE } from '../customer-auth/customer-auth.service';
import {
  Customer,
  type CustomerDocument,
} from './schemas/customer.schema';

export class UpdateMyApiSettingsDto {
  @IsOptional()
  @IsString()
  allowedIps?: string;

  @IsOptional()
  @IsString()
  webhookUrl?: string;

  @IsOptional()
  @IsBoolean()
  allowAllIps?: boolean;
}

@ApiTags('Customer API Access')
@Controller('customer-api')
export class CustomerApiController {
  constructor(
    @InjectModel(Customer.name)
    private readonly customerModel: Model<CustomerDocument>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private extractCustomerId(req: Request): Types.ObjectId {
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

    if (
      payload.type !== 'customer' ||
      !payload.sub ||
      !Types.ObjectId.isValid(payload.sub)
    ) {
      throw new UnauthorizedException('جلسة غير صالحة.');
    }

    return new Types.ObjectId(payload.sub);
  }

  private getEncryptionKey(): string {
    return (
      this.configService.get<string>('security.providerEncryptionKey') || ''
    );
  }

  @Get('settings')
  @ApiOperation({ summary: 'Get API settings for authenticated customer' })
  async getMyApiSettings(@Req() req: Request) {
    const customerId = this.extractCustomerId(req);
    const customer = await this.customerModel
      .findById(customerId)
      .select('+apiSettings.apiTokenEncrypted')
      .exec();
    if (!customer) {
      throw new NotFoundException('الحساب غير موجود.');
    }

    if (!customer.apiSettings?.apiEnabled) {
      throw new ForbiddenException(
        'خدمة الـ API غير مفعلة لحسابك حالياً. تواصل مع الإدارة لتفعيلها.',
      );
    }

    const apiToken = decryptApiToken(
      customer.apiSettings.apiTokenEncrypted,
      this.getEncryptionKey(),
    );

    return {
      apiSettings: {
        apiEnabled: true,
        apiToken,
        maskedApiToken: customer.apiSettings.maskedApiToken ?? null,
        allowedIps: customer.apiSettings.allowedIps || '',
        webhookUrl: customer.apiSettings.webhookUrl || '',
        allowAllIps: Boolean(customer.apiSettings.allowAllIps),
        lastUpdatedAt: customer.apiSettings.lastUpdatedAt ?? null,
      },
    };
  }

  @Post('regenerate-token')
  @ApiOperation({ summary: 'Regenerate API token for authenticated customer' })
  async regenerateMyToken(@Req() req: Request) {
    const customerId = this.extractCustomerId(req);
    const customer = await this.customerModel.findById(customerId).exec();
    if (!customer) {
      throw new NotFoundException('الحساب غير موجود.');
    }

    if (!customer.apiSettings?.apiEnabled) {
      throw new ForbiddenException(
        'خدمة الـ API غير مفعلة لحسابك حالياً.',
      );
    }

    const rawToken = randomBytes(20).toString('hex');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const maskedApiToken = `••••${rawToken.slice(-4)}`;
    const apiTokenEncrypted = encryptApiToken(
      rawToken,
      this.getEncryptionKey(),
    );

    customer.apiSettings = {
      ...customer.apiSettings,
      apiEnabled: true,
      maskedApiToken,
      apiTokenHash: tokenHash,
      apiTokenEncrypted,
      lastUpdatedAt: new Date().toISOString(),
    };
    customer.markModified('apiSettings');
    await customer.save();

    return {
      apiSettings: {
        apiEnabled: true,
        apiToken: rawToken,
        maskedApiToken,
        allowedIps: customer.apiSettings.allowedIps || '',
        webhookUrl: customer.apiSettings.webhookUrl || '',
        allowAllIps: Boolean(customer.apiSettings.allowAllIps),
        lastUpdatedAt: customer.apiSettings.lastUpdatedAt ?? null,
      },
    };
  }

  @Patch('settings')
  @ApiOperation({ summary: 'Update IP whitelist and webhook URL for customer' })
  async updateMyApiSettings(
    @Req() req: Request,
    @Body() dto: UpdateMyApiSettingsDto,
  ) {
    const customerId = this.extractCustomerId(req);
    const customer = await this.customerModel
      .findById(customerId)
      .select('+apiSettings.apiTokenEncrypted')
      .exec();
    if (!customer) {
      throw new NotFoundException('الحساب غير موجود.');
    }

    if (!customer.apiSettings?.apiEnabled) {
      throw new ForbiddenException(
        'خدمة الـ API غير مفعلة لحسابك حالياً.',
      );
    }

    if (dto.allowedIps !== undefined) {
      customer.apiSettings.allowedIps = dto.allowedIps.trim();
    }
    if (dto.webhookUrl !== undefined) {
      customer.apiSettings.webhookUrl = dto.webhookUrl.trim();
    }
    if (dto.allowAllIps !== undefined) {
      customer.apiSettings.allowAllIps = dto.allowAllIps;
    }
    customer.apiSettings.lastUpdatedAt = new Date().toISOString();
    customer.markModified('apiSettings');
    await customer.save();

    const apiToken = decryptApiToken(
      customer.apiSettings.apiTokenEncrypted,
      this.getEncryptionKey(),
    );

    return {
      apiSettings: {
        apiEnabled: true,
        apiToken,
        maskedApiToken: customer.apiSettings.maskedApiToken ?? null,
        allowedIps: customer.apiSettings.allowedIps || '',
        webhookUrl: customer.apiSettings.webhookUrl || '',
        allowAllIps: Boolean(customer.apiSettings.allowAllIps),
        lastUpdatedAt: customer.apiSettings.lastUpdatedAt ?? null,
      },
    };
  }
}
