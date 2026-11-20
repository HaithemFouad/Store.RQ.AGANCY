import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Admin, AdminDocument } from './schemas/admin.schema';
import {
  AdminSession,
  AdminSessionDocument,
} from './schemas/admin-session.schema';

@Injectable()
export class AdminsService {
  constructor(
    @InjectModel(Admin.name) private readonly adminModel: Model<AdminDocument>,
    @InjectModel(AdminSession.name)
    private readonly sessionModel: Model<AdminSessionDocument>,
  ) {}

  normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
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

  async createAdmin(data: {
    name: string;
    email: string;
    passwordHash: string;
    roleId: Types.ObjectId;
    status?: 'active' | 'inactive' | 'suspended';
  }): Promise<AdminDocument> {
    return this.adminModel.create({
      name: data.name.trim(),
      email: this.normalizeEmail(data.email),
      passwordHash: data.passwordHash,
      roleId: data.roleId,
      status: data.status || 'active',
    });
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
