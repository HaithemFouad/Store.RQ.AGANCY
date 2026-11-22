import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import {
  CustomerWallet,
  CustomerWalletSchema,
} from '../customers/schemas/customer-wallet.schema';
import { Customer, CustomerSchema } from '../customers/schemas/customer.schema';
import { CustomerAuthController } from './customer-auth.controller';
import { CustomerAuthService } from './customer-auth.service';
import { CustomerEmailService } from './email.service';
import {
  PendingRegistration,
  PendingRegistrationSchema,
} from './schemas/pending-registration.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Customer.name, schema: CustomerSchema },
      { name: CustomerWallet.name, schema: CustomerWalletSchema },
      { name: PendingRegistration.name, schema: PendingRegistrationSchema },
    ]),
    JwtModule.register({}),
  ],
  controllers: [CustomerAuthController],
  providers: [CustomerAuthService, CustomerEmailService],
  exports: [CustomerAuthService],
})
export class CustomerAuthModule {}
