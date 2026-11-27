import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Logger, ValidationPipe, type RawBodyRequest } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { text, type Request } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { SecurityBanService } from './common/security/security-ban.service';
import { SecurityEventsService } from './common/security/security-events.service';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
  });
  const configService = app.get(ConfigService);

 
const uploadsRoot = join(process.cwd(), 'uploads');

for (const sub of ['avatars', 'banners', 'products', 'receipts']) {
  const dir = join(uploadsRoot, sub);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

// Private receipt storage
const privateReceiptsRoot = join(
  process.cwd(),
  'storage',
  'receipts',
);

if (!existsSync(privateReceiptsRoot)) {
  mkdirSync(privateReceiptsRoot, { recursive: true });
}


  app.setGlobalPrefix('api/v1');
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.useStaticAssets(uploadsRoot, {
    prefix: '/uploads/',
    maxAge: '365d',
    immutable: true,
    index: false,
    redirect: false,
    dotfiles: 'ignore',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  });
  app.useBodyParser('json', { limit: '1mb' });
  app.useBodyParser('urlencoded', { extended: true, limit: '1mb' });
  app.use(
    text({
      limit: '100kb',
      type: ['text/plain', 'text/*'],
      verify: (req, _res, buf) => {
        (req as RawBodyRequest<Request>).rawBody = buf;
      },
    }),
  );
  app.use(cookieParser());

  const nodeEnv = configService.get<string>('nodeEnv') || 'development';
  const configuredCorsOrigins = configService.get<string[]>('corsOrigins');
  const corsOrigins =
    configuredCorsOrigins && configuredCorsOrigins.length > 0
      ? configuredCorsOrigins
      : nodeEnv === 'production'
        ? (() => {
            throw new Error(
              'CORS_ORIGINS must be configured with at least one valid origin in production.',
            );
          })()
        : ['http://localhost:3000'];

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin || corsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  app.useGlobalFilters(
    new AllExceptionsFilter(
      app.get(SecurityBanService),
      app.get(SecurityEventsService),
    ),
  );

  if (configService.get<string>('nodeEnv') !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Rokn Rawqan Store Admin API')
      .setDescription('Admin Authentication, RBAC & Session Management API')
      .setVersion('1.0')
      .addCookieAuth('rq_admin_access')
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = configService.get<number>('port') || 4000;
  await app.listen(port, '0.0.0.0');
  logger.log(`Backend running on http://localhost:${port}/api/v1`);
}

void bootstrap();
