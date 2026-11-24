import { Module, forwardRef } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminsModule } from '../admins/admins.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { AuthModule } from '../auth/auth.module';
import { ProvidersModule } from '../providers/providers.module';
import { RolesModule } from '../roles/roles.module';
import { AdminFinanceBridgeController } from './admin-finance-bridge.controller';
import { AdminSecurityBansController } from './admin-security-bans.controller';
import { CustomerApiController } from './customer-api.controller';
import { CustomerDepositsController } from './customer-deposits.controller';
import { CustomerKycController } from './customer-kyc.controller';
import { CustomerOrdersController } from './customer-orders.controller';
import { CustomerWalletController } from './customer-wallet.controller';
import { CustomersFinanceService } from './customers-finance.service';
import { CustomersController } from './customers.controller';
import { CustomersService } from './customers.service';
import { DepositExpiryScheduler } from './deposit-expiry.scheduler';
import { DepositOcrService } from './deposit-ocr.service';
import { OrderEventsService } from './order-events.service';
import { OrderFulfillmentService } from './order-fulfillment.service';
import { OrderSyncScheduler } from './order-sync.scheduler';
import {
  CustomerNotification,
  CustomerNotificationSchema,
} from './schemas/customer-notification.schema';
import {
  PaymentMethod,
  PaymentMethodSchema,
} from '../payment-methods/schemas/payment-method.schema';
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
      { name: CustomerNotification.name, schema: CustomerNotificationSchema },
      { name: CustomerKyc.name, schema: CustomerKycSchema },
      { name: CustomerSegment.name, schema: CustomerSegmentSchema },
      { name: PaymentMethod.name, schema: PaymentMethodSchema },
    ]),
    JwtModule.register({}),
    AuthModule,
    AdminsModule,
    RolesModule,
    AuditLogsModule,
    forwardRef(() => ProvidersModule),
  ],
  controllers: [
    CustomersController,
    AdminFinanceBridgeController,
    AdminSecurityBansController,
    CustomerApiController,
    CustomerDepositsController,
    CustomerKycController,
    CustomerOrdersController,
    CustomerWalletController,
  ],
  providers: [
    CustomersService,
    CustomersFinanceService,
    DepositOcrService,
    DepositExpiryScheduler,
    OrderEventsService,
    OrderFulfillmentService,
    OrderSyncScheduler,
  ],
  exports: [
    CustomersService,
    CustomersFinanceService,
    DepositOcrService,
    OrderEventsService,
    OrderFulfillmentService,
    MongooseModule,
  ],
})
export class CustomersModule {}
