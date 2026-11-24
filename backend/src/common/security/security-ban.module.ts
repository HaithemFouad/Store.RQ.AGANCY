import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditLogsModule } from '../../modules/audit-logs/audit-logs.module';
import {
  Customer,
  CustomerSchema,
} from '../../modules/customers/schemas/customer.schema';
import {
  CustomerRefreshToken,
  CustomerRefreshTokenSchema,
} from './schemas/customer-refresh-token.schema';
import {
  SecurityIpBlock,
  SecurityIpBlockSchema,
} from './schemas/ip-block.schema';
import {
  SecurityEvent,
  SecurityEventSchema,
} from './schemas/security-event.schema';
import { SecurityBanService } from './security-ban.service';
import { SecurityEventsService } from './security-events.service';

@Global()
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Customer.name, schema: CustomerSchema },
      { name: SecurityEvent.name, schema: SecurityEventSchema },
      { name: SecurityIpBlock.name, schema: SecurityIpBlockSchema },
      { name: CustomerRefreshToken.name, schema: CustomerRefreshTokenSchema },
    ]),
    JwtModule.register({}),
    AuditLogsModule,
  ],
  providers: [SecurityBanService, SecurityEventsService],
  exports: [SecurityBanService, SecurityEventsService, MongooseModule],
})
export class SecurityBanModule {}
