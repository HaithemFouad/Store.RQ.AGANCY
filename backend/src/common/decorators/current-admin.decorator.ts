import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface AuthenticatedAdminContext {
  id: string;
  sessionId: string;
  name: string;
  email: string;
  status: string;
  isTwoFactorEnabled: boolean;
  lastLoginAt: Date | null;
  role: {
    id: string;
    code: string;
    nameAr: string;
    nameEn?: string;
    permissionIds: string[];
  };
}

export const CurrentAdmin = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedAdminContext => {
    const request = ctx.switchToHttp().getRequest<{
      admin: AuthenticatedAdminContext;
    }>();
    return request.admin;
  },
);
