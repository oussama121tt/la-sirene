// Le worker : crée les files, planifie les tâches périodiques et les exécute.
// Il tourne dans son propre processus (pnpm --filter api worker) : aucune tâche
// ne ralentit l'API.
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import type { PgBoss } from 'pg-boss';
import { SearchIndexService } from '../search/search-index.service.js';
import { StockAlertsService } from '../stock/stock-alerts.service.js';
import { BossService } from './boss.service.js';
import {
  JOB,
  JOBS,
  type JobDefinition,
  type JobName,
} from './jobs.constants.js';
import { EmailDeliveryService } from '../email/email-delivery.service.js';
import type { EmailJob } from '../email/email.service.js';
import { NotificationEmailsService } from '../stock/notification-emails.service.js';
import { RestockAlertEmailsService } from '../stock/restock-alert-emails.service.js';
import { BestsellersService } from '../bestsellers/bestsellers.service.js';
import { AssociationsService } from '../associations/associations.service.js';
import { DailySalesService } from '../stats/daily-sales.service.js';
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
    private readonly email: EmailDeliveryService,
    private readonly notificationEmails: NotificationEmailsService,
    private readonly restockAlertEmails: RestockAlertEmailsService,
    private readonly dailySales: DailySalesService,
    private readonly associations: AssociationsService,
    private readonly bestsellers: BestsellersService,
  ) {}

  async onApplicationBootstrap() {
    // Les tests lancent le worker eux-mêmes (voir start()).
    if (process.env.NODE_ENV === 'test' && process.env.WORKER_AUTORUN !== '1') {
      return;
    }
    await this.start();
  }

  /** Les tâches et ce qu'elles font. */
  handlers(): Record<JobName, (data: never) => Promise<unknown>> {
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
      [JOB.purgeKeys]: async () =>
        (await this.purge.idempotencyKeys()) +
        (await this.purge.contactMessages()),
      [JOB.purgeImages]: () => this.purge.orphanImages(),
      [JOB.purgePreviews]: () => this.purge.importPreviews(),
      [JOB.email]: (data: EmailJob) => this.email.deliver(data),
      [JOB.notificationEmails]: () => this.notificationEmails.run(),
      [JOB.restockAlertEmails]: () => this.restockAlertEmails.run(),
      [JOB.statsDay]: (data: { day: string }) =>
        this.dailySales.recomputeDay(data.day),
      [JOB.statsNightly]: () => this.dailySales.recomputeRecentDays(),
      [JOB.productAssociations]: () => this.associations.recompute(),
      [JOB.bestsellers]: () => this.bestsellers.recompute(),
    };
  }

  async start(): Promise<PgBoss> {
    const boss = await this.bossService.get('worker');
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
    run: (data: never) => Promise<unknown>,
  ) {
    if (job.cron) {
      await boss.schedule(job.name, job.cron);
    }
    await boss.work(
      job.name,
      { pollingIntervalSeconds: job.pollingIntervalSeconds ?? 5 },
      async (jobs) => {
        for (const { data } of jobs) {
          const result = await run(data as never);
          this.logger.log(
            `${job.name} : terminée${typeof result === 'number' ? ` (${result})` : ''}.`,
          );
        }
      },
    );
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
