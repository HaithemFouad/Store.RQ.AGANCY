import { parseAndValidateCorsOrigins } from './env.validation';

export default () => {
  const nodeEnv = process.env.NODE_ENV || 'development';
  return {
    nodeEnv,
    port: parseInt(process.env.PORT || '4000', 10),
    mongodbUri:
      process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/rokon_rawqan_store',
    corsOrigins: parseAndValidateCorsOrigins(process.env.CORS_ORIGINS, nodeEnv),
  cookies: {
    domain: process.env.COOKIE_DOMAIN?.trim() || undefined,
    secure:
      process.env.COOKIE_SECURE === 'true' ||
      process.env.NODE_ENV === 'production',
    sameSite:
      (process.env.COOKIE_SAME_SITE as 'lax' | 'strict' | 'none') || 'lax',
  },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || '',
    accessTokenTtlSeconds: parseInt(
      process.env.ACCESS_TOKEN_TTL_SECONDS || '900',
      10,
    ),
    refreshTokenTtlDays: parseInt(
      process.env.REFRESH_TOKEN_TTL_DAYS || '7',
      10,
    ),
    refreshTokenShortTtlHours: parseInt(
      process.env.REFRESH_TOKEN_SHORT_TTL_HOURS || '12',
      10,
    ),
  },
  throttle: {
    ttlSeconds: parseInt(process.env.THROTTLE_TTL_SECONDS || '60', 10),
    limit: parseInt(process.env.THROTTLE_LIMIT || '60', 10),
  },
  security: {
    providerEncryptionKey: process.env.PROVIDER_ENCRYPTION_KEY || '',
    providerTokenEncryptionKey:
      process.env.PROVIDER_TOKEN_ENCRYPTION_KEY || '',
    loginMaxFailedAttempts: parseInt(
      process.env.LOGIN_MAX_FAILED_ATTEMPTS || '5',
      10,
    ),
    loginLockoutMinutes: parseInt(
      process.env.LOGIN_LOCKOUT_MINUTES || '15',
      10,
    ),
  },
  smtp: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '465', 10),
    secure: process.env.SMTP_SECURE !== 'false',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    fromName: process.env.SMTP_FROM_NAME || 'ركن روقان | RQAgency',
    fromEmail: process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || '',
  },
  otp: {
    expiryMinutes: parseInt(process.env.EMAIL_OTP_EXPIRY_MINUTES || '10', 10),
    resendCooldownSeconds: parseInt(
      process.env.EMAIL_OTP_RESEND_COOLDOWN_SECONDS || '60',
      10,
    ),
  },
    google: {
      clientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
    },
  };
};
