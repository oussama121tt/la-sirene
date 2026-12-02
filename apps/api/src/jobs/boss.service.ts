// Le client pg-boss, partagé par l'API (qui y dépose des tâches) et le worker
// (qui les exécute). Les files vivent dans le schéma « pgboss » de la même base.
import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PgBoss } from 'pg-boss';
import type { Env } from '../config/env.validation.js';
import { DEAD_LETTER, JOBS, RETENTION_SECONDS } from './jobs.constants.js';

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
    await this.ensureQueues(boss);
    return boss;
  }

  /**
   * Crée les files qui manquent, avec leur politique de réessai. Faite par
   * l'API comme par le worker : une tâche peut être déposée avant que le
   * worker n'ait jamais démarré.
   */
  private async ensureQueues(boss: PgBoss) {
    await boss.createQueue(DEAD_LETTER, {
      retentionSeconds: RETENTION_SECONDS,
    });
    for (const job of JOBS) {
      await boss.createQueue(job.name, {
        retryLimit: job.retryLimit,
        retryDelay: job.retryDelay,
        // Délai croissant : doublé à chaque essai, plafonné.
        retryBackoff: true,
        retryDelayMax: job.retryDelayMax,
        expireInSeconds: job.expireInSeconds,
        retentionSeconds: job.retentionSeconds ?? RETENTION_SECONDS,
        deleteAfterSeconds: job.retentionSeconds ?? RETENTION_SECONDS,
        deadLetter: DEAD_LETTER,
      });
    }
  }

  async onModuleDestroy() {
    if (!this.boss) return;
    const boss = await this.boss.catch(() => null);
    await boss?.stop({ graceful: true, timeout: 10_000 });
  }
}
