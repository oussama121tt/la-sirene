// Journaux structurés (JSON), avec un identifiant de requête qui suit la
// requête d'un service à l'autre (en-tête X-Request-Id, repris ou créé).
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';
import type { Env } from '../config/env.validation.js';

const REQUEST_ID_HEADER = 'x-request-id';

// Jamais en clair dans les journaux : identifiants de session, jetons, mots
// de passe, en-têtes d'autorisation.
const REDACT_PATHS = [
  'req.headers.cookie',
  'req.headers.authorization',
  'req.headers["x-csrf-token"]',
  'res.headers["set-cookie"]',
  'req.body.password',
  'req.body.currentPassword',
  'req.body.newPassword',
];

@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        pinoHttp: {
          // Silencieux pendant les tests : des centaines de requêtes, sans
          // intérêt pour leur résultat, inonderaient la sortie.
          level:
            config.get('NODE_ENV', { infer: true }) === 'test'
              ? 'silent'
              : config.get('LOG_LEVEL', { infer: true }),
          redact: { paths: REDACT_PATHS, censor: '***' },
          genReqId: (request: { headers: Record<string, unknown> }) =>
            (request.headers[REQUEST_ID_HEADER] as string | undefined) ||
            randomUUID(),
          customProps: (request: {
            headers: Record<string, unknown>;
          }) => ({
            requestId: request.headers[REQUEST_ID_HEADER],
          }),
          // Fichier source du log : pas de pretty-print, un conteneur n'a
          // pas de TTY et les outils de journalisation lisent du JSON.
          transport: undefined,
        },
      }),
    }),
  ],
  exports: [LoggerModule],
})
export class AppLoggingModule {}
