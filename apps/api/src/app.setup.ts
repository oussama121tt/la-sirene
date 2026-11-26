// Réglages communs à main.ts et aux tests, pour que les tests vérifient
// exactement ce qui tourne en vrai.
import fastifyCookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { Env, parseOrigins } from './config/env.validation.js';

export const BODY_LIMIT_BYTES = 1024 * 1024;

export function createFastifyAdapter(
  options: { logger?: boolean | { stream: NodeJS.WritableStream } } = {},
): FastifyAdapter {
  return new FastifyAdapter({
    logger: options.logger ?? false,
    bodyLimit: BODY_LIMIT_BYTES,
  });
}

export async function configureApp(app: NestFastifyApplication) {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // L'API ne renvoie que du JSON : rien n'a le droit d'être chargé.
  await app.register(helmet, {
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
  });

  await app.register(fastifyCookie);

  app.enableCors({
    origin: parseOrigins(config.get('CORS_ORIGINS', { infer: true })),
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });

  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
