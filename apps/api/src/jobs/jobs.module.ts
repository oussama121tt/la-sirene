import { Global, Module } from '@nestjs/common';
import { BossService } from './boss.service.js';
import { FailedJobsController } from './failed-jobs.controller.js';

/** L'API dépose des tâches par ce module ; le worker les exécute (WorkerModule). */
@Global()
@Module({
  controllers: [FailedJobsController],
  providers: [BossService],
  exports: [BossService],
})
export class JobsModule {}
