import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Model } from 'mongoose';
import { buildExpiredPendingFilter } from './deposit-state-machine';
import {
  CustomerDeposit,
  type CustomerDepositDocument,
} from './schemas/customer-deposit.schema';

@Injectable()
export class DepositExpiryScheduler {
  private readonly logger = new Logger(DepositExpiryScheduler.name);

  constructor(
    @InjectModel(CustomerDeposit.name)
    private readonly depositModel: Model<CustomerDepositDocument>,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async expirePendingDeposits(now = new Date()): Promise<number> {
    const res = await this.depositModel
      .updateMany(buildExpiredPendingFilter(now), {
        $set: { status: 'expired' },
        $push: {
          statusHistory: {
            from: 'pending',
            to: 'expired',
            actor: 'system:expiry_cron',
            at: now,
            note: 'انتهت مهلة الـ 20 دقيقة دون تأكيد',
          },
        },
      })
      .exec();

    const modified = res.modifiedCount ?? 0;
    if (modified > 0) {
      this.logger.log(`Expired ${modified} pending deposit request(s).`);
    }
    return modified;
  }
}
