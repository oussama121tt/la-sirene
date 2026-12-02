// pnpm --filter api worker : les tâches de fond, dans un processus à part.
import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { WorkerModule } from './worker/worker.module.js';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(WorkerModule, {
    logger: ['log', 'warn', 'error'],
  });
  // SIGINT et SIGTERM : les tâches en cours se terminent, puis on ferme.
  app.enableShutdownHooks();
  new Logger('Worker').log('Processus de tâches de fond démarré.');
}
await bootstrap();
