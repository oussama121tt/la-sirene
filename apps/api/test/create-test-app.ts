import { ConsoleLogger, Type } from '@nestjs/common';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test, TestingModuleBuilder } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import { configureApp, createFastifyAdapter } from '../src/app.setup.js';

interface Options {
  controllers?: Type[];
  override?: (builder: TestingModuleBuilder) => TestingModuleBuilder;
  /** Limites de débit réelles. Désactivées par défaut dans les tests. */
  throttling?: boolean;
  /** Nombre de relais de confiance : X-Forwarded-For donne alors l'IP du visiteur. */
  trustProxy?: number;
  /** Reçoit les logs Fastify, et active ceux de Nest. */
  logStream?: NodeJS.WritableStream;
}

const noLimit = {
  increment: async () => ({
    totalHits: 0,
    timeToExpire: 0,
    isBlocked: false,
    timeToBlockExpire: 0,
  }),
};

// AppModule est importé ici, à la demande : la configuration est lue à
// l'import, un test peut donc ajuster process.env avant.
export async function createTestApp(
  options: Options = {},
): Promise<NestFastifyApplication> {
  const { AppModule } = await import('../src/app.module.js');
  let builder = Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers ?? [],
  });
  if (!options.throttling) {
    builder = builder.overrideProvider(ThrottlerStorage).useValue(noLimit);
  }
  builder = options.override?.(builder) ?? builder;
  const moduleRef = await builder.compile();

  const { logStream } = options;
  const app = moduleRef.createNestApplication<NestFastifyApplication>(
    createFastifyAdapter({
      logger: logStream ? { stream: logStream } : false,
      trustProxy: options.trustProxy,
    }),
    { logger: logStream ? new ConsoleLogger() : false },
  );
  await configureApp(app);
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}
