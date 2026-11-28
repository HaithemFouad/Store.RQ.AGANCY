import { forwardRef, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AdminJwtGuard } from '../../common/guards/admin-jwt.guard';
import { CsrfGuard } from '../../common/guards/csrf.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { AdminsModule } from '../admins/admins.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { RolesModule } from '../roles/roles.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [
    JwtModule.register({}),
    forwardRef(() => AdminsModule),
    forwardRef(() => RolesModule),
    AuditLogsModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, AdminJwtGuard, CsrfGuard, PermissionsGuard],
  exports: [AuthService, AdminJwtGuard, CsrfGuard, PermissionsGuard, JwtModule],
})
export class AuthModule {}
