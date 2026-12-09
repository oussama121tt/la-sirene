import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { parseOrigins, type Env } from '../config/env.validation.js';

@Injectable()
export class CacheInvalidationService {
  private readonly logger = new Logger(CacheInvalidationService.name);
  private pending = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor(private readonly config: ConfigService<Env, true>) {}

  invalidate(...tags: string[]) {
    this.pending.add('catalogue');
    for (const tag of tags) this.pending.add(tag);
    if (this.timer) return;
    this.timer = setTimeout(() => {
      void this.flush();
    }, 25);
    this.timer.unref?.();
  }

  private async flush() {
    this.timer = undefined;
    const tags = [...this.pending].slice(0, 10);
    this.pending.clear();
    const secret = this.config.get('REVALIDATE_SECRET', { infer: true });
    // Chaque réplique de la boutique garde son propre cache ISR : toutes
    // doivent être prévenues (pas de cache ISR partagé, voir README).
    const many = this.config.get('BOUTIQUE_INTERNAL_URLS', { infer: true });
    const bases = many
      ? parseOrigins(many)
      : [this.config.get('BOUTIQUE_INTERNAL_URL', { infer: true })];
    await Promise.all(bases.map((base) => this.notify(base, secret, tags)));
  }

  private async notify(base: string, secret: string, tags: string[]) {
    try {
      const response = await fetch(new URL('/api/revalidate', base), {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-revalidate-secret': secret,
        },
        body: JSON.stringify({ tags }),
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok)
        this.logger.error(
          `Rafraîchissement de la boutique refusé (${base}, HTTP ${response.status}).`,
        );
    } catch (error) {
      this.logger.error(
        `Rafraîchissement de la boutique impossible (${base}).`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
