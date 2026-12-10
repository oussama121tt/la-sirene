// Même mécanisme que /api/admin/auth/csrf, pour la boutique : elle n'a pas
// de session, mais toute route qui modifie quelque chose (panier, commande)
// reste soumise au contrôle CSRF (origine connue ET jeton à double dépôt).
import { Controller, Get, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { Env } from '../config/env.validation.js';
import { randomToken } from './crypto.js';
import { Public } from './decorators.js';
import { cookieOptions, CSRF_COOKIE } from './http.js';
import type { AdminReply } from './http.js';

@Public()
@Controller()
export class ShopCsrfController {
  private readonly production: boolean;

  constructor(config: ConfigService<Env, true>) {
    this.production = config.get('NODE_ENV', { infer: true }) === 'production';
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Get('csrf')
  csrf(@Res({ passthrough: true }) reply: AdminReply) {
    const csrfToken = randomToken();
    reply.setCookie(
      CSRF_COOKIE,
      csrfToken,
      cookieOptions(this.production, { httpOnly: false }),
    );
    return { csrfToken };
  }
}
