import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuditLog, AuditLogDocument } from './schemas/audit-log.schema';

@Injectable()
export class AuditLogsService {
  private readonly logger = new Logger(AuditLogsService.name);

  constructor(
    @InjectModel(AuditLog.name)
    private readonly auditLogModel: Model<AuditLogDocument>,
  ) {}

  async record(entry: {
    actorId?: Types.ObjectId | string | null;
    actorEmail?: string;
    module: string;
    action: string;
    entityId?: string;
    summary: string;
    result: 'success' | 'failed';
    ipAddress?: string;
    userAgent?: string;
  }): Promise<void> {
    try {
      const actorObjectId =
        entry.actorId && Types.ObjectId.isValid(entry.actorId)
          ? new Types.ObjectId(entry.actorId)
          : null;

      await this.auditLogModel.create({
        actorId: actorObjectId,
        actorEmail: entry.actorEmail?.trim().toLowerCase() || '',
        module: entry.module,
        action: entry.action,
        entityId: entry.entityId || '',
        summary: entry.summary,
        result: entry.result,
        ipAddress: entry.ipAddress || '',
        userAgent: entry.userAgent || '',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      this.logger.error(`Failed to write audit log: ${message}`);
    }
  }
}
