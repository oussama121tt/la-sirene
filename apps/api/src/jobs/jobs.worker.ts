// Le worker : crée les files, planifie les tâches périodiques et les exécute.
// Il tourne dans son propre processus (pnpm --filter api worker) : aucune tâche
// ne ralentit l'API.
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import type { PgBoss } from 'pg-boss';
import { SearchIndexService } from '../search/search-index.service.js';
import { StockAlertsService } from '../stock/stock-alerts.service.js';
import { BossService } from './boss.service.js';
import {
  DEAD_LETTER,
  JOB,
  JOBS,
  RETENTION_SECONDS,
  type JobDefinition,
  type JobName,
} from './jobs.constants.js';
import { PurgeService } from './purge.service.js';

@Injectable()
export class JobsWorker implements OnApplicationBootstrap {
  private readonly logger = new Logger(JobsWorker.name);
  private ticker: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly bossService: BossService,
    private readonly search: SearchIndexService,
    private readonly alerts: StockAlertsService,
    private readonly purge: PurgeService,
  ) {}

  async onApplicationBootstrap() {
    // Les tests lancent le worker eux-mêmes (voir start()).
    if (process.env.NODE_ENV === 'test' && process.env.WORKER_AUTORUN !== '1') {
      return;
    }
    await this.start();
  }

  /** Les tâches et ce qu'elles font. */
  handlers(): Record<JobName, () => Promise<unknown>> {
    return {
      [JOB.searchOutbox]: async () => {
        // flush() ne lève jamais : « false » signale une panne à réessayer.
        if (!(await this.search.flush())) {
          throw new Error(
            'La boîte d’envoi de la recherche n’a pas pu être traitée.',
          );
        }
      },
      [JOB.stockAlerts]: async () => {
        // reconcile() ne lève jamais non plus : null signale l'échec.
        if ((await this.alerts.reconcile()) === null) {
          throw new Error('La réconciliation des alertes de stock a échoué.');
        }
      },
      [JOB.purgeSessions]: () => this.purge.adminSessions(),
      [JOB.purgeKeys]: () => this.purge.idempotencyKeys(),
      [JOB.purgeImages]: () => this.purge.orphanImages(),
      [JOB.purgePreviews]: () => this.purge.importPreviews(),
    };
  }

  async start(): Promise<PgBoss> {
    const boss = await this.bossService.get('worker');
    await boss.createQueue(DEAD_LETTER, {
      retentionSeconds: RETENTION_SECONDS,
    });
    const handlers = this.handlers();
    for (const job of JOBS) {
      await this.register(boss, job, handlers[job.name]);
    }
    this.logger.log(`Worker prêt : ${JOBS.length} tâches.`);
    return boss;
  }

  private async register(
    boss: PgBoss,
    job: JobDefinition,
    run: () => Promise<unknown>,
  ) {
    await boss.createQueue(job.name, {
      retryLimit: job.retryLimit,
      retryDelay: job.retryDelay,
      // Délai croissant : doublé à chaque essai, plafonné.
      retryBackoff: true,
      retryDelayMax: job.retryDelayMax,
      expireInSeconds: job.expireInSeconds,
      retentionSeconds: RETENTION_SECONDS,
      deleteAfterSeconds: RETENTION_SECONDS,
      deadLetter: DEAD_LETTER,
    });
    if (job.cron) {
      await boss.schedule(job.name, job.cron);
    }
    await boss.work(job.name, { pollingIntervalSeconds: 5 }, async () => {
      const result = await run();
      this.logger.log(
        `${job.name} : terminée${typeof result === 'number' ? ` (${result})` : ''}.`,
      );
    });
    if (job.everySeconds) {
      // cron ne descend pas sous la minute : le worker dépose lui-même la
      // tâche, une seule à la fois (singletonSeconds).
      const every = job.everySeconds;
      this.ticker = setInterval(() => {
        void boss
          .send(job.name, null, {
            singletonKey: job.name,
            singletonSeconds: every,
          })
          .catch(() => undefined);
      }, every * 1000);
      this.ticker.unref();
    }
  }
}
