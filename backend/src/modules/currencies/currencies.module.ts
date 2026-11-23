import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminsModule } from '../admins/admins.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { AuthModule } from '../auth/auth.module';
import { Customer, CustomerSchema } from '../customers/schemas/customer.schema';
import { RolesModule } from '../roles/roles.module';
import {
  AdminCurrenciesController,
  CustomerCurrencyPreferencesController,
  PublicCurrenciesController,
} from './currencies.controller';
import { CurrenciesService } from './currencies.service';
import {
  CurrencyRateHistory,
  CurrencyRateHistorySchema,
  StoreCurrency,
  StoreCurrencySchema,
  StoreCurrencySettings,
  StoreCurrencySettingsSchema,
} from './schemas/currency.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: StoreCurrency.name, schema: StoreCurrencySchema },
      { name: StoreCurrencySettings.name, schema: StoreCurrencySettingsSchema },
      { name: CurrencyRateHistory.name, schema: CurrencyRateHistorySchema },
      { name: Customer.name, schema: CustomerSchema },
    ]),
    JwtModule.register({}),
    AdminsModule,
    RolesModule,
    AuthModule,
    AuditLogsModule,
  ],
  controllers: [
    PublicCurrenciesController,
    AdminCurrenciesController,
    CustomerCurrencyPreferencesController,
  ],
  providers: [CurrenciesService],
  exports: [CurrenciesService],
})
export class CurrenciesModule {}
