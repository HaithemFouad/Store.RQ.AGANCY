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
  CustomerWallet,
  type CustomerWalletDocument,
} from './schemas/customer-wallet.schema';
import {
  Customer,
  type CustomerDocument,
} from './schemas/customer.schema';
import {
  WalletTransaction,
  type WalletTransactionDocument,
} from './schemas/wallet-transaction.schema';

@ApiTags('Customer Wallet')
@Controller('wallet')
export class CustomerWalletController {
  constructor(
    @InjectModel(Customer.name)
    private readonly customerModel: Model<CustomerDocument>,
    @InjectModel(CustomerWallet.name)
    private readonly walletModel: Model<CustomerWalletDocument>,
    @InjectModel(WalletTransaction.name)
    private readonly txModel: Model<WalletTransactionDocument>,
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

  @Get('ledger')
  @ApiOperation({
    summary: 'Get wallet summary and financial ledger transactions for customer',
  })
  async getMyLedger(@Req() req: Request) {
    const customerId = this.extractCustomerId(req);

    const [customer, wallet, transactions] = await Promise.all([
      this.customerModel.findById(customerId).select('currency').lean().exec(),
      this.walletModel.findOne({ customerId }).lean().exec(),
      this.txModel
        .find({ customerId })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean()
        .exec(),
    ]);

    return {
      wallet: {
        balance: wallet?.balance ?? 0,
        totalDeposits: wallet?.totalDeposits ?? 0,
        totalWithdrawals: wallet?.totalWithdrawals ?? 0,
        totalSpending: wallet?.totalSpending ?? 0,
        status: wallet?.status ?? 'active',
        currency: customer?.currency || 'EGP',
        lastTransactionAt: wallet?.lastTransactionAt ?? null,
      },
      transactions: transactions.map((tx) => ({
        id: tx._id.toString(),
        direction: tx.direction,
        type: tx.type,
        amount: tx.amount,
        balanceBefore: tx.balanceBefore,
        balanceAfter: tx.balanceAfter,
        referenceId: tx.referenceId || '',
        description: tx.description || '',
        createdAt: tx.createdAt,
      })),
    };
  }
}
