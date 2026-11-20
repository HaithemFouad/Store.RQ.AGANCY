import type { Request } from 'express';

export interface RequestMeta {
  ipAddress: string;
  userAgent: string;
}

export function extractRequestMeta(req: Request): RequestMeta {
  const forwarded = req.headers['x-forwarded-for'];
  let ipAddress = '';
  if (typeof forwarded === 'string' && forwarded.trim()) {
    ipAddress = forwarded.split(',')[0].trim();
  } else if (Array.isArray(forwarded) && forwarded.length > 0) {
    ipAddress = forwarded[0].trim();
  } else {
    ipAddress = req.ip || req.socket?.remoteAddress || '';
  }

  const userAgent =
    typeof req.headers['user-agent'] === 'string'
      ? req.headers['user-agent'].slice(0, 512)
      : '';

  return { ipAddress, userAgent };
}
