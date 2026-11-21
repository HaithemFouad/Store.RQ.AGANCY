import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  ALL_ADMIN_PERMISSION_IDS,
  SUPER_ADMIN_ROLE_CODE,
} from '../../common/constants/rbac.constants';
import { Admin, type AdminDocument } from '../admins/schemas/admin.schema';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateRoleDto, UpdateRoleDto } from './dto/role.dto';
import { Role, RoleDocument } from './schemas/role.schema';

interface RequestContextMeta {
  actorId?: string;
  actorEmail?: string;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class RolesService {
  constructor(
    @InjectModel(Role.name) private readonly roleModel: Model<RoleDocument>,
    @InjectModel(Admin.name) private readonly adminModel: Model<AdminDocument>,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  private serialize(doc: RoleDocument) {
    return {
      id: doc._id.toString(),
      code: doc.code,
      nameAr: doc.nameAr,
      nameEn: doc.nameEn || undefined,
      description: doc.description || '',
      status: doc.status || 'active',
      permissionIds: Array.isArray(doc.permissionIds) ? doc.permissionIds : [],
      isSystem: doc.code === SUPER_ADMIN_ROLE_CODE,
      createdAt: doc.createdAt ? doc.createdAt.toISOString() : new Date().toISOString(),
      updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : undefined,
    };
  }

  async findById(id: string | Types.ObjectId): Promise<RoleDocument | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return this.roleModel.findById(id).exec();
  }

  async findByCode(code: string): Promise<RoleDocument | null> {
    return this.roleModel
      .findOne({ code: code.trim().toUpperCase() })
      .exec();
  }

  async ensureSuperAdminRole(): Promise<RoleDocument> {
    const existing = await this.findByCode(SUPER_ADMIN_ROLE_CODE);
    if (existing) {
      return existing;
    }

    return this.roleModel.create({
      code: SUPER_ADMIN_ROLE_CODE,
      nameAr: 'المدير العام (Super Admin)',
      nameEn: 'Super Administrator',
      description:
        'صلاحية كاملة وغير مقيدة لجميع صفحات لوحة التحكم، العمليات المالية، وإدارة المشرفين.',
      status: 'active',
      permissionIds: [...ALL_ADMIN_PERMISSION_IDS],
    });
  }

  async listRoles() {
    const docs = await this.roleModel.find().sort({ createdAt: 1 }).exec();
    return docs.map((d) => this.serialize(d));
  }

  async getRoleById(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('الدور الإداري غير موجود.');
    }
    const doc = await this.roleModel.findById(id).exec();
    if (!doc) {
      throw new NotFoundException('الدور الإداري غير موجود.');
    }
    return this.serialize(doc);
  }

  async createRole(dto: CreateRoleDto, meta: RequestContextMeta) {
    const rawCode =
      dto.code?.trim() ||
      dto.nameEn?.trim().replace(/[^a-zA-Z0-9]+/g, '_') ||
      `ROLE_${Date.now().toString(36)}`;
    const normalizedCode = rawCode.toUpperCase();

    const dup = await this.findByCode(normalizedCode);
    if (dup) {
      throw new ConflictException('كود الدور مستخدم بالفعل.');
    }

    const uniquePerms = Array.from(new Set(dto.permissionIds ?? []));
    const created = await this.roleModel.create({
      code: normalizedCode,
      nameAr: dto.nameAr.trim(),
      nameEn: dto.nameEn?.trim() || undefined,
      description: dto.description?.trim() ?? '',
      status: dto.status ?? 'active',
      permissionIds: uniquePerms,
    });

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'roles',
      action: 'role.create',
      entityId: created._id.toString(),
      summary: `إنشاء دور إداري جديد: ${created.nameAr} (${created.code})`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serialize(created);
  }

  async updateRole(id: string, dto: UpdateRoleDto, meta: RequestContextMeta) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('الدور الإداري غير موجود.');
    }
    const doc = await this.roleModel.findById(id).exec();
    if (!doc) {
      throw new NotFoundException('الدور الإداري غير موجود.');
    }

    if (
      doc.code === SUPER_ADMIN_ROLE_CODE &&
      dto.status &&
      dto.status !== 'active'
    ) {
      throw new BadRequestException('لا يمكن تعطيل دور المدير العام.');
    }

    if (dto.nameAr !== undefined) doc.nameAr = dto.nameAr.trim();
    if (dto.nameEn !== undefined) doc.nameEn = dto.nameEn.trim() || undefined;
    if (dto.description !== undefined) doc.description = dto.description.trim();
    if (dto.status !== undefined) doc.status = dto.status;
    if (dto.permissionIds !== undefined) {
      doc.permissionIds = Array.from(new Set(dto.permissionIds));
    }

    await doc.save();

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'roles',
      action: 'role.update',
      entityId: doc._id.toString(),
      summary: `تحديث الدور الإداري والصلاحيات: ${doc.nameAr} (${doc.code})`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serialize(doc);
  }

  async updateRoleStatus(
    id: string,
    status: 'active' | 'inactive' | 'suspended',
    meta: RequestContextMeta,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('الدور الإداري غير موجود.');
    }
    const doc = await this.roleModel.findById(id).exec();
    if (!doc) {
      throw new NotFoundException('الدور الإداري غير موجود.');
    }

    if (doc.code === SUPER_ADMIN_ROLE_CODE && status !== 'active') {
      throw new BadRequestException('لا يمكن تعطيل دور المدير العام.');
    }

    doc.status = status;
    await doc.save();

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'roles',
      action: 'role.status',
      entityId: doc._id.toString(),
      summary: `تغيير حالة الدور (${doc.nameAr}) إلى ${status}`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serialize(doc);
  }

  async deleteRole(id: string, meta: RequestContextMeta) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('الدور الإداري غير موجود.');
    }
    const doc = await this.roleModel.findById(id).exec();
    if (!doc) {
      throw new NotFoundException('الدور الإداري غير موجود.');
    }

    if (doc.code === SUPER_ADMIN_ROLE_CODE) {
      throw new BadRequestException('لا يمكن حذف دور المدير العام.');
    }

    const assignedCount = await this.adminModel
      .countDocuments({ roleId: doc._id })
      .exec();
    if (assignedCount > 0) {
      throw new ConflictException(
        'لا يمكن حذف دور مرتبط بمستخدمين إداريين حاليين.',
      );
    }

    await this.roleModel.deleteOne({ _id: doc._id }).exec();

    await this.auditLogsService.record({
      actorId: meta.actorId,
      actorEmail: meta.actorEmail,
      module: 'roles',
      action: 'role.delete',
      entityId: doc._id.toString(),
      summary: `حذف الدور الإداري: ${doc.nameAr} (${doc.code})`,
      result: 'success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { deleted: true };
  }
}
