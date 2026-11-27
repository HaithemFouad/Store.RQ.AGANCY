import 'reflect-metadata';
import {
  parseAndValidateCorsOrigins,
  validateEnv,
} from './env.validation';

const VALID_ENC_KEY =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('Environment & Production CORS Validation', () => {
  const baseProdEnv = {
    NODE_ENV: 'production',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/rokn_rawqan_store',
    JWT_ACCESS_SECRET: 'a'.repeat(32),
    PROVIDER_ENCRYPTION_KEY: VALID_ENC_KEY,
    PROVIDER_TOKEN_ENCRYPTION_KEY: VALID_ENC_KEY,
  };

  it('fails in production when CORS_ORIGINS is missing', () => {
    expect(() => validateEnv({ ...baseProdEnv })).toThrow(/CORS_ORIGINS/);
  });

  it('fails in production when CORS_ORIGINS is empty or whitespace', () => {
    expect(() =>
      validateEnv({ ...baseProdEnv, CORS_ORIGINS: '' }),
    ).toThrow(/CORS_ORIGINS/);
    expect(() =>
      validateEnv({ ...baseProdEnv, CORS_ORIGINS: '   ,  ' }),
    ).toThrow(/CORS_ORIGINS/);
  });

  it('fails in production when CORS_ORIGINS contains wildcard *', () => {
    expect(() =>
      validateEnv({ ...baseProdEnv, CORS_ORIGINS: '*' }),
    ).toThrow(/wildcard/i);
    expect(() =>
      validateEnv({
        ...baseProdEnv,
        CORS_ORIGINS: 'https://store.rqagency.com, https://*.rqagency.com',
      }),
    ).toThrow(/wildcard/i);
  });

  it('succeeds in production with one or multiple valid origins and trims whitespace', () => {
    expect(() =>
      validateEnv({
        ...baseProdEnv,
        CORS_ORIGINS: 'https://store.rqagency.com',
      }),
    ).not.toThrow();

    const parsed = parseAndValidateCorsOrigins(
      '  https://store.rqagency.com , https://admin.rqagency.com  ',
      'production',
    );
    expect(parsed).toEqual([
      'https://store.rqagency.com',
      'https://admin.rqagency.com',
    ]);
  });

  it('rejects invalid origin URLs (missing protocol or containing path)', () => {
    expect(() =>
      parseAndValidateCorsOrigins('store.rqagency.com', 'production'),
    ).toThrow(/Invalid CORS_ORIGINS/);
    expect(() =>
      parseAndValidateCorsOrigins(
        'https://store.rqagency.com/api/v1',
        'production',
      ),
    ).toThrow(/without path/);
  });

  it('keeps local localhost:3000 default in development and test environments', () => {
    expect(parseAndValidateCorsOrigins(undefined, 'development')).toEqual([
      'http://localhost:3000',
    ]);
    expect(parseAndValidateCorsOrigins(undefined, 'test')).toEqual([
      'http://localhost:3000',
    ]);

    expect(() =>
      validateEnv({
        NODE_ENV: 'development',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/rokn_rawqan_store',
        JWT_ACCESS_SECRET: 'a'.repeat(32),
        PROVIDER_ENCRYPTION_KEY: VALID_ENC_KEY,
      }),
    ).not.toThrow();

    expect(() =>
      validateEnv({
        NODE_ENV: 'test',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/rokn_rawqan_store',
        JWT_ACCESS_SECRET: 'a'.repeat(32),
        PROVIDER_ENCRYPTION_KEY: VALID_ENC_KEY,
      }),
    ).not.toThrow();
  });
});
