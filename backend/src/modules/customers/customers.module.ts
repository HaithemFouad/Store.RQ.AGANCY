import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminsModule } from '../admins/admins.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { AuthModule } from '../auth/auth.module';
import { RolesModule } from '../roles/roles.module';
import { AdminFinanceBridgeController } from './admin-finance-bridge.controller';
import { CustomerApiController } from './customer-api.controller';
import { CustomerDepositsController } from './customer-deposits.controller';
import { CustomerKycController } from './customer-kyc.controller';
import { CustomerOrdersController } from './customer-orders.controller';
import { CustomerWalletController } from './customer-wallet.controller';
import { CustomersFinanceService } from './customers-finance.service';
import { CustomersController } from './customers.controller';
import { CustomersService } from './customers.service';
import { Customer, CustomerSchema } from './schemas/customer.schema';
import {
  CustomerDeposit,
  CustomerDepositSchema,
} from './schemas/customer-deposit.schema';
import { CustomerKyc, CustomerKycSchema } from './schemas/customer-kyc.schema';
import {
  CustomerOrder,
  CustomerOrderSchema,
} from './schemas/customer-order.schema';
import {
  CustomerSegment,
  CustomerSegmentSchema,
} from './schemas/customer-segment.schema';
import {
  CustomerWallet,
  CustomerWalletSchema,
} from './schemas/customer-wallet.schema';
import {
  WalletTransaction,
  WalletTransactionSchema,
} from './schemas/wallet-transaction.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Customer.name, schema: CustomerSchema },
      { name: CustomerWallet.name, schema: CustomerWalletSchema },
      { name: WalletTransaction.name, schema: WalletTransactionSchema },
      { name: CustomerDeposit.name, schema: CustomerDepositSchema },
      { name: CustomerOrder.name, schema: CustomerOrderSchema },
      { name: CustomerKyc.name, schema: CustomerKycSchema },
      { name: CustomerSegment.name, schema: CustomerSegmentSchema },
    ]),
    JwtModule.register({}),
    AuthModule,
    AdminsModule,
    RolesModule,
    AuditLogsModule,
  ],
  controllers: [
    CustomersController,
    AdminFinanceBridgeController,
    CustomerApiController,
    CustomerDepositsController,
    CustomerKycController,
    CustomerOrdersController,
    CustomerWalletController,
  ],
  providers: [CustomersService, CustomersFinanceService],
  exports: [CustomersService, CustomersFinanceService, MongooseModule],
})
export class CustomersModule {}
