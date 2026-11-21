import { INestApplication, ValidationPipe } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import * as argon2 from 'argon2';
import cookieParser from 'cookie-parser';
import { Model, Types } from 'mongoose';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import {
  ADMIN_ACCESS_COOKIE,
  ADMIN_CSRF_COOKIE,
} from '../src/common/guards/admin-jwt.guard';
import { Admin, AdminDocument } from '../src/modules/admins/schemas/admin.schema';
import {
  AdminSession,
  AdminSessionDocument,
} from '../src/modules/admins/schemas/admin-session.schema';
import {
  AuditLog,
  AuditLogDocument,
} from '../src/modules/audit-logs/schemas/audit-log.schema';
import { Customer, CustomerDocument } from '../src/modules/customers/schemas/customer.schema';
import {
  CustomerDeposit,
  CustomerDepositDocument,
} from '../src/modules/customers/schemas/customer-deposit.schema';
import {
  CustomerOrder,
  CustomerOrderDocument,
} from '../src/modules/customers/schemas/customer-order.schema';
import {
  CustomerWallet,
  CustomerWalletDocument,
} from '../src/modules/customers/schemas/customer-wallet.schema';
import {
  WalletTransaction,
  WalletTransactionDocument,
} from '../src/modules/customers/schemas/wallet-transaction.schema';
import { RolesService } from '../src/modules/roles/roles.service';
import { Role, RoleDocument } from '../src/modules/roles/schemas/role.schema';

function extractCookieValue(
  setCookieHeaders: string[] | string | undefined,
  cookieName: string,
): string | undefined {
  if (!setCookieHeaders) return undefined;
  const headers = Array.isArray(setCookieHeaders)
    ? setCookieHeaders
    : [setCookieHeaders];
  for (const h of headers) {
    if (h.startsWith(`${cookieName}=`)) {
      return h.split(';')[0].slice(cookieName.length + 1);
    }
  }
  return undefined;
}

