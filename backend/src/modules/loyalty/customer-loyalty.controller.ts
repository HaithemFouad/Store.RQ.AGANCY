import {
  Controller,
  Get,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CUSTOMER_ACCESS_COOKIE } from '../customer-auth/customer-auth.service';
import { LoyaltyService } from './loyalty.service';

@ApiTags('Customer Loyalty')
@Controller('loyalty')
export class CustomerLoyaltyController {
  constructor(
    private readonly loyaltyService: LoyaltyService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  @Get('overview')
  @ApiOperation({
    summary:
      'Get loyalty tiers, active campaigns, current tier progress, and qualifying orders for authenticated customer',
  })
  async getMyLoyaltyOverview(@Req() req: Request) {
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

    return this.loyaltyService.getCustomerLoyaltyOverview(payload.sub);
  }
}
