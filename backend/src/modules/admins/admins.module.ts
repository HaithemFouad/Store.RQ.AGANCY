import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { AuthModule } from '../auth/auth.module';
import { RolesModule } from '../roles/roles.module';
import { Role, RoleSchema } from '../roles/schemas/role.schema';
import { AdminsController } from './admins.controller';
import { AdminsService } from './admins.service';
import {
  AdminSession,
  AdminSessionSchema,
} from './schemas/admin-session.schema';
import { Admin, AdminSchema } from './schemas/admin.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Admin.name, schema: AdminSchema },
      { name: AdminSession.name, schema: AdminSessionSchema },
      { name: Role.name, schema: RoleSchema },
    ]),
    AuditLogsModule,
    forwardRef(() => AuthModule),
    forwardRef(() => RolesModule),
  ],
  controllers: [AdminsController],
  providers: [AdminsService],
  exports: [AdminsService, MongooseModule],
})
export class AdminsModule {}
