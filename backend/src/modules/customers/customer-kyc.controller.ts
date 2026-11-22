import {
  Body,
  ConflictException,
  Controller,
  Get,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import type { Request } from 'express';
import { Model, Types } from 'mongoose';
import { CUSTOMER_ACCESS_COOKIE } from '../customer-auth/customer-auth.service';
import {
  CustomerKyc,
  type CustomerKycDocument,
} from './schemas/customer-kyc.schema';
import {
  Customer,
  type CustomerDocument,
} from './schemas/customer.schema';

export class SubmitCustomerKycDto {
  @IsIn(['national_id', 'passport', 'driver_license'], {
    message: 'نوع الوثيقة غير صالح.',
  })
  docType!: 'national_id' | 'passport' | 'driver_license';

  @IsString({ message: 'رقم الوثيقة مطلوب.' })
  @MinLength(6, { message: 'رقم الهوية أو الجواز يجب أن لا يقل عن 6 أحرف.' })
  idNumber!: string;

  @IsString({ message: 'الدولة مطلوبة.' })
  @IsNotEmpty({ message: 'الدولة مطلوبة.' })
  country!: string;

  @IsOptional()
  @IsString()
  frontImageUrl?: string;

  @IsOptional()
  @IsString()
  selfieImageUrl?: string;
}

@ApiTags('Customer KYC')
@Controller('kyc')
export class CustomerKycController {
  constructor(
    @InjectModel(CustomerKyc.name)
    private readonly kycModel: Model<CustomerKycDocument>,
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

  @Get('my')
  @ApiOperation({ summary: 'Get latest KYC status and request for customer' })
  async getMyKyc(@Req() req: Request) {
    const customerId = this.extractCustomerId(req);

    const [customer, latest] = await Promise.all([
      this.customerModel
        .findById(customerId)
        .select('kycVerified')
        .lean()
        .exec(),
      this.kycModel
        .findOne({ customerId })
        .sort({ createdAt: -1 })
        .lean()
        .exec(),
    ]);

    return {
      kycVerified: Boolean(customer?.kycVerified),
      latestRequest: latest
        ? {
            id: latest._id.toString(),
            docType: latest.docType,
            idNumber: latest.idNumber,
            country: latest.country,
            status: latest.status,
            rejectionReason: latest.rejectionReason,
            reviewedAt: latest.reviewedAt,
            createdAt: latest.createdAt,
          }
        : null,
    };
  }

  @Post()
  @ApiOperation({ summary: 'Submit a new KYC identity verification request' })
  async submitKyc(@Req() req: Request, @Body() dto: SubmitCustomerKycDto) {
    const customerId = this.extractCustomerId(req);

    const [customer, existingPending] = await Promise.all([
      this.customerModel
        .findById(customerId)
        .select('kycVerified')
        .lean()
        .exec(),
      this.kycModel.exists({ customerId, status: 'pending' }),
    ]);

    if (customer?.kycVerified) {
      throw new ConflictException('حسابك موثّق بالفعل.');
    }

    if (existingPending) {
      throw new ConflictException(
        'لديك طلب توثيق قيد المراجعة الفنية حالياً، يرجى انتظار النتيجة.',
      );
    }

    const created = await this.kycModel.create({
      customerId,
      docType: dto.docType,
      idNumber: dto.idNumber.trim(),
      country: dto.country.trim(),
      status: 'pending',
      frontImageUrl: dto.frontImageUrl?.trim() || null,
      selfieImageUrl: dto.selfieImageUrl?.trim() || null,
    });

    return {
      request: {
        id: created._id.toString(),
        docType: created.docType,
        idNumber: created.idNumber,
        country: created.country,
        status: created.status,
        rejectionReason: created.rejectionReason,
        reviewedAt: created.reviewedAt,
        createdAt: created.createdAt,
      },
    };
  }
}
