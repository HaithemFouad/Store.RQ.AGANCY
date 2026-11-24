jest.mock('@nestjs/cache-manager', () => ({
  CACHE_MANAGER: 'CACHE_MANAGER',
}));

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { NoSqlInjectionMiddleware } from '../src/common/middleware/nosql-injection.middleware';
import { CustomerAuthController } from '../src/modules/customer-auth/customer-auth.controller';
import { CustomerAuthService } from '../src/modules/customer-auth/customer-auth.service';
import { PublicStoreController } from '../src/modules/store/public-store.controller';
import { StoreService } from '../src/modules/store/store.service';

describe('Input Hardening (e2e)', () => {
  let app: INestApplication;

  const authServiceMock = {
    login: jest.fn().mockResolvedValue({
      accessToken: 'tok',
      customer: { id: '1', email: 'user@example.com' },
    }),
    setCustomerCookie: jest.fn(),
  };

  const storeServiceMock = {
    searchPublicProducts: jest.fn().mockResolvedValue({ products: [] }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [CustomerAuthController, PublicStoreController],
      providers: [
        { provide: CustomerAuthService, useValue: authServiceMock },
        { provide: StoreService, useValue: storeServiceMock },
        { provide: ConfigService, useValue: { get: () => undefined } },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    const middleware = new NoSqlInjectionMiddleware();
    app.use((req: any, res: any, next: any) => middleware.use(req, res, next));
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects {"$ne": ""}, {"$gt": ""}, nested $ keys, and arrays in login with 400 and never hits service', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: { $ne: '' }, password: 'Password123!' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: { $gt: '' }, password: 'Password123!' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        identifier: 'user@example.com',
        nested: { $where: '1==1' },
        password: 'Password123!',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: ['user@example.com'], password: 'Password123!' })
      .expect(400);

    expect(authServiceMock.login).not.toHaveBeenCalled();
  });

  it('rejects XSS and SQL-like payloads on search endpoint with 400', async () => {
    await request(app.getHttpServer())
      .get('/store/products/search')
      .query({ q: '<script>alert(1)</script>' })
      .expect(400);

    await request(app.getHttpServer())
      .get('/store/products/search')
      .query({ q: "' OR 1=1 --" })
      .expect(400);

    expect(storeServiceMock.searchPublicProducts).not.toHaveBeenCalled();
  });

  it('allows normal symbol-containing passwords on login and normal Arabic/English search', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        identifier: 'user@example.com',
        password: 'P@ssw0rd!$#%^&*()_+',
      })
      .expect(200);

    expect(authServiceMock.login).toHaveBeenCalledWith(
      expect.objectContaining({
        identifier: 'user@example.com',
        password: 'P@ssw0rd!$#%^&*()_+',
      }),
      expect.anything(),
    );

    await request(app.getHttpServer())
      .get('/store/products/search')
      .query({ q: 'شحن شدات 100' })
      .expect(200);

    expect(storeServiceMock.searchPublicProducts).toHaveBeenCalledWith(
      expect.objectContaining({ q: 'شحن شدات 100' }),
    );
  });
});
