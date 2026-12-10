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
import { isAdminRequest } from './common/admin-route.js';
import { validationError } from './common/validation-error.js';
import { Env, parseOrigins } from './config/env.validation.js';
import { registerMedia } from './media/register-media.js';
import { StorageService } from './media/storage.service.js';

export const BODY_LIMIT_BYTES = 1024 * 1024;

/** Fastify n'accepte pas un nombre directement : une fonction par saut. */
function trustProxyHops(hops: number) {
  return (_address: string, hop: number) => hop < hops;
}

export function createFastifyAdapter(
  options: {
    logger?: boolean | { stream: NodeJS.WritableStream };
    /** Nombre de relais de confiance immédiatement devant l'API (0 = aucun). */
    trustProxy?: number;
  } = {},
): FastifyAdapter {
  return new FastifyAdapter({
    logger: options.logger ?? false,
    bodyLimit: BODY_LIMIT_BYTES,
    // Seulement derrière le répartiteur prévu (Caddy/nginx), et comme un
    // nombre de relais (jamais `true`, qui croirait la valeur revendiquée
    // par le client plutôt que celle, plus à droite, ajoutée par le relais).
    trustProxy: trustProxyHops(options.trustProxy ?? 0),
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

  // Après helmet : les images héritent des en-têtes de sécurité.
  await registerMedia(
    app,
    app.get(StorageService),
    config.get('UPLOAD_DIR', { infer: true }) ?? '',
  );

  // Deux listes d'origines : l'administration et la boutique ne se mélangent pas.
  const shop = parseOrigins(config.get('CORS_ORIGINS', { infer: true }));
  const admin = parseOrigins(config.get('ADMIN_ORIGINS', { infer: true }));
  const corsByRoute = (
    request: { url: string; routeOptions: { url?: string } },
    callback: (error: Error | null, options: object) => void,
  ) =>
    callback(null, {
      origin: isAdminRequest(request) ? admin : shop,
      credentials: true,
      methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
      // Nom des fichiers exportés.
      exposedHeaders: ['Content-Disposition'],
    });
  // Nest transmet cette fonction à @fastify/cors, mais son type ne le dit pas.
  app.enableCors(
    corsByRoute as unknown as Parameters<typeof app.enableCors>[0],
  );

  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: validationError,
    }),
  );
}
