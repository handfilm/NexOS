import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';

export const PLATFORM_OWNER_EMAIL = 'handfilm.ai@gmail.com';
export const PLATFORM_OWNER_EMAILS = ['handfilm.ai@gmail.com', 'ayonf05@gmail.com'] as const;

export function isPlatformOwnerEmail(email?: string | null): boolean {
  if (!email) return false;
  return PLATFORM_OWNER_EMAILS.includes(email.trim().toLowerCase() as (typeof PLATFORM_OWNER_EMAILS)[number]);
}

export interface AuthRequest {
  user?: DecodedIdToken;
  tenantId?: string;
  headers: Record<string, string | string[] | undefined>;
  query: Record<string, unknown>;
  params: Record<string, string>;
  body: Record<string, any>;
  protocol: string;
  get(name: string): string | undefined;
}

export interface HttpResponse {
  status(code: number): HttpResponse;
  json(payload: unknown): void;
}

export type HttpNext = () => void;

export const requireAuth = async (
  req: AuthRequest,
  res: HttpResponse,
  next: HttpNext,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ ok: false, error: 'Unauthorized: Missing Bearer token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ ok: false, error: 'Unauthorized: Empty token' });
    return;
  }

  try {
    req.user = await adminAuth.verifyIdToken(token);
    const headerTenant = req.headers['x-tenant-id'];
    if (typeof headerTenant === 'string' && /^[a-zA-Z0-9_-]{2,80}$/.test(headerTenant.trim())) {
      req.tenantId = headerTenant.trim();
    } else if (typeof req.query.tenantId === 'string' && /^[a-zA-Z0-9_-]{2,80}$/.test(req.query.tenantId.trim())) {
      req.tenantId = req.query.tenantId.trim();
    } else {
      req.tenantId = 'hh-flagship';
    }
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error instanceof Error ? error.message : error);
    res.status(401).json({ ok: false, error: 'Unauthorized: Invalid or expired token' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: HttpResponse,
  next: HttpNext,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      try {
        req.user = await adminAuth.verifyIdToken(token);
      } catch {
        // Optional auth proceeds unauthenticated on invalid tokens
      }
    }
  }
  next();
};
