import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminsModule } from '../admins/admins.module';
import { AuthModule } from '../auth/auth.module';
import {
  CustomerDeposit,
  CustomerDepositSchema,
} from '../customers/schemas/customer-deposit.schema';
import {
  CustomerOrder,
  CustomerOrderSchema,
} from '../customers/schemas/customer-order.schema';
import {
  Customer,
  CustomerSchema,
} from '../customers/schemas/customer.schema';
import { RolesModule } from '../roles/roles.module';
import { AdminReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: CustomerOrder.name, schema: CustomerOrderSchema },
      { name: CustomerDeposit.name, schema: CustomerDepositSchema },
      { name: Customer.name, schema: CustomerSchema },
    ]),
    AdminsModule,
    RolesModule,
    AuthModule,
  ],
  controllers: [AdminReportsController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
