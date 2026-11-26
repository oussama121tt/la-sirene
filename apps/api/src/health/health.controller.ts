import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { Health, HealthService } from './health.service.js';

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
}
