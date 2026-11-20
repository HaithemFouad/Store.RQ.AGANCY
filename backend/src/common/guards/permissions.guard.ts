import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SUPER_ADMIN_ROLE_CODE } from '../constants/rbac.constants';
import type { AuthenticatedAdminContext } from '../decorators/current-admin.decorator';
import { REQUIRED_PERMISSIONS_KEY } from '../decorators/require-permissions.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      REQUIRED_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<{ admin?: AuthenticatedAdminContext }>();
    const admin = request.admin;

    if (!admin) {
      throw new ForbiddenException('غير مصرح بالوصول.');
    }

    if (admin.role.code === SUPER_ADMIN_ROLE_CODE) {
      return true;
    }

    const granted = new Set(admin.role.permissionIds);
    const hasAll = requiredPermissions.every((perm) => granted.has(perm));

    if (!hasAll) {
      throw new ForbiddenException('ليس لديك الصلاحية الكافية لتنفيذ هذا الإجراء.');
    }

    return true;
  }
}
