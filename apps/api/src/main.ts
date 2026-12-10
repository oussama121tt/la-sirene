import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { configureApp, createFastifyAdapter } from './app.setup.js';
import { Env, parseTrustProxy } from './config/env.validation.js';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    createFastifyAdapter({
      trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
    }),
    { bufferLogs: true },
  );
  // Journaux JSON (pino), avec un identifiant de requête qui suit l'appel.
  app.useLogger(app.get(Logger));
  await configureApp(app);
  // Ferme proprement la base à l'arrêt (SIGINT, SIGTERM).
  app.enableShutdownHooks();

  const config = app.get<ConfigService<Env, true>>(ConfigService);
  await app.listen(
    config.get('PORT', { infer: true }),
    config.get('HOST', { infer: true }),
  );
}
await bootstrap();
