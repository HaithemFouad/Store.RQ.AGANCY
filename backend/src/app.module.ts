import { CacheModule } from '@nestjs/cache-manager';
import {
  Logger,
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { NoSqlInjectionMiddleware } from './common/middleware/nosql-injection.middleware';
import { SecurityBanModule } from './common/security/security-ban.module';
import configuration from './config/configuration';
import { validateEnv } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { AdminsModule } from './modules/admins/admins.module';
import { AuditLogsModule } from './modules/audit-logs/audit-logs.module';
import { AuthModule } from './modules/auth/auth.module';
import { BannersModule } from './modules/banners/banners.module';
import { CurrenciesModule } from './modules/currencies/currencies.module';
import { CustomerAuthModule } from './modules/customer-auth/customer-auth.module';
import { CustomersModule } from './modules/customers/customers.module';
import { FavoritesModule } from './modules/favorites/favorites.module';
import { LoyaltyModule } from './modules/loyalty/loyalty.module';
import { PaymentMethodsModule } from './modules/payment-methods/payment-methods.module';
import { ProvidersModule } from './modules/providers/providers.module';
import { ReportsModule } from './modules/reports/reports.module';
import { RolesModule } from './modules/roles/roles.module';
import { StoreModule } from './modules/store/store.module';

@Module({
  imports: [
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env'],
      load: [configuration],
      validate: validateEnv,
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => [
        {
          ttl: (configService.get<number>('throttle.ttlSeconds') || 60) * 1000,
          limit: configService.get<number>('throttle.limit') || 60,
        },
      ],
    }),
    CacheModule.registerAsync({
      isGlobal: true,
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const logger = new Logger('CacheModule');
        const redisUrl = configService.get<string>('REDIS_URL');
        if (redisUrl) {
          logger.log(
            'REDIS_URL detected; using in-memory cache until Redis store adapter is enabled.',
          );
        }
        return {
          ttl: 120_000, // 2 minutes default TTL (ms)
          max: 500,
        };
      },
    }),
    DatabaseModule,
    SecurityBanModule,
    RolesModule,
    AdminsModule,
    AuditLogsModule,
    AuthModule,
    BannersModule,
    CurrenciesModule,
    CustomerAuthModule,
    CustomersModule,
    FavoritesModule,
    LoyaltyModule,
    PaymentMethodsModule,
    ProvidersModule,
    ReportsModule,
    StoreModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(NoSqlInjectionMiddleware).forRoutes('*');
  }
}
