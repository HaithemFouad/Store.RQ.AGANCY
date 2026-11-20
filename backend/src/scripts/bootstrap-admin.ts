import { NestFactory } from '@nestjs/core';
import * as argon2 from 'argon2';
import { AppModule } from '../app.module';
import { AdminsService } from '../modules/admins/admins.service';
import { AuditLogsService } from '../modules/audit-logs/audit-logs.service';
import { RolesService } from '../modules/roles/roles.service';

function validateStrongPassword(password: string): boolean {
  return (
    password.length >= 10 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
}

async function bootstrapFirstSuperAdmin() {
  const email = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;
  const name = process.env.ADMIN_BOOTSTRAP_NAME?.trim() || 'Super Admin';

  if (!email || !password) {
    console.error(
      'ERROR: ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD must be set in environment variables.',
    );
    process.exit(1);
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('ERROR: ADMIN_BOOTSTRAP_EMAIL is not a valid email address.');
    process.exit(1);
  }

  if (!validateStrongPassword(password)) {
    console.error(
      'ERROR: ADMIN_BOOTSTRAP_PASSWORD must be at least 10 characters and include uppercase, lowercase, number, and special character.',
    );
    process.exit(1);
  }

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
    const rolesService = app.get(RolesService);
    const adminsService = app.get(AdminsService);
    const auditLogsService = app.get(AuditLogsService);

    const superAdminRole = await rolesService.ensureSuperAdminRole();
    const existingCount = await adminsService.countByRoleId(superAdminRole._id);

    if (existingCount > 0) {
      console.error(
        'REFUSED: A Super Admin account already exists. Bootstrap can only run once.',
      );
      process.exitCode = 1;
      return;
    }

    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });

    const created = await adminsService.createAdmin({
      name,
      email,
      passwordHash,
      roleId: superAdminRole._id,
      status: 'active',
    });

    await auditLogsService.record({
      actorId: created._id,
      actorEmail: created.email,
      module: 'النظام والتهيئة',
      action: 'إنشاء أول مدير عام (Bootstrap)',
      entityId: created._id.toString(),
      summary: 'تم إنشاء حساب المدير العام الأول بنجاح عبر أداة التهيئة.',
      result: 'success',
    });

    console.log(
      `SUCCESS: Super Admin created for ${created.email} (id: ${created._id.toString()}).`,
    );
  } finally {
    await app.close();
  }
}

void bootstrapFirstSuperAdmin();
