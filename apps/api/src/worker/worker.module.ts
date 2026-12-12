// Le processus de tâches de fond : le même code que l'API, sans serveur HTTP.
import { BestsellersModule } from '../bestsellers/bestsellers.module.js';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AssociationsModule } from '../associations/associations.module.js';
import { CacheInvalidationModule } from '../cache-invalidation/cache-invalidation.module.js';
import { validateEnv } from '../config/env.validation.js';
import { EmailModule } from '../email/email.module.js';
import { JobsModule } from '../jobs/jobs.module.js';
import { JobsWorker } from '../jobs/jobs.worker.js';
import { PurgeService } from '../jobs/purge.service.js';
import { AppLoggingModule } from '../logging/logging.module.js';
import { MediaModule } from '../media/media.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { SearchModule } from '../search/search.module.js';
import { SettingsModule } from '../settings/settings.module.js';
import { StatsModule } from '../stats/stats.module.js';
import { StockModule } from '../stock/stock.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      envFilePath: process.env.NODE_ENV === 'test' ? '.env.test' : '.env',
    }),
    AppLoggingModule,
    PrismaModule,
    CacheInvalidationModule,
    MediaModule,
    JobsModule,
    EmailModule,
    SearchModule,
    StockModule,
    SettingsModule,
    StatsModule,
    AssociationsModule,
    BestsellersModule,
  ],
  providers: [PurgeService, JobsWorker],
})
export class WorkerModule {}
