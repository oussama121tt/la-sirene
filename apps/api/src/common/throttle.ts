// Limites de débit.
//
// - Connexion, routes publiques et envois de fichiers : par adresse IP.
// - Routes d'administration d'un utilisateur connecté : par utilisateur, toutes
//   routes confondues, pour qu'une équipe derrière la même adresse ne se gêne
//   pas. Un plafond large par IP reste en place avant l'authentification.
import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  Throttle,
  ThrottlerException,
  ThrottlerGuard,
} from '@nestjs/throttler';
import type {
  ThrottlerModuleOptions,
  ThrottlerRequest,
  ThrottlerStorage,
} from '@nestjs/throttler';
import { IS_PUBLIC } from '../auth/decorators.js';
import type { AdminReply, AdminRequest } from '../auth/http.js';
import type { Env } from '../config/env.validation.js';
import { isAdminRequest } from './admin-route.js';

const BY_IP = 'throttle:by-ip';

/** Envois d'images : 20 requêtes par minute et par IP, pour chaque route. */
export const UPLOAD_LIMIT = 20;
/** Imports Excel : plus stricts, l'analyse d'un fichier est coûteuse. */
export const IMPORT_LIMIT = 10;

const byIp = (limit: number) =>
  applyDecorators(
    Throttle({ default: { limit, ttl: 60_000 } }),
    SetMetadata(BY_IP, true),
  );

export const UploadThrottle = () => byIp(UPLOAD_LIMIT);
export const ImportThrottle = () => byIp(IMPORT_LIMIT);

/** Une route d'administration comptée par utilisateur ? */
function perUser(reflector: Reflector, context: ExecutionContext): boolean {
  const targets = [context.getHandler(), context.getClass()];
  return (
    isAdminRequest(context.switchToHttp().getRequest<AdminRequest>()) &&
    !reflector.getAllAndOverride(IS_PUBLIC, targets) &&
    !reflector.getAllAndOverride(BY_IP, targets)
  );
}

/** Avant l'authentification : limite par adresse IP. */
@Injectable()
export class IpThrottleGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storage: ThrottlerStorage,
    reflector: Reflector,
    private readonly config: ConfigService<Env, true>,
  ) {
    super(options, storage, reflector);
  }

  protected override handleRequest(request: ThrottlerRequest) {
    if (!perUser(this.reflector, request.context)) {
      return super.handleRequest(request);
    }
    // Plafond d'ensemble, large : le compte fin se fait par utilisateur.
    return super.handleRequest({
      ...request,
      limit: this.config.get('ADMIN_IP_THROTTLE_LIMIT', { infer: true }),
      generateKey: (_, tracker) => `admin-ip:${tracker}`,
    });
  }
}

/** Après l'authentification : limite par utilisateur connecté. */
@Injectable()
export class UserThrottleGuard implements CanActivate {
  constructor(
    @InjectThrottlerStorage() private readonly storage: ThrottlerStorage,
    private readonly reflector: Reflector,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const { auth } = http.getRequest<AdminRequest>();
    if (!auth || !perUser(this.reflector, context)) {
      return true;
    }
    const limit = this.config.get('USER_THROTTLE_LIMIT', { infer: true });
    const ttl = this.config.get('THROTTLE_TTL_MS', { infer: true });
    const { isBlocked, timeToBlockExpire } = await this.storage.increment(
      `admin-user:${auth.user.id}`,
      ttl,
      limit,
      ttl,
      'user',
    );
    if (isBlocked) {
      http
        .getResponse<AdminReply>()
        .header('Retry-After', String(timeToBlockExpire));
      throw new ThrottlerException();
    }
    return true;
  }
}
