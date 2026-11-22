import {
  BadRequestException,
  Body,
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
import { Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
} from 'class-validator';
import type { Request } from 'express';
import { Model, Types } from 'mongoose';
import { CUSTOMER_ACCESS_COOKIE } from '../customer-auth/customer-auth.service';
import {
  CustomerDeposit,
  type CustomerDepositDocument,
} from './schemas/customer-deposit.schema';

export class SubmitCustomerDepositDto {
  @Type(() => Number)
  @IsNumber({}, { message: 'المبلغ يجب أن يكون رقماً.' })
  @IsPositive({ message: 'المبلغ يجب أن يكون أكبر من صفر.' })
  amount!: number;

  @IsString({ message: 'وسيلة الدفع مطلوبة.' })
  @IsNotEmpty({ message: 'وسيلة الدفع مطلوبة.' })
  paymentMethod!: string;

  @IsOptional()
  @IsString()
  transactionReference?: string;

  @IsOptional()
  @IsString()
  internalNotes?: string;
}

@ApiTags('Customer Deposits')
@Controller('deposits')
export class CustomerDepositsController {
  constructor(
    @InjectModel(CustomerDeposit.name)
    private readonly depositModel: Model<CustomerDepositDocument>,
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
  @ApiOperation({ summary: 'List deposit requests for authenticated customer' })
  async listMyDeposits(@Req() req: Request) {
    const customerId = this.extractCustomerId(req);
    const docs = await this.depositModel
      .find({ customerId })
      .sort({ createdAt: -1 })
      .limit(50)
      .exec();

    return {
      deposits: docs.map((d) => ({
        id: d._id.toString(),
        amount: d.amount,
        paymentMethod: d.paymentMethod,
        status: d.status,
        transactionReference: d.transactionReference,
        rejectionReason: d.rejectionReason,
        internalNotes: d.internalNotes || '',
        reviewedAt: d.reviewedAt,
        createdAt: d.createdAt,
      })),
    };
  }

  @Post()
  @ApiOperation({ summary: 'Submit a new customer deposit request' })
  async createDeposit(
    @Req() req: Request,
    @Body() dto: SubmitCustomerDepositDto,
  ) {
    const customerId = this.extractCustomerId(req);
    if (!Number.isFinite(dto.amount) || dto.amount <= 0) {
      throw new BadRequestException('المبلغ يجب أن يكون أكبر من صفر.');
    }

    const created = await this.depositModel.create({
      customerId,
      amount: dto.amount,
      paymentMethod: dto.paymentMethod.trim(),
      status: 'pending',
      transactionReference: dto.transactionReference?.trim() || '',
      internalNotes: dto.internalNotes?.trim() || '',
    });

    return {
      deposit: {
        id: created._id.toString(),
        amount: created.amount,
        paymentMethod: created.paymentMethod,
        status: created.status,
        transactionReference: created.transactionReference,
        createdAt: created.createdAt,
      },
    };
  }
}
