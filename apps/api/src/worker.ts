// pnpm --filter api worker : les tâches de fond, dans un processus à part.
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { WorkerModule } from './worker/worker.module.js';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(WorkerModule, {
    bufferLogs: true,
  });
  const logger = app.get(Logger);
  app.useLogger(logger);
  // SIGINT et SIGTERM : les tâches en cours se terminent, puis on ferme.
  app.enableShutdownHooks();
  logger.log('Processus de tâches de fond démarré.');
}
await bootstrap();
