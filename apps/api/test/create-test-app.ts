import { Type } from '@nestjs/common';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test, TestingModuleBuilder } from '@nestjs/testing';
import { configureApp, createFastifyAdapter } from '../src/app.setup.js';

interface Options {
  controllers?: Type[];
  override?: (builder: TestingModuleBuilder) => TestingModuleBuilder;
}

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
  builder = options.override?.(builder) ?? builder;
  const moduleRef = await builder.compile();

  const app = moduleRef.createNestApplication<NestFastifyApplication>(
    createFastifyAdapter(),
    { logger: false },
  );
  await configureApp(app);
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}
