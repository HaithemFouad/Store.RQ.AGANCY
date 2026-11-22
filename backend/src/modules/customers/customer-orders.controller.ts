import {
  Controller,
  Get,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Model, Types } from 'mongoose';
import { CUSTOMER_ACCESS_COOKIE } from '../customer-auth/customer-auth.service';
import {
  CustomerOrder,
  type CustomerOrderDocument,
} from './schemas/customer-order.schema';

@ApiTags('Customer Orders')
@Controller('orders')
export class CustomerOrdersController {
  constructor(
    @InjectModel(CustomerOrder.name)
    private readonly orderModel: Model<CustomerOrderDocument>,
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
  @ApiOperation({ summary: 'List orders for authenticated customer' })
  async listMyOrders(@Req() req: Request) {
    const customerId = this.extractCustomerId(req);

    const docs = await this.orderModel
      .find({ customerId })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()
      .exec();

    return {
      orders: docs.map((o) => ({
        id: o._id.toString(),
        orderNumber: o.orderNumber,
        productId: o.productId,
        productName: o.productName,
        category: o.category || 'عام',
        packageName: o.packageName || '',
        quantity: o.quantity ?? 1,
        originalPrice: o.originalPrice ?? 0,
        discount: o.discount ?? 0,
        finalPrice: o.finalPrice ?? 0,
        currency: o.currency || 'EGP',
        paymentMethod: o.paymentMethod || 'wallet',
        paymentStatus: o.paymentStatus || 'paid',
        status: o.status,
        fulfillmentMethod: o.fulfillmentMethod || 'manual',
        notes: Array.isArray(o.notes) ? o.notes : [],
        createdAt: o.createdAt,
      })),
    };
  }
}
