import type { Request } from 'express';

export type SecuritySeverity = 'low' | 'medium' | 'high';

export const CLOUDFLARE_IPV4_CIDRS = [
  '173.245.48.0/20',
  '103.21.244.0/22',
  '103.22.200.0/22',
  '103.31.4.0/22',
  '141.101.64.0/18',
  '108.162.192.0/18',
  '190.93.240.0/20',
  '188.114.96.0/20',
  '197.234.240.0/22',
  '198.41.128.0/17',
  '162.158.0.0/15',
  '104.16.0.0/13',
  '104.24.0.0/14',
  '172.64.0.0/13',
  '131.0.72.0/22',
] as const;

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (const p of parts) {
    const oct = Number(p);
    if (!Number.isInteger(oct) || oct < 0 || oct > 255) return null;
    num = (num << 8) | oct;
  }
  return num >>> 0;
}

export function isIpInCidr(ip: string, cidr: string): boolean {
  const [net, bitsStr] = cidr.split('/');
  const bits = Number(bitsStr);
  const ipInt = ipv4ToInt(ip);
  const netInt = ipv4ToInt(net);
  if (ipInt === null || netInt === null || !Number.isInteger(bits)) {
    return false;
  }
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (ipInt & mask) === (netInt & mask);
}

export function isCloudflareIp(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/, '').trim();
  return CLOUDFLARE_IPV4_CIDRS.some((cidr) => isIpInCidr(clean, cidr));
}

export interface SecurityPolicyConfig {
  weights: Record<SecuritySeverity, number>;
  lowCapInWindow: number;
  strikeWindowMs: number;
  highBurstWindowMs: number;
  highBurstCount: number;
  thresholds: {
    warning: number;
    tempLock15m: number;
    tempLock24h: number;
    suspend: number;
  };
  durationsMs: {
    tempLock15m: number;
    tempLock24h: number;
  };
  ipPolicy: {
    windowMs: number;
    threshold: number;
    blockDurationsMs: readonly number[];
    allowList: string[];
    trustProxy: boolean;
    trustProxyHops: number;
  };
}

