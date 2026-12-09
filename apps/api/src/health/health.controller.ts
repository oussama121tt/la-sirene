import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { HealthService } from './health.service.js';
import type { Health, Readiness } from './health.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  async check(
    // Seule méthode utilisée de la réponse Fastify.
    @Res({ passthrough: true }) reply: { status(code: number): unknown },
  ): Promise<Health> {
    const result = await this.health.check();
    if (result.status !== 'ok') {
      reply.status(HttpStatus.SERVICE_UNAVAILABLE);
    }
    return result;
  }

  /** Sonde de vivacité (Docker/Kubernetes) : le processus répond, rien de plus. */
  @Get('live')
  live(): Health {
    return this.health.live();
  }

  /** Sonde de disponibilité : peut recevoir du trafic (toutes les dépendances). */
  @Get('ready')
  async ready(
    @Res({ passthrough: true }) reply: { status(code: number): unknown },
  ): Promise<Readiness> {
    const result = await this.health.ready();
    if (result.status !== 'ok') {
      reply.status(HttpStatus.SERVICE_UNAVAILABLE);
    }
    return result;
  }
}
