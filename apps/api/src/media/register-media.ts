// Réception des envois et diffusion des images sous /media/.
import fastifyMultipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { MAX_FILE_BYTES } from './image-processor.js';
import { MEDIA_PREFIX } from './local-storage.service.js';
import { MAX_FILES } from './read-uploads.js';

/** Seuls les fichiers produits par l'API sont servis. */
const SERVED =
  /^\/(categories|products|brands|hero)\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}-(400|800|1600)\.webp$/;

export async function registerMedia(
  app: NestFastifyApplication,
  directory: string,
) {
  const root = resolve(directory);
  mkdirSync(root, { recursive: true });
  // Les types Fastify de ces plugins ne passent pas par ceux de Nest.
  type Plugin = Parameters<typeof app.register>[0];

  await app.register(fastifyMultipart as unknown as Plugin, {
    limits: {
      fileSize: MAX_FILE_BYTES,
      files: MAX_FILES,
      fields: 0,
      parts: MAX_FILES,
    },
  });

  await app.register(fastifyStatic as unknown as Plugin, {
    root,
    prefix: MEDIA_PREFIX,
    decorateReply: false,
    // Ni liste de dossier, ni index, ni fichiers cachés.
    index: false,
    dotfiles: 'deny',
    allowedPath: (path: string) => SERVED.test(path),
    // Un fichier ne change jamais de contenu : cache d'un an.
    maxAge: '365d',
    immutable: true,
    // « reply » est la réponse Fastify.
    setHeaders: (reply: { header(name: string, value: string): void }) => {
      reply.header('X-Content-Type-Options', 'nosniff');
      // L'admin et la boutique sont d'autres origines : sans cela, le
      // navigateur bloquerait l'affichage de ces images publiques.
      reply.header('Cross-Origin-Resource-Policy', 'cross-origin');
    },
  });
}
