import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminsModule } from '../admins/admins.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { AuthModule } from '../auth/auth.module';
import { Customer, CustomerSchema } from '../customers/schemas/customer.schema';
import { RolesModule } from '../roles/roles.module';
import { CbeRateSource } from './cbe-rate-source.service';
import {
  AdminCurrenciesController,
  CustomerCurrencyPreferencesController,
  PublicCurrenciesController,
} from './currencies.controller';
import { CurrenciesService } from './currencies.service';
import {
  CbeReferenceRate,
  CbeReferenceRateSchema,
} from './schemas/cbe-reference-rate.schema';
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
      { name: CbeReferenceRate.name, schema: CbeReferenceRateSchema },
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
  providers: [CurrenciesService, CbeRateSource],
  exports: [CurrenciesService, CbeRateSource],
})
export class CurrenciesModule {}
