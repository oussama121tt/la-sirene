// Ferme toutes les routes /api/admin/** par défaut.
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC } from './decorators.js';
import { SESSION_COOKIE } from './http.js';
import type { AdminReply, AdminRequest } from './http.js';
import { SessionService } from './session.service.js';

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AdminRequest>();
    // Le motif de la route déclarée, pas l'URL envoyée par le client.
    // Motif inconnu : la route reste fermée.
    const route = request.routeOptions.url;
    if (route !== undefined && !/^\/api\/admin(\/|$)/.test(route)) {
      return true;
    }
    context
      .switchToHttp()
      .getResponse<AdminReply>()
      .header('cache-control', 'no-store');

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const token = request.cookies?.[SESSION_COOKIE];
    const auth = token ? await this.sessions.authenticate(token) : null;
    if (!auth) {
      throw new UnauthorizedException('Authentification requise');
    }
    request.auth = auth;
    return true;
  }
}
