import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminsService } from './admins.service';
import { Admin, AdminSchema } from './schemas/admin.schema';
import {
  AdminSession,
  AdminSessionSchema,
} from './schemas/admin-session.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Admin.name, schema: AdminSchema },
      { name: AdminSession.name, schema: AdminSessionSchema },
    ]),
  ],
  providers: [AdminsService],
  exports: [AdminsService, MongooseModule],
})
export class AdminsModule {}