function numEnv(key: string, fallback: number): number {
  const raw = process.env[key];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export function getSecurityPolicyConfig(): SecurityPolicyConfig {
  const allowRaw = process.env.SECURITY_IP_ALLOWLIST || '';
  const allowList = allowRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const trustRaw = process.env.TRUST_PROXY || 'false';
  const trustProxyHops = /^\d+$/.test(trustRaw) ? Number(trustRaw) : 1;
  const trustProxy = trustRaw === 'true' || trustProxyHops > 0 && /^\d+$/.test(trustRaw);

  return {
    weights: {
      low: numEnv('SECURITY_WEIGHT_LOW', 0.25),
      medium: numEnv('SECURITY_WEIGHT_MEDIUM', 1),
      high: numEnv('SECURITY_WEIGHT_HIGH', 3),
    },
    lowCapInWindow: numEnv('SECURITY_LOW_CAP_IN_WINDOW', 1),
    strikeWindowMs: numEnv('SECURITY_STRIKE_WINDOW_HOURS', 24) * 3600 * 1000,
    highBurstWindowMs: numEnv('SECURITY_HIGH_BURST_MINUTES', 10) * 60 * 1000,
    highBurstCount: numEnv('SECURITY_HIGH_BURST_COUNT', 3),
    thresholds: {
      warning: numEnv('SECURITY_THRESHOLD_WARNING', 1),
      tempLock15m: numEnv('SECURITY_THRESHOLD_LOCK_15M', 3),
      tempLock24h: numEnv('SECURITY_THRESHOLD_LOCK_24H', 6),
      suspend: numEnv('SECURITY_THRESHOLD_SUSPEND', 10),
    },
    durationsMs: {
      tempLock15m: numEnv('SECURITY_LOCK_15M_MINUTES', 15) * 60 * 1000,
      tempLock24h: numEnv('SECURITY_LOCK_24H_HOURS', 24) * 3600 * 1000,
    },
    ipPolicy: {
      windowMs: numEnv('SECURITY_IP_WINDOW_MINUTES', 15) * 60 * 1000,
      threshold: numEnv('SECURITY_IP_THRESHOLD', 5),
      blockDurationsMs: [
        numEnv('SECURITY_IP_BLOCK_1_MIN', 10) * 60 * 1000,
        numEnv('SECURITY_IP_BLOCK_2_MIN', 60) * 60 * 1000,
        numEnv('SECURITY_IP_BLOCK_3_HOURS', 24) * 3600 * 1000,
      ],
      allowList,
      trustProxy,
      trustProxyHops,
    },
  };
}

export interface ClientIpResolution {
  ip: string;
  immediateIp: string;
  misconfiguredProxy: boolean;
}

export function resolveClientIpInfo(
  req: Request,
  trustProxy = false,
  trustProxyHops = 1,
): ClientIpResolution {
  const immediateIp = (req.socket?.remoteAddress || req.ip || 'unknown').replace(
    /^::ffff:/,
    '',
  );
  const headers = req.headers ?? {};
  const cfIp =
    typeof headers['cf-connecting-ip'] === 'string'
      ? headers['cf-connecting-ip'].trim()
      : '';
  const xffRaw = headers['x-forwarded-for'];
  const xffList =
    typeof xffRaw === 'string'
      ? xffRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : Array.isArray(xffRaw)
        ? xffRaw.map((s) => s.trim()).filter(Boolean)
        : [];

  const fromCloudflare = isCloudflareIp(immediateIp);
  if (cfIp && (fromCloudflare || trustProxy)) {
    return { ip: cfIp, immediateIp, misconfiguredProxy: false };
  }

  if (xffList.length > 0 && trustProxy) {
    const idx = Math.max(0, xffList.length - trustProxyHops);
    const chosen = xffList[idx] || xffList[0];
    return { ip: chosen, immediateIp, misconfiguredProxy: false };
  }

  const proxyHeadersPresent = Boolean(cfIp || xffList.length > 0);
  const misconfiguredProxy =
    proxyHeadersPresent &&
    !trustProxy &&
    !fromCloudflare &&
    !isPrivateOrAllowlistedIp(immediateIp, []);

  return {
    ip: immediateIp,
    immediateIp,
    misconfiguredProxy,
  };
}

export function getClientIp(req: Request, trustProxy = false): string {
  return resolveClientIpInfo(req, trustProxy).ip;
}

export function isPrivateOrAllowlistedIp(
  ip: string,
  allowList: string[] = [],
): boolean {
  const clean = ip.replace(/^::ffff:/, '').trim();
  if (!clean || clean === 'unknown') return false;
  if (allowList.includes(clean)) return true;
  if (
    clean === '127.0.0.1' ||
    clean === '::1' ||
    clean === 'localhost' ||
    clean.startsWith('10.') ||
    clean.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(clean)
  ) {
    return true;
  }
  return false;
}

export function classifyRejectionSeverity(params: {
  isNoSqlKey?: boolean;
  isNonStringPayload?: boolean;
  isPathTraversal?: boolean;
  rawInput?: string;
}): { severity: SecuritySeverity; reasonCode: string } {
  if (params.isNoSqlKey) {
    return { severity: 'high', reasonCode: 'NOSQL_OPERATOR_KEY' };
  }
  if (params.isNonStringPayload) {
    return { severity: 'high', reasonCode: 'NON_STRING_PAYLOAD' };
  }
  if (params.isPathTraversal) {
    return { severity: 'high', reasonCode: 'PATH_TRAVERSAL' };
  }
  const raw = params.rawInput ?? '';
  if (
    /(\$(?:ne|gt|gte|lt|lte|in|nin|where|regex|or|and)\b|\.\.\/|\.\.\\)/i.test(
      raw,
    )
  ) {
    return { severity: 'high', reasonCode: 'INJECTION_OPERATOR_PATTERN' };
  }
  if (/(<script|<\/?\w+|'\s*or\b|\bunion\b\s+select|--|;)/i.test(raw)) {
    return { severity: 'medium', reasonCode: 'SQL_XSS_PATTERN' };
  }
  return { severity: 'low', reasonCode: 'FORBIDDEN_CHARACTERS' };
}

export function truncateAndEscapeForLog(raw: unknown, maxLen = 100): string {
  if (raw === undefined || raw === null) return '';
  let str = typeof raw === 'string' ? raw : JSON.stringify(raw);
  str = str
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/[\u0000-\u001F\u007F]/g, '?');
  return str.length > maxLen ? `${str.slice(0, maxLen)}…` : str;
}
