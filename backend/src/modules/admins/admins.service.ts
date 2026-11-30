import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as argon2 from 'argon2';
import { Model, Types } from 'mongoose';
import { SUPER_ADMIN_ROLE_CODE } from '../../common/constants/rbac.constants';
import type { AuthenticatedAdminContext } from '../../common/decorators/current-admin.decorator';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { Role, type RoleDocument } from '../roles/schemas/role.schema';
import type { CreateAdminDto, UpdateAdminDto } from './dto/admin.dto';
import {
  Admin,
  type AdminAccountStatus,
  type AdminDocument,
} from './schemas/admin.schema';
import {
  AdminSession,
  type AdminSessionDocument,
} from './schemas/admin-session.schema';

interface RequestContextMeta {
  actorId?: string;
  actorEmail?: string;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AdminsService {
  constructor(
    @InjectModel(Admin.name) private readonly adminModel: Model<AdminDocument>,
    @InjectModel(AdminSession.name)
    private readonly sessionModel: Model<AdminSessionDocument>,
    @Optional()
    @InjectModel(Role.name)
    private readonly roleModel?: Model<RoleDocument>,
    @Optional() private readonly auditLogsService?: AuditLogsService,
  ) {}

  normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private async hashPassword(password: string): Promise<string> {
    return argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });
  }

  private serialize(doc: AdminDocument) {
    return {
      id: doc._id.toString(),
      name: doc.name,
      email: doc.email,
      passwordSet: true,
      roleId: doc.roleId.toString(),
      status: doc.status || 'active',
      notes: doc.notes || '',
      lastLoginAt: doc.lastLoginAt ? doc.lastLoginAt.toISOString() : undefined,
      createdAt: doc.createdAt
        ? doc.createdAt.toISOString()
        : new Date().toISOString(),
      updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : undefined,
    };
  }

  private async getRoleOrThrow(roleId: string): Promise<RoleDocument> {
    if (!this.roleModel || !Types.ObjectId.isValid(roleId)) {
      throw new BadRequestException('الدور الإداري المحدد غير موجود.');
    }
    const role = await this.roleModel
      .findById(new Types.ObjectId(roleId))
      .exec();
    if (!role) {
      throw new BadRequestException('الدور الإداري المحدد غير موجود.');
    }
    return role;
  }

  private async countActiveSuperAdmins(
    excludeAdminId?: Types.ObjectId,
  ): Promise<number> {
    if (!this.roleModel) return 0;
    const superRole = await this.roleModel
      .findOne({ code: SUPER_ADMIN_ROLE_CODE })
      .exec();
    if (!superRole) return 0;

    return this.adminModel
      .countDocuments({
        roleId: superRole._id,
        status: 'active',
        ...(excludeAdminId ? { _id: { $ne: excludeAdminId } } : {}),
      })
      .exec();
  }

  async findByEmailWithPassword(email: string): Promise<AdminDocument | null> {
    return this.adminModel
      .findOne({ email: this.normalizeEmail(email) })
      .select('+passwordHash')
      .exec();
  }

  async findById(id: string | Types.ObjectId): Promise<AdminDocument | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return this.adminModel.findById(id).exec();
  }

  async countByRoleId(roleId: Types.ObjectId): Promise<number> {
    return this.adminModel.countDocuments({ roleId }).exec();
  }

  async listAdmins() {
    const docs = await this.adminModel
      .find()
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .exec();
    return docs.map((d) => this.serialize(d));
  }

  async getAdminById(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('حساب المشرف غير موجود.');
    }
    const doc = await this.adminModel.findById(id).select('-passwordHash').exec();
    if (!doc) {
      throw new NotFoundException('حساب المشرف غير موجود.');
    }
    return this.serialize(doc);
  }

  async createAdmin(data: {
    name: string;
    email: string;
    passwordHash: string;
    roleId: Types.ObjectId;
    status?: AdminAccountStatus;
    notes?: string;
  }): Promise<AdminDocument> {
    return this.adminModel.create({
      name: data.name.trim(),
      email: this.normalizeEmail(data.email),
      passwordHash: data.passwordHash,
      roleId: data.roleId,
      status: data.status || 'active',
      notes: data.notes?.trim() || '',
    });
  }

  async createAdminAccount(
    dto: CreateAdminDto,
    actor: AuthenticatedAdminContext,
    meta: RequestContextMeta,
  ) {
    const normalizedEmail = this.normalizeEmail(dto.email);
    const existing = await this.adminModel
      .findOne({ email: normalizedEmail })
      .exec();
    if (existing) {
      throw new ConflictException(
        'البريد الإلكتروني مستخدم بالفعل لحساب مشرف آخر.',
      );
    }

    const targetRole = await this.getRoleOrThrow(dto.roleId);
    if (
      targetRole.code === SUPER_ADMIN_ROLE_CODE &&
      actor.role?.code !== SUPER_ADMIN_ROLE_CODE
    ) {
      throw new ForbiddenException(
        'فقط المدير العام (Super Admin) يمكنه إنشاء حساب بدور المدير العام.',
      );
    }

    const passwordHash = await this.hashPassword(dto.password);
    let created: AdminDocument;
    try {
      created = await this.createAdmin({
        name: dto.name,
        email: normalizedEmail,
        passwordHash,
        roleId: targetRole._id,
        status: dto.status || 'active',
        notes: dto.notes,
      });
    } catch (err: unknown) {
      const mongoErr = err as { code?: number };
      if (mongoErr?.code === 11000) {
        throw new ConflictException(
          'البريد الإلكتروني مستخدم بالفعل لحساب مشرف آخر.',
        );
      }
      throw err;
    }

    await this.auditLogsService?.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'الإدارة والصلاحيات',
      action: 'إنشاء حساب مشرف',
      entityId: created._id.toString(),
      summary: `إنشاء حساب مشرف جديد (${created.email}) بدور ${targetRole.nameAr}.`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serialize(created);
  }

  async updateAdminAccount(
    id: string,
    dto: UpdateAdminDto,
    actor: AuthenticatedAdminContext,
    meta: RequestContextMeta,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('حساب المشرف غير موجود.');
    }
    const adminDoc = await this.adminModel.findById(id).exec();
    if (!adminDoc) {
      throw new NotFoundException('حساب المشرف غير موجود.');
    }

    const currentRole = await this.getRoleOrThrow(adminDoc.roleId.toString());
    if (
      currentRole.code === SUPER_ADMIN_ROLE_CODE &&
      actor.role?.code !== SUPER_ADMIN_ROLE_CODE
    ) {
      throw new ForbiddenException(
        'فقط المدير العام (Super Admin) يمكنه تعديل حساب مدير عام.',
      );
    }

    if (dto.email !== undefined) {
      const normalizedEmail = this.normalizeEmail(dto.email);
      if (normalizedEmail !== adminDoc.email) {
        const dup = await this.adminModel
          .findOne({ email: normalizedEmail, _id: { $ne: adminDoc._id } })
          .exec();
        if (dup) {
          throw new ConflictException(
            'البريد الإلكتروني مستخدم بالفعل لحساب مشرف آخر.',
          );
        }
        adminDoc.email = normalizedEmail;
      }
    }

    let roleChanged = false;
    if (dto.roleId !== undefined && dto.roleId !== adminDoc.roleId.toString()) {
      const nextRole = await this.getRoleOrThrow(dto.roleId);
      if (
        nextRole.code === SUPER_ADMIN_ROLE_CODE &&
        actor.role?.code !== SUPER_ADMIN_ROLE_CODE
      ) {
        throw new ForbiddenException(
          'فقط المدير العام (Super Admin) يمكنه تعيين دور المدير العام.',
        );
      }
      if (
        currentRole.code === SUPER_ADMIN_ROLE_CODE &&
        nextRole.code !== SUPER_ADMIN_ROLE_CODE
      ) {
        if (adminDoc._id.toString() === actor.id) {
          throw new BadRequestException(
            'لا يمكنك خفض صلاحية حسابك الشخصي من المدير العام.',
          );
        }
        const remaining = await this.countActiveSuperAdmins(adminDoc._id);
        if (remaining === 0) {
          throw new BadRequestException(
            'لا يمكن تغيير دور آخر مدير عام نشط في النظام.',
          );
        }
      }
      adminDoc.roleId = nextRole._id;
      roleChanged = true;
    }

    let statusChangedToBlocked = false;
    if (dto.status !== undefined && dto.status !== adminDoc.status) {
      if (adminDoc._id.toString() === actor.id && dto.status !== 'active') {
        throw new BadRequestException(
          'لا يمكنك تعطيل أو إيقاف حسابك الحالي.',
        );
      }
      if (
        currentRole.code === SUPER_ADMIN_ROLE_CODE &&
        dto.status !== 'active'
      ) {
        const remaining = await this.countActiveSuperAdmins(adminDoc._id);
        if (remaining === 0) {
          throw new BadRequestException(
            'لا يمكن إيقاف أو تعطيل آخر مدير عام نشط في النظام.',
          );
        }
      }
      adminDoc.status = dto.status;
      statusChangedToBlocked = dto.status !== 'active';
    }

    if (dto.name !== undefined) {
      adminDoc.name = dto.name.trim();
    }
    if (dto.notes !== undefined) {
      adminDoc.notes = dto.notes.trim();
    }

    let passwordUpdated = false;
    if (dto.password !== undefined && dto.password.trim().length > 0) {
      adminDoc.passwordHash = await this.hashPassword(dto.password);
      passwordUpdated = true;
    }

    await adminDoc.save();

    if (roleChanged || statusChangedToBlocked || passwordUpdated) {
      await this.revokeAllAdminSessions(adminDoc._id);
    }

    await this.auditLogsService?.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'الإدارة والصلاحيات',
      action: 'تحديث حساب مشرف',
      entityId: adminDoc._id.toString(),
      summary: `تحديث بيانات حساب المشرف (${adminDoc.email}).`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serialize(adminDoc);
  }

  async updateAdminStatus(
    id: string,
    status: AdminAccountStatus,
    actor: AuthenticatedAdminContext,
    meta: RequestContextMeta,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('حساب المشرف غير موجود.');
    }
    const adminDoc = await this.adminModel.findById(id).exec();
    if (!adminDoc) {
      throw new NotFoundException('حساب المشرف غير موجود.');
    }

    const currentRole = await this.getRoleOrThrow(adminDoc.roleId.toString());
    if (
      currentRole.code === SUPER_ADMIN_ROLE_CODE &&
      actor.role?.code !== SUPER_ADMIN_ROLE_CODE
    ) {
      throw new ForbiddenException(
        'فقط المدير العام (Super Admin) يمكنه تعديل حالة حساب مدير عام.',
      );
    }

    if (adminDoc._id.toString() === actor.id && status !== 'active') {
      throw new BadRequestException('لا يمكنك تعطيل أو إيقاف حسابك الحالي.');
    }

    if (currentRole.code === SUPER_ADMIN_ROLE_CODE && status !== 'active') {
      const remaining = await this.countActiveSuperAdmins(adminDoc._id);
      if (remaining === 0) {
        throw new BadRequestException(
          'لا يمكن إيقاف أو تعطيل آخر مدير عام نشط في النظام.',
        );
      }
    }

    adminDoc.status = status;
    await adminDoc.save();

    if (status !== 'active') {
      await this.revokeAllAdminSessions(adminDoc._id);
    }

    await this.auditLogsService?.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'الإدارة والصلاحيات',
      action: 'تغيير حالة حساب مشرف',
      entityId: adminDoc._id.toString(),
      summary: `تغيير حالة المشرف (${adminDoc.email}) إلى ${status}.`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serialize(adminDoc);
  }

  async deleteAdminAccount(
    id: string,
    actor: AuthenticatedAdminContext,
    meta: RequestContextMeta,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('حساب المشرف غير موجود.');
    }
    const adminDoc = await this.adminModel.findById(id).exec();
    if (!adminDoc) {
      throw new NotFoundException('حساب المشرف غير موجود.');
    }

    if (adminDoc._id.toString() === actor.id) {
      throw new BadRequestException('لا يمكنك حذف حسابك الحالي.');
    }

    const currentRole = await this.getRoleOrThrow(adminDoc.roleId.toString());
    if (currentRole.code === SUPER_ADMIN_ROLE_CODE) {
      throw new BadRequestException(
        'لا يمكن حذف حساب المدير العام (Super Admin).',
      );
    }

    await this.revokeAllAdminSessions(adminDoc._id);
    await this.adminModel.deleteOne({ _id: adminDoc._id }).exec();

    await this.auditLogsService?.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'الإدارة والصلاحيات',
      action: 'حذف حساب مشرف',
      entityId: adminDoc._id.toString(),
      summary: `حذف حساب المشرف (${adminDoc.email}).`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { deleted: true };
  }

  async recordFailedLoginAttempt(
    adminId: Types.ObjectId,
    maxAttempts: number,
    lockoutMinutes: number,
  ): Promise<void> {
    const admin = await this.adminModel.findById(adminId).exec();
    if (!admin) return;

    const nextAttempts = (admin.failedLoginAttempts || 0) + 1;
    const update: Record<string, unknown> = {
      failedLoginAttempts: nextAttempts,
    };
    if (nextAttempts >= maxAttempts) {
      update.lockedUntil = new Date(Date.now() + lockoutMinutes * 60 * 1000);
    }

    await this.adminModel.updateOne({ _id: adminId }, { $set: update }).exec();
  }

  async recordSuccessfulLogin(adminId: Types.ObjectId): Promise<void> {
    await this.adminModel
      .updateOne(
        { _id: adminId },
        {
          $set: {
            failedLoginAttempts: 0,
            lockedUntil: null,
            lastLoginAt: new Date(),
          },
        },
      )
      .exec();
  }

  async createSession(data: {
    adminId: Types.ObjectId;
    refreshTokenHash: string;
    rememberMe: boolean;
    expiresAt: Date;
    userAgent: string;
    ipAddress: string;
  }): Promise<AdminSessionDocument> {
    return this.sessionModel.create({
      adminId: data.adminId,
      refreshTokenHash: data.refreshTokenHash,
      rememberMe: data.rememberMe,
      expiresAt: data.expiresAt,
      revokedAt: null,
      lastUsedAt: new Date(),
      userAgent: data.userAgent,
      ipAddress: data.ipAddress,
    });
  }

  async findSessionByIdWithHash(
    sessionId: string,
  ): Promise<AdminSessionDocument | null> {
    if (!Types.ObjectId.isValid(sessionId)) return null;
    return this.sessionModel
      .findById(sessionId)
      .select('+refreshTokenHash')
      .exec();
  }

  async findActiveSessionById(
    sessionId: string,
  ): Promise<AdminSessionDocument | null> {
    if (!Types.ObjectId.isValid(sessionId)) return null;
    const session = await this.sessionModel.findById(sessionId).exec();
    if (!session || session.revokedAt !== null) {
      return null;
    }
    if (session.expiresAt.getTime() <= Date.now()) {
      await this.deleteSession(session._id);
      return null;
    }
    return session;
  }

  async rotateSessionRefreshToken(
    sessionId: Types.ObjectId,
    newRefreshTokenHash: string,
    newExpiresAt: Date,
    meta: { userAgent: string; ipAddress: string },
  ): Promise<void> {
    await this.sessionModel
      .updateOne(
        { _id: sessionId, revokedAt: null },
        {
          $set: {
            refreshTokenHash: newRefreshTokenHash,
            expiresAt: newExpiresAt,
            lastUsedAt: new Date(),
            userAgent: meta.userAgent,
            ipAddress: meta.ipAddress,
          },
        },
      )
      .exec();
  }

  async deleteSession(sessionId: string | Types.ObjectId): Promise<void> {
    if (!Types.ObjectId.isValid(sessionId)) return;
    await this.sessionModel.deleteOne({ _id: sessionId }).exec();
  }

  async revokeSession(sessionId: string | Types.ObjectId): Promise<void> {
    if (!Types.ObjectId.isValid(sessionId)) return;
    await this.sessionModel
      .updateOne(
        { _id: sessionId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      )
      .exec();
  }

  async revokeAllAdminSessions(
    adminId: string | Types.ObjectId,
  ): Promise<number> {
    if (!Types.ObjectId.isValid(adminId)) return 0;
    const result = await this.sessionModel
      .updateMany(
        { adminId: new Types.ObjectId(adminId), revokedAt: null },
        { $set: { revokedAt: new Date() } },
      )
      .exec();
    return result.modifiedCount;
  }
}
