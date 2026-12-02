// Le client pg-boss, partagé par l'API (qui y dépose des tâches) et le worker
// (qui les exécute). Les files vivent dans le schéma « pgboss » de la même base.
import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PgBoss } from 'pg-boss';
import type { Env } from '../config/env.validation.js';

export type BossMode = 'worker' | 'client';

@Injectable()
export class BossService implements OnModuleDestroy {
  private readonly logger = new Logger(BossService.name);
  private boss: Promise<PgBoss> | null = null;

  constructor(private readonly config: ConfigService<Env, true>) {}

  /**
   * Démarre pg-boss à la première demande. Le worker planifie et surveille ;
   * l'API ne fait que déposer des tâches.
   */
  get(mode: BossMode = 'client'): Promise<PgBoss> {
    this.boss ??= this.start(mode);
    return this.boss;
  }

  private async start(mode: BossMode): Promise<PgBoss> {
    const boss = new PgBoss({
      connectionString: this.config.get('DATABASE_URL', { infer: true }),
      schema: 'pgboss',
      // Au plus quelques connexions : la base sert d'abord l'API.
      max: mode === 'worker' ? 5 : 2,
      supervise: mode === 'worker',
      schedule: mode === 'worker',
      // Pas de télémétrie : aucune trace ni métrique n'est émise.
      openTelemetry: { enabled: false },
    });
    boss.on('error', (error) => {
      this.logger.error(
        'Erreur de la file de tâches.',
        error instanceof Error ? error.stack : String(error),
      );
    });
    await boss.start();
    return boss;
  }

  async onModuleDestroy() {
    if (!this.boss) return;
    const boss = await this.boss.catch(() => null);
    await boss?.stop({ graceful: true, timeout: 10_000 });
  }
}
