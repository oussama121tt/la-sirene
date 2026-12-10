// Types minimaux de ce qu'on utilise de Fastify et @fastify/cookie.
import type { AdminRole } from '../generated/prisma/client.js';

export const SESSION_COOKIE = 'admin_session';
export const CUSTOMER_SESSION_COOKIE = 'customer_session';
export const CSRF_COOKIE = 'csrf_token';
export const CSRF_HEADER = 'x-csrf-token';

export interface AdminProfile {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
}

export interface AuthContext {
  sessionId: string;
  user: AdminProfile;
}

export interface CustomerProfile {
  id: string;
  fullName: string;
  phone: string | null;
  email: string;
}

export interface CustomerAuthContext {
  sessionId: string;
  customer: CustomerProfile;
}

export interface AdminRequest {
  method: string;
  url: string;
  ip: string;
  headers: Record<string, string | string[] | undefined>;
  cookies?: Record<string, string | undefined>;
  routeOptions: { url?: string };
  auth?: AuthContext;
  customerAuth?: CustomerAuthContext;
}

export interface CookieOptions {
  httpOnly: boolean;
  secure: boolean;
  sameSite: 'strict' | 'lax';
  path: '/';
  maxAge?: number;
}

export interface AdminReply {
  header(name: string, value: string): unknown;
  setCookie(name: string, value: string, options: CookieOptions): unknown;
  clearCookie(name: string, options: CookieOptions): unknown;
}

export interface ClientInfo {
  ip: string;
  userAgent: string | null;
}

export function clientInfo(request: AdminRequest): ClientInfo {
  const userAgent = request.headers['user-agent'];
  return {
    ip: request.ip,
    userAgent: typeof userAgent === 'string' ? userAgent.slice(0, 512) : null,
  };
}

export function cookieOptions(
  production: boolean,
  options: { httpOnly?: boolean; maxAge?: number; sameSite?: 'strict' | 'lax' } = {},
): CookieOptions {
  return {
    httpOnly: options.httpOnly ?? true,
    secure: production,
    sameSite: options.sameSite ?? 'strict',
    path: '/',
    maxAge: options.maxAge,
  };
}
