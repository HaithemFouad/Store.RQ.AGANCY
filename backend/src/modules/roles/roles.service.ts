import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  ALL_ADMIN_PERMISSION_IDS,
  SUPER_ADMIN_ROLE_CODE,
} from '../../common/constants/rbac.constants';
import { Role, RoleDocument } from './schemas/role.schema';

@Injectable()
export class RolesService {
  constructor(
    @InjectModel(Role.name) private readonly roleModel: Model<RoleDocument>,
  ) {}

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
}
