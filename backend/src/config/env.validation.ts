import { plainToInstance } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
  MinLength,
  ValidateIf,
  validateSync,
} from 'class-validator';

class EnvironmentVariables {
  @IsOptional()
  @IsIn(['development', 'production', 'test'])
  NODE_ENV?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  PORT?: number;

  @IsString()
  @MinLength(10)
  MONGODB_URI!: string;

  @IsString()
  @MinLength(32, {
    message: 'JWT_ACCESS_SECRET must be at least 32 characters long.',
  })
  JWT_ACCESS_SECRET!: string;

  @IsString()
  @Matches(/^[0-9a-fA-F]{64}$/, {
    message:
      'PROVIDER_ENCRYPTION_KEY must be a valid 64-character hex string (32 bytes for AES-256-GCM).',
  })
  PROVIDER_ENCRYPTION_KEY!: string;

  @ValidateIf(
    (o: EnvironmentVariables) =>
      o.NODE_ENV === 'production' ||
      (typeof o.PROVIDER_TOKEN_ENCRYPTION_KEY === 'string' &&
        o.PROVIDER_TOKEN_ENCRYPTION_KEY.trim().length > 0),
  )
  @IsString({
    message:
      'PROVIDER_TOKEN_ENCRYPTION_KEY is required in production and must be a 64-character hex string.',
  })
  @Matches(/^[0-9a-fA-F]{64}$/, {
    message:
      'PROVIDER_TOKEN_ENCRYPTION_KEY must be a valid 64-character hex string (32 bytes for AES-256-GCM).',
  })
  PROVIDER_TOKEN_ENCRYPTION_KEY?: string;

  @IsOptional()
  @IsString()
  CORS_ORIGINS?: string;

  @IsOptional()
  @IsIn(['lax', 'strict', 'none'])
  COOKIE_SAME_SITE?: string;
}

export function parseAndValidateCorsOrigins(
  raw: string | undefined,
  nodeEnv: string,
): string[] {
  const isProd = nodeEnv === 'production';
  const trimmedRaw = typeof raw === 'string' ? raw.trim() : '';

  if (!trimmedRaw) {
    if (isProd) {
      throw new Error(
        'CORS_ORIGINS is required in production and must contain at least one valid origin URL.',
      );
    }
    return ['http://localhost:3000'];
  }

  const origins = trimmedRaw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  if (origins.length === 0) {
    throw new Error(
      'CORS_ORIGINS must contain at least one valid origin URL.',
    );
  }

  for (const origin of origins) {
    if (origin === '*' || origin.includes('*')) {
      throw new Error(
        'CORS_ORIGINS cannot contain wildcard "*" origins.',
      );
    }

    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error(`Invalid CORS_ORIGINS entry: "${origin}".`);
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(
        `Invalid CORS_ORIGINS protocol for "${origin}": expected http or https.`,
      );
    }

    if (origin !== parsed.origin) {
      throw new Error(
        `Invalid CORS_ORIGINS entry "${origin}": must be a pure origin without path, query, or hash.`,
      );
    }
  }

  return origins;
}

export function validateEnv(config: Record<string, unknown>) {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });

  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    throw new Error(
      `Environment validation error:\n${errors
        .map((e) => Object.values(e.constraints || {}).join(', '))
        .join('\n')}`,
    );
  }

  try {
    parseAndValidateCorsOrigins(
      validatedConfig.CORS_ORIGINS,
      validatedConfig.NODE_ENV || 'development',
    );
  } catch (err) {
    throw new Error(
      `Environment validation error:\n${err instanceof Error ? err.message : String(err)}`,
    );
  }

  return config;
}
