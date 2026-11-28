import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import * as argon2 from 'argon2';
import { existsSync } from 'fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose, { Model } from 'mongoose';
import { SUPER_ADMIN_ROLE_CODE } from '../../common/constants/rbac.constants';
import type { AuthenticatedAdminContext } from '../../common/decorators/current-admin.decorator';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { Role, RoleSchema, type RoleDocument } from '../roles/schemas/role.schema';
import { AdminsService } from './admins.service';
import {
  AdminSession,
  AdminSessionSchema,
} from './schemas/admin-session.schema';
import { Admin, AdminSchema, type AdminDocument } from './schemas/admin.schema';

describe('AdminsService (Admin Accounts Management)', () => {
  let mongod: MongoMemoryServer;
  let moduleRef: import('@nestjs/testing').TestingModule;
  let adminsService: AdminsService;
  let adminModel: Model<AdminDocument>;
  let roleModel: Model<RoleDocument>;
  const auditRecordMock = jest.fn().mockResolvedValue(undefined);

  beforeAll(async () => {
    const localMongod =
      'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe';
    const systemBinary =
      process.env.MONGOMS_SYSTEM_BINARY ||
      (existsSync(localMongod) ? localMongod : undefined);
    mongod = await MongoMemoryServer.create(
      systemBinary ? { binary: { systemBinary } } : undefined,
    );

    moduleRef = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(mongod.getUri()),
        MongooseModule.forFeature([
          { name: Admin.name, schema: AdminSchema },
          { name: AdminSession.name, schema: AdminSessionSchema },
          { name: Role.name, schema: RoleSchema },
        ]),
      ],
      providers: [
        AdminsService,
        {
          provide: AuditLogsService,
          useValue: { record: auditRecordMock },
        },
      ],
    }).compile();

    adminsService = moduleRef.get(AdminsService);
    adminModel = moduleRef.get(getModelToken(Admin.name));
    roleModel = moduleRef.get(getModelToken(Role.name));
  }, 60_000);

  afterAll(async () => {
    await moduleRef?.close();
    await mongoose.disconnect();
    await mongod?.stop();
  });

  beforeEach(async () => {
    auditRecordMock.mockClear();
    await Promise.all([adminModel.deleteMany({}), roleModel.deleteMany({})]);
  });

  it('creates admin with Argon2id hash, never returns passwordHash, rejects duplicate email, and enforces SUPER_ADMIN guards', async () => {
    const superRole = await roleModel.create({
      code: SUPER_ADMIN_ROLE_CODE,
      nameAr: 'المدير العام',
      permissionIds: [],
      status: 'active',
    });
    const managerRole = await roleModel.create({
      code: 'MANAGER',
      nameAr: 'مدير عمليات',
      permissionIds: ['sub:admin:users', 'content:admin:view', 'content:admin:manage'],
      status: 'active',
    });

    const superActorDoc = await adminModel.create({
      name: 'Root Super',
      email: 'root@rqagency.com',
      passwordHash: 'placeholder',
      roleId: superRole._id,
      status: 'active',
    });

    const superActor: AuthenticatedAdminContext = {
      id: superActorDoc._id.toString(),
      sessionId: 'sess-1',
      name: superActorDoc.name,
      email: superActorDoc.email,
      status: 'active',
      isTwoFactorEnabled: false,
      lastLoginAt: null,
      role: {
        id: superRole._id.toString(),
        code: SUPER_ADMIN_ROLE_CODE,
        nameAr: superRole.nameAr,
        permissionIds: [],
      },
    };

    const nonSuperActor: AuthenticatedAdminContext = {
      ...superActor,
      id: new mongoose.Types.ObjectId().toString(),
      role: {
        id: managerRole._id.toString(),
        code: 'MANAGER',
        nameAr: managerRole.nameAr,
        permissionIds: [],
      },
    };

    // Non-super-admin cannot create a SUPER_ADMIN account
    await expect(
      adminsService.createAdminAccount(
        {
          name: 'Blocked Super',
          email: 'blocked@rqagency.com',
          password: 'StrongPassword123!',
          roleId: superRole._id.toString(),
        },
        nonSuperActor,
        { actorId: nonSuperActor.id, actorEmail: nonSuperActor.email },
      ),
    ).rejects.toThrow(ForbiddenException);

    // Super-admin creates manager account
    const created = await adminsService.createAdminAccount(
      {
        name: 'Ops Manager',
        email: 'OPS@rqagency.com',
        password: 'StrongPassword123!',
        roleId: managerRole._id.toString(),
        notes: 'Shift A',
      },
      superActor,
      { actorId: superActor.id, actorEmail: superActor.email },
    );

    expect(created.email).toBe('ops@rqagency.com');
    expect((created as Record<string, unknown>).passwordHash).toBeUndefined();
    expect(auditRecordMock).toHaveBeenCalledTimes(1);

    const storedWithHash = await adminsService.findByEmailWithPassword(
      'ops@rqagency.com',
    );
    expect(storedWithHash?.passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(
      await argon2.verify(storedWithHash!.passwordHash, 'StrongPassword123!'),
    ).toBe(true);

    // Duplicate email rejected
    await expect(
      adminsService.createAdminAccount(
        {
          name: 'Dup',
          email: 'ops@rqagency.com',
          password: 'StrongPassword123!',
          roleId: managerRole._id.toString(),
        },
        superActor,
        { actorId: superActor.id, actorEmail: superActor.email },
      ),
    ).rejects.toThrow(ConflictException);

    // List omits passwordHash
    const list = await adminsService.listAdmins();
    expect(list).toHaveLength(2);
    for (const item of list) {
      expect((item as Record<string, unknown>).passwordHash).toBeUndefined();
    }

    // Cannot suspend or delete own/last SUPER_ADMIN account
    await expect(
      adminsService.updateAdminStatus(superActor.id, 'suspended', superActor, {}),
    ).rejects.toThrow(BadRequestException);
    await expect(
      adminsService.deleteAdminAccount(superActor.id, superActor, {}),
    ).rejects.toThrow(BadRequestException);

    // Update status and delete non-super-admin works and logs audit
    const suspended = await adminsService.updateAdminStatus(
      created.id,
      'suspended',
      superActor,
      { actorId: superActor.id, actorEmail: superActor.email },
    );
    expect(suspended.status).toBe('suspended');

    const delRes = await adminsService.deleteAdminAccount(
      created.id,
      superActor,
      { actorId: superActor.id, actorEmail: superActor.email },
    );
    expect(delRes.deleted).toBe(true);
  });
});