describe('Customers Management, Wallets, Deposits & Orders Integration (e2e)', () => {
  let app: INestApplication;
  let adminModel: Model<AdminDocument>;
  let sessionModel: Model<AdminSessionDocument>;
  let roleModel: Model<RoleDocument>;
  let auditModel: Model<AuditLogDocument>;
  let customerModel: Model<CustomerDocument>;
  let walletModel: Model<CustomerWalletDocument>;
  let txModel: Model<WalletTransactionDocument>;
  let depositModel: Model<CustomerDepositDocument>;
  let orderModel: Model<CustomerOrderDocument>;

  let accessCookie = '';
  let csrfCookie = '';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();

    adminModel = moduleFixture.get<Model<AdminDocument>>(
      getModelToken(Admin.name),
    );
    sessionModel = moduleFixture.get<Model<AdminSessionDocument>>(
      getModelToken(AdminSession.name),
    );
    roleModel = moduleFixture.get<Model<RoleDocument>>(getModelToken(Role.name));
    auditModel = moduleFixture.get<Model<AuditLogDocument>>(
      getModelToken(AuditLog.name),
    );
    customerModel = moduleFixture.get<Model<CustomerDocument>>(
      getModelToken(Customer.name),
    );
    walletModel = moduleFixture.get<Model<CustomerWalletDocument>>(
      getModelToken(CustomerWallet.name),
    );
    txModel = moduleFixture.get<Model<WalletTransactionDocument>>(
      getModelToken(WalletTransaction.name),
    );
    depositModel = moduleFixture.get<Model<CustomerDepositDocument>>(
      getModelToken(CustomerDeposit.name),
    );
    orderModel = moduleFixture.get<Model<CustomerOrderDocument>>(
      getModelToken(CustomerOrder.name),
    );

    const rolesService = moduleFixture.get<RolesService>(RolesService);
    const superRole = await rolesService.ensureSuperAdminRole();

    await Promise.all([
      customerModel.deleteMany({}),
      walletModel.deleteMany({}),
      txModel.deleteMany({}),
      depositModel.deleteMany({}),
      orderModel.deleteMany({}),
      roleModel.deleteMany({ code: 'limited_cust_test' }),
      adminModel.deleteMany({ email: 'customers-test@roknrawqan.test' }),
      adminModel.deleteMany({ email: 'limited-cust@roknrawqan.test' }),
    ]);

    const passwordHash = await argon2.hash('CustomersPass123!');
    await adminModel.create({
      name: 'Customers Test Admin',
      email: 'customers-test@roknrawqan.test',
      passwordHash,
      roleId: superRole._id,
      status: 'active',
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({
        email: 'customers-test@roknrawqan.test',
        password: 'CustomersPass123!',
      })
      .expect(200);

    accessCookie = extractCookieValue(
      loginRes.headers['set-cookie'],
      ADMIN_ACCESS_COOKIE,
    )!;
    csrfCookie = extractCookieValue(
      loginRes.headers['set-cookie'],
      ADMIN_CSRF_COOKIE,
    )!;
  });

  afterAll(async () => {
    await Promise.all([
      customerModel.deleteMany({}),
      walletModel.deleteMany({}),
      txModel.deleteMany({}),
      depositModel.deleteMany({}),
      orderModel.deleteMany({}),
      sessionModel.deleteMany({}),
      roleModel.deleteMany({ code: 'limited_cust_test' }),
      adminModel.deleteMany({ email: 'customers-test@roknrawqan.test' }),
      adminModel.deleteMany({ email: 'limited-cust@roknrawqan.test' }),
    ]);
    await app.close();
  });

  let customerId1 = '';
  let customerCode1 = '';

  it('1-4. Creates customer with auto-created wallet and enforces unique email, customerCode & single wallet per customer', async () => {
    const res1 = await request(app.getHttpServer())
      .post('/api/v1/admin/customers')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({
        customerCode: 'CUS-9001',
        displayName: 'أحمد محمود',
        email: 'ahmed@example.com',
        phone: '01011223344',
        role: 'VIP',
        tier: 'GOLD',
        initialBalance: 100,
      })
      .expect(201);

    customerId1 = res1.body.customer.id;
    customerCode1 = res1.body.customer.customerCode;
    expect(customerCode1).toBe('CUS-9001');
    expect(res1.body.customer.walletBalance).toBe(100);

    // Duplicate email -> 409
    await request(app.getHttpServer())
      .post('/api/v1/admin/customers')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({
        displayName: 'Duplicate Email',
        email: 'AHMED@example.com',
      })
      .expect(409);

    // Duplicate customerCode -> 409
    await request(app.getHttpServer())
      .post('/api/v1/admin/customers')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({
        customerCode: 'CUS-9001',
        displayName: 'Duplicate Code',
        email: 'other@example.com',
      })
      .expect(409);

    // Prevent second wallet for same customer in MongoDB
    await expect(
      walletModel.create({
        customerId: new Types.ObjectId(customerId1),
        balance: 0,
      }),
    ).rejects.toThrow(/E11000|duplicate key/i);
  });

  it('5-6 & 12. Updates customer, changes status, and supports Search, Filters & Pagination with real KPIs', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/admin/customers')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({
        customerCode: 'CUS-9002',
        displayName: 'سارة علي',
        email: 'sara@example.com',
        phone: '01155667788',
        role: 'CUSTOMER',
        tier: 'BRONZE',
      })
      .expect(201);

    const patchRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/customers/${customerId1}`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({ displayName: 'أحمد محمود المعدل' })
      .expect(200);
    expect(patchRes.body.customer.displayName).toBe('أحمد محمود المعدل');

    const statusRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/customers/${customerId1}/status`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({ status: 'suspended', reason: 'مراجعة أمنية' })
      .expect(200);
    expect(statusRes.body.customer.status).toBe('suspended');

    // Re-activate for subsequent financial tests
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/customers/${customerId1}/status`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({ status: 'active' })
      .expect(200);

    // Search + Pagination
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/admin/customers?search=CUS-9001&page=1&limit=1')
      .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
      .expect(200);

    expect(listRes.body.customers).toHaveLength(1);
    expect(listRes.body.customers[0].customerCode).toBe('CUS-9001');
    expect(listRes.body.pagination.total).toBe(1);
    expect(listRes.body.stats.total).toBe(2);
    expect(listRes.body.stats.vipCount).toBe(1);
  });

  it('8-11 & 14. Handles atomic wallet credit/debit, idempotency, single-approve deposit, order creation & cross-module links + Audit Logs', async () => {
    // 8 & 9. Credit with idempotencyKey -> calling twice credits once!
    const cred1 = await request(app.getHttpServer())
      .post(`/api/v1/admin/customers/${customerId1}/wallet/credit`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({ amount: 250, idempotencyKey: 'idem-credit-1' })
      .expect(201);
    expect(cred1.body.wallet.balance).toBe(350);

    const cred2 = await request(app.getHttpServer())
      .post(`/api/v1/admin/customers/${customerId1}/wallet/credit`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({ amount: 250, idempotencyKey: 'idem-credit-1' })
      .expect(201);
    expect(cred2.body.duplicate).toBe(true);
    expect(cred2.body.wallet.balance).toBe(350);

    // Debit exceeding balance -> 400
    await request(app.getHttpServer())
      .post(`/api/v1/admin/customers/${customerId1}/wallet/debit`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({ amount: 9999 })
      .expect(400);

    // 10. Create Deposit & Approve once (second approve must be idempotent/no double credit)
    const depCreate = await request(app.getHttpServer())
      .post('/api/v1/admin/deposits')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({
        customerId: customerId1,
        amount: 150,
        paymentMethod: 'فودافون كاش',
        transactionReference: 'VF-7788',
      })
      .expect(201);

    const depositId = depCreate.body.deposit.id;

    const app1 = await request(app.getHttpServer())
      .post(`/api/v1/admin/deposits/${depositId}/approve`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({})
      .expect(201);
    expect(app1.body.alreadyApproved).toBe(false);

    const app2 = await request(app.getHttpServer())
      .post(`/api/v1/admin/deposits/${depositId}/approve`)
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({})
      .expect(201);
    expect(app2.body.alreadyApproved).toBe(true);

    // Balance should be 350 + 150 = 500
    const walletRes = await request(app.getHttpServer())
      .get(`/api/v1/admin/wallets/${customerId1}`)
      .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
      .expect(200);
    expect(walletRes.body.wallet.balance).toBe(500);
    expect(walletRes.body.wallet.customerCode).toBe('CUS-9001');

    // 11. Create Order & check unified customer data in orders & dashboard
    const ordRes = await request(app.getHttpServer())
      .post('/api/v1/admin/orders')
      .set('Cookie', [
        `${ADMIN_ACCESS_COOKIE}=${accessCookie}`,
        `${ADMIN_CSRF_COOKIE}=${csrfCookie}`,
      ])
      .set('X-CSRF-Token', csrfCookie)
      .send({
        customerId: customerId1,
        productId: 'pubg-60',
        productName: 'PUBG 60 UC',
        originalPrice: 120,
        finalPrice: 120,
      })
      .expect(201);
    expect(ordRes.body.order.customerId).toBe(customerId1);
    expect(ordRes.body.order.customerCode).toBe('CUS-9001');

    const dashRes = await request(app.getHttpServer())
      .get('/api/v1/admin/dashboard/overview')
      .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${accessCookie}`])
      .expect(200);
    expect(dashRes.body.kpis.totalCustomersCount).toBe(2);
    expect(dashRes.body.kpis.totalWalletsBalanceEgp).toBe(380);

    // 14. Verify Audit Logs recorded customer & financial actions
    const logs = await auditModel
      .find({ entityId: customerId1 })
      .exec();
    expect(logs.length).toBeGreaterThanOrEqual(2);
  });

  it('7. Enforces RBAC permissions on customer & financial endpoints', async () => {
    const limitedRole = await roleModel.create({
      code: 'limited_cust_test',
      nameAr: 'دور محدود',
      nameEn: 'Limited Role',
      permissions: ['sub:overview:kpis'],
      isSystem: false,
    });
    const passwordHash = await argon2.hash('LimitedCust123!');
    await adminModel.create({
      name: 'Limited Admin',
      email: 'limited-cust@roknrawqan.test',
      passwordHash,
      roleId: limitedRole._id,
      status: 'active',
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({
        email: 'limited-cust@roknrawqan.test',
        password: 'LimitedCust123!',
      })
      .expect(200);

    const limitedAccess = extractCookieValue(
      loginRes.headers['set-cookie'],
      ADMIN_ACCESS_COOKIE,
    )!;

    await request(app.getHttpServer())
      .get('/api/v1/admin/customers')
      .set('Cookie', [`${ADMIN_ACCESS_COOKIE}=${limitedAccess}`])
      .expect(403);
  });
});
