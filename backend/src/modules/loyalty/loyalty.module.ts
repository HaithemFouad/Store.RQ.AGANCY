import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminsModule } from '../admins/admins.module';
import { AuthModule } from '../auth/auth.module';
import {
  CustomerOrder,
  CustomerOrderSchema,
} from '../customers/schemas/customer-order.schema';
import {
  CustomerWallet,
  CustomerWalletSchema,
} from '../customers/schemas/customer-wallet.schema';
import {
  Customer,
  CustomerSchema,
} from '../customers/schemas/customer.schema';
import { RolesModule } from '../roles/roles.module';
import { CustomerLoyaltyController } from './customer-loyalty.controller';
import { AdminLoyaltyController } from './loyalty.controller';
import { LoyaltyService } from './loyalty.service';
import { LoyaltyTier, LoyaltyTierSchema } from './schemas/loyalty-tier.schema';
import {
  RewardCampaign,
  RewardCampaignSchema,
} from './schemas/reward-campaign.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: LoyaltyTier.name, schema: LoyaltyTierSchema },
      { name: RewardCampaign.name, schema: RewardCampaignSchema },
      { name: Customer.name, schema: CustomerSchema },
      { name: CustomerWallet.name, schema: CustomerWalletSchema },
      { name: CustomerOrder.name, schema: CustomerOrderSchema },
    ]),
    JwtModule.register({}),
    AdminsModule,
    RolesModule,
    AuthModule,
  ],
  controllers: [AdminLoyaltyController, CustomerLoyaltyController],
  providers: [LoyaltyService],
  exports: [LoyaltyService],
})
export class LoyaltyModule {}
