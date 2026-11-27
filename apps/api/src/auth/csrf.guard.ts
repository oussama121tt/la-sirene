// Contrôle CSRF de toute requête qui modifie des données : origine connue ET
// jeton identique dans le cookie et l'en-tête.
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isAdminRequest } from '../common/admin-route.js';
import { Env, parseOrigins } from '../config/env.validation.js';
import { safeEqual } from './crypto.js';
import { CSRF_COOKIE, CSRF_HEADER } from './http.js';
import type { AdminRequest } from './http.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class CsrfGuard implements CanActivate {
  private readonly shopOrigins: Set<string>;
  private readonly adminOrigins: Set<string>;

  constructor(config: ConfigService<Env, true>) {
    this.shopOrigins = new Set(
      parseOrigins(config.get('CORS_ORIGINS', { infer: true })),
    );
    this.adminOrigins = new Set(
      parseOrigins(config.get('ADMIN_ORIGINS', { infer: true })),
    );
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AdminRequest>();
    if (SAFE_METHODS.has(request.method)) {
      return true;
    }

    const { origin } = request.headers;
    const header = request.headers[CSRF_HEADER];
    const cookie = request.cookies?.[CSRF_COOKIE];
    const allowed = isAdminRequest(request)
      ? this.adminOrigins
      : this.shopOrigins;
    if (
      typeof origin !== 'string' ||
      !allowed.has(origin) ||
      typeof header !== 'string' ||
      !cookie ||
      !safeEqual(header, cookie)
    ) {
      throw new ForbiddenException('Requête refusée');
    }
    return true;
  }
}
