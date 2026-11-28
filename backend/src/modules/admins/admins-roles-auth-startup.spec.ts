import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { existsSync } from 'fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import configuration from '../../config/configuration';
import { AdminsModule } from './admins.module';
import { AdminsService } from './admins.service';
import { AuthModule } from '../auth/auth.module';
import { AuthService } from '../auth/auth.service';
import { RolesModule } from '../roles/roles.module';
import { RolesService } from '../roles/roles.service';

describe('AdminsModule + RolesModule + AuthModule Circular Dependency Startup', () => {
  let mongod: MongoMemoryServer;
  let app: import('@nestjs/common').INestApplication;

  beforeAll(async () => {
    const localMongod =
      'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe';
    const systemBinary =
      process.env.MONGOMS_SYSTEM_BINARY ||
      (existsSync(localMongod) ? localMongod : undefined);
    mongod = await MongoMemoryServer.create(
      systemBinary ? { binary: { systemBinary } } : undefined,
    );

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [configuration],
        }),
        MongooseModule.forRoot(mongod.getUri()),
        AdminsModule,
        RolesModule,
        AuthModule,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  }, 60_000);

  afterAll(async () => {
    await app?.close();
    await mongoose.disconnect();
    await mongod?.stop();
  });

  it('initializes AdminsModule, RolesModule, and AuthModule without UndefinedModuleException', () => {
    expect(app.get(AdminsService)).toBeDefined();
    expect(app.get(RolesService)).toBeDefined();
    expect(app.get(AuthService)).toBeDefined();
  });

  it('registers roles and auth routes with active guards', async () => {
    const rolesRes = await request(app.getHttpServer()).get('/api/v1/admin/roles');
    expect(rolesRes.status).toBe(401);

    const authMeRes = await request(app.getHttpServer()).get('/api/v1/admin/auth/me');
    expect(authMeRes.status).toBe(401);
  });
});
