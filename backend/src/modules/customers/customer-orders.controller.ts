import {
  Body,
  Controller,
  Get,
  HttpException,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsMongoId,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import type { Request, Response } from 'express';
import { Model, Types } from 'mongoose';
import { trustFilter } from '../../common/utils/trusted-filter.util';
import { CUSTOMER_ACCESS_COOKIE } from '../customer-auth/customer-auth.service';
import {
  OrderEventsService,
  getArabicOrderStatusLabel,
  type SseClientConnection,
} from './order-events.service';
import { OrderFulfillmentService } from './order-fulfillment.service';
import {
  CustomerOrder,
  type CustomerOrderDocument,
} from './schemas/customer-order.schema';
import { Customer, type CustomerDocument } from './schemas/customer.schema';

export class CreateCustomerOrderDto {
  @IsMongoId({ message: 'معرف المنتج غير صالح.' })
  storeProductId!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  quantity?: number;

  @IsOptional()
  @IsObject()
  params?: Record<string, string | number | boolean>;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  serverId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  packageId?: string;
}

@ApiTags('Customer Orders')
@Controller('orders')
export class CustomerOrdersController {
  constructor(
    @InjectModel(CustomerOrder.name)
    private readonly orderModel: Model<CustomerOrderDocument>,
    @InjectModel(Customer.name)
    private readonly customerModel: Model<CustomerDocument>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly orderEventsService: OrderEventsService,
    private readonly orderFulfillmentService: OrderFulfillmentService,
  ) {}

  private async authenticateCustomer(req: Request): Promise<{
    customerId: Types.ObjectId;
    tokenVersion: number;
    expMs: number | null;
  }> {
    const token = req.cookies?.[CUSTOMER_ACCESS_COOKIE] as string | undefined;
    if (!token) {
      throw new UnauthorizedException('يرجى تسجيل الدخول للمتابعة.');
    }

    let payload: {
      sub?: string;
      type?: string;
      tokenVersion?: number;
      exp?: number;
    };
    try {
      payload = this.jwtService.verify(token, {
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

    const customerId = new Types.ObjectId(payload.sub);
    const customer = await this.customerModel
      .findById(customerId)
      .select('status tokenVersion lockedUntil securityBanUntil securityBanPermanent')
      .lean()
      .exec();

    if (!customer || customer.status !== 'active') {
      throw new UnauthorizedException('تم إيقاف الحساب أو الجلسة غير صالحة.');
    }

    const nowMs = Date.now();
    if (
      customer.securityBanPermanent ||
      (customer.lockedUntil && customer.lockedUntil.getTime() > nowMs) ||
      (customer.securityBanUntil && customer.securityBanUntil.getTime() > nowMs)
    ) {
      throw new UnauthorizedException('تم إيقاف الحساب مؤقتاً لأسباب أمنية.');
    }

    if (
      payload.tokenVersion !== undefined &&
      (customer.tokenVersion ?? 0) !== payload.tokenVersion
    ) {
      throw new UnauthorizedException('تم إنهاء الجلسة، يرجى تسجيل الدخول من جديد.');
    }

    return {
      customerId,
      tokenVersion: customer.tokenVersion ?? 0,
      expMs: payload.exp ? payload.exp * 1000 : null,
    };
  }

  @Get('my')
  @ApiOperation({ summary: 'List orders for authenticated customer' })
  async listMyOrders(@Req() req: Request) {
    const { customerId } = await this.authenticateCustomer(req);

    const docs = await this.orderModel
      .find(
        trustFilter({
          customerId,
          paymentStatus: { $ne: 'unpaid' },
          lastProviderError: { $ne: 'orphan_unpaid_cancelled' },
        }),
      )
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
        statusLabelAr: getArabicOrderStatusLabel(o.status),
        fulfillmentMethod: o.fulfillmentMethod || 'manual',
        replayApi: o.status === 'completed' ? (o.replayApi ?? null) : null,
        notes: Array.isArray(o.notes) ? o.notes : [],
        createdAt: o.createdAt,
      })),
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get single order details for owner' })
  async getOrder(@Param('id') id: string, @Req() req: Request) {
    const { customerId } = await this.authenticateCustomer(req);
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('الطلب غير موجود.');
    }
    const o = await this.orderModel
      .findOne(
        trustFilter({
          _id: new Types.ObjectId(id),
          customerId,
          paymentStatus: { $ne: 'unpaid' },
          lastProviderError: { $ne: 'orphan_unpaid_cancelled' },
        }),
      )
      .lean()
      .exec();
    if (!o) {
      throw new NotFoundException('الطلب غير موجود.');
    }

    return {
      order: {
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
        statusLabelAr: getArabicOrderStatusLabel(o.status),
        fulfillmentMethod: o.fulfillmentMethod || 'manual',
        replayApi: o.status === 'completed' ? (o.replayApi ?? null) : null,
        notes: Array.isArray(o.notes) ? o.notes : [],
        createdAt: o.createdAt,
        updatedAt: o.updatedAt,
      },
    };
  }

  @Post()
  @ApiOperation({ summary: 'Place a new provider-fulfilled order' })
  async createOrder(@Body() dto: CreateCustomerOrderDto, @Req() req: Request) {
    const { customerId } = await this.authenticateCustomer(req);
    const { order, customerMessageAr } =
      await this.orderFulfillmentService.createProviderOrder({
        customerId: customerId.toString(),
        storeProductId: dto.storeProductId,
        quantity: dto.quantity,
        params: dto.params,
        serverId: dto.serverId,
        packageId: dto.packageId,
      });

    return {
      message: customerMessageAr,
      order: {
        id: order._id.toString(),
        orderNumber: order.orderNumber,
        status: order.status,
        statusLabelAr: getArabicOrderStatusLabel(order.status),
        replayApi: order.status === 'completed' ? (order.replayApi ?? null) : null,
      },
    };
  }

  @Get(':id/stream')
  @ApiOperation({ summary: 'SSE live order status stream' })
  async streamOrder(
    @Param('id') id: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const auth = await this.authenticateCustomer(req);
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('الطلب غير موجود.');
    }

    const order = await this.orderModel
      .findOne(
        trustFilter({
          _id: new Types.ObjectId(id),
          customerId: auth.customerId,
          paymentStatus: { $ne: 'unpaid' },
          lastProviderError: { $ne: 'orphan_unpaid_cancelled' },
        }),
      )
      .lean()
      .exec();
    if (!order) {
      throw new NotFoundException('الطلب غير موجود.');
    }

    let closed = false;
    let heartbeatTimer: NodeJS.Timeout | null = null;
    let authCheckTimer: NodeJS.Timeout | null = null;

    const conn: SseClientConnection = {
      id: `${auth.customerId.toString()}:${Date.now()}:${Math.random()}`,
      userId: auth.customerId.toString(),
      orderId: order._id.toString(),
      res,
      cleanup: () => {
        if (closed) return;
        closed = true;
        if (heartbeatTimer) clearInterval(heartbeatTimer);
        if (authCheckTimer) clearInterval(authCheckTimer);
        this.orderEventsService.unregisterStream(conn);
      },
    };

    const reg = this.orderEventsService.registerStream(conn);
    if (!reg.ok) {
      throw new HttpException(reg.reason, HttpStatus.TOO_MANY_REQUESTS);
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    // Send initial snapshot immediately
    res.write(
      `event: snapshot\ndata: ${JSON.stringify({
        orderId: order._id.toString(),
        orderNumber: order.orderNumber,
        status: order.status,
        statusLabelAr: getArabicOrderStatusLabel(order.status),
        replayApi:
          order.status === 'completed' ? (order.replayApi ?? null) : null,
      })}\n\n`,
    );

    heartbeatTimer = setInterval(() => {
      if (closed) return;
      try {
        res.write(': heartbeat\n\n');
      } catch {
        conn.cleanup();
      }
    }, 20_000);

    // Check token expiry / revocation / account lock periodically
    authCheckTimer = setInterval(async () => {
      if (closed) return;
      try {
        if (auth.expMs && Date.now() >= auth.expMs) {
          res.write(
            `event: auth_expired\ndata: ${JSON.stringify({ reason: 'token_expired' })}\n\n`,
          );
          res.end();
          conn.cleanup();
          return;
        }
        const cust = await this.customerModel
          .findById(auth.customerId)
          .select('status tokenVersion lockedUntil securityBanUntil securityBanPermanent')
          .lean()
          .exec();
        const nowMs = Date.now();
        const revoked =
          !cust ||
          cust.status !== 'active' ||
          cust.securityBanPermanent ||
          (cust.lockedUntil && cust.lockedUntil.getTime() > nowMs) ||
          (cust.securityBanUntil && cust.securityBanUntil.getTime() > nowMs) ||
          (cust.tokenVersion ?? 0) !== auth.tokenVersion;
        if (revoked) {
          res.write(
            `event: auth_revoked\ndata: ${JSON.stringify({ reason: 'session_revoked' })}\n\n`,
          );
          res.end();
          conn.cleanup();
        }
      } catch {
        // ignore transient DB error
      }
    }, 10_000);

    req.on('close', () => {
      conn.cleanup();
    });
  }
}
