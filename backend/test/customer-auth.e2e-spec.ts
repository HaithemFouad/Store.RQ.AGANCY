import { INestApplication, ValidationPipe } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { Model } from 'mongoose';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { CUSTOMER_ACCESS_COOKIE } from '../src/modules/customer-auth/customer-auth.service';
import { CustomerEmailService } from '../src/modules/customer-auth/email.service';
import { PendingRegistration } from '../src/modules/customer-auth/schemas/pending-registration.schema';
import { CustomerWallet } from '../src/modules/customers/schemas/customer-wallet.schema';
import { Customer } from '../src/modules/customers/schemas/customer.schema';

function extractCookieValue(
  setCookieHeaders: string[] | string | undefined,
  name: string,
): string | null {
  if (!setCookieHeaders) return null;
  const arr = Array.isArray(setCookieHeaders)
    ? setCookieHeaders
    : [setCookieHeaders];
  for (const cookie of arr) {
    const [pair] = cookie.split(';');
    const idx = pair.indexOf('=');
    if (idx > 0 && pair.slice(0, idx).trim() === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}

describe('Customer Registration, OTP & Login (e2e)', () => {
  let app: INestApplication;
  let customerModel: Model<Customer>;
  let walletModel: Model<CustomerWallet>;
  let pendingModel: Model<PendingRegistration>;
  let capturedOtp = '';
  const testEmail = 'customer-auth-e2e@roknrawqan.test';
  const testUsername = 'cust_e2e_user';

  beforeAll(async () => {
    process.env.THROTTLE_LIMIT = '1000';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(CustomerEmailService)
      .useValue({
        sendVerificationOtp: jest.fn(
          async (params: { code: string }) => {
            capturedOtp = params.code;
          },
        ),
      })
      .compile();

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

    customerModel = moduleFixture.get<Model<Customer>>(
      getModelToken(Customer.name),
    );
    walletModel = moduleFixture.get<Model<CustomerWallet>>(
      getModelToken(CustomerWallet.name),
    );
    pendingModel = moduleFixture.get<Model<PendingRegistration>>(
      getModelToken(PendingRegistration.name),
    );

    const existing = await customerModel.findOne({ email: testEmail }).exec();
    if (existing) {
      await walletModel.deleteMany({ customerId: existing._id });
      await customerModel.deleteOne({ _id: existing._id });
    }
    await pendingModel.deleteMany({ email: testEmail });
  });

  afterAll(async () => {
    const created = await customerModel.findOne({ email: testEmail }).exec();
    if (created) {
      await walletModel.deleteMany({ customerId: created._id });
      await customerModel.deleteOne({ _id: created._id });
    }
    await pendingModel.deleteMany({ email: testEmail });
    await app.close();
  });

  it('registers a customer with OTP, verifies, logs in, and reads /auth/me', async () => {
    // 1. Start registration
    const startRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register/start')
      .send({
        firstName: 'أحمد',
        lastName: 'علي',
        email: testEmail,
        username: testUsername,
        password: 'TestPass@123',
        countryName: 'مصر',
        phone: '+201001234567',
        currency: 'USD',
      })
      .expect(200);

    expect(startRes.body.ok).toBe(true);
    expect(capturedOtp).toMatch(/^[0-9]{6}$/);

    // 2. Wrong OTP fails with 400
    await request(app.getHttpServer())
      .post('/api/v1/auth/register/verify')
      .send({
        email: testEmail,
        code: capturedOtp === '000000' ? '111111' : '000000',
      })
      .expect(400);

    // 3. Correct OTP verifies, creates customer + wallet, and sets cookie
    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register/verify')
      .send({
        email: testEmail,
        code: capturedOtp,
      })
      .expect(200);

    expect(verifyRes.body.customer.email).toBe(testEmail);
    expect(verifyRes.body.customer.username).toBe(testUsername);
    expect(verifyRes.body.customer.emailVerified).toBe(true);
    expect(verifyRes.body.customer.walletBalance).toBe(0);

    // 4. Duplicate email rejected with 409
    await request(app.getHttpServer())
      .post('/api/v1/auth/register/start')
      .send({
        firstName: 'أحمد',
        lastName: 'علي',
        email: testEmail,
        username: 'another_user',
        password: 'TestPass@123',
        phone: '+201001234567',
      })
      .expect(409);

    // 5. Wrong password login rejected with 401
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        identifier: testUsername,
        password: 'WrongPassword123!',
      })
      .expect(401);

    // 6. Login by username succeeds and sets cookie
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        identifier: testUsername,
        password: 'TestPass@123',
        rememberMe: true,
      })
      .expect(200);

    const customerCookie = extractCookieValue(
      loginRes.headers['set-cookie'],
      CUSTOMER_ACCESS_COOKIE,
    );
    expect(customerCookie).toBeTruthy();

    // 7. GET /auth/me returns profile
    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', [`${CUSTOMER_ACCESS_COOKIE}=${customerCookie}`])
      .expect(200);

    expect(meRes.body.customer.email).toBe(testEmail);
    expect(meRes.body.customer.username).toBe(testUsername);
  });
});
