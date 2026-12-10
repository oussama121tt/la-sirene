// Réception des envois et diffusion des images sous /media/.
import fastifyMultipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { MAX_FILE_BYTES } from './image-processor.js';
import { MEDIA_PREFIX } from './local-storage.service.js';
import { MAX_FILES } from './read-uploads.js';
import { S3StorageService } from './s3-storage.service.js';
import { StorageService } from './storage.service.js';

/** Seuls les fichiers produits par l'API sont servis. */
const SERVED =
  /^(categories|products|brands|hero)\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}-(400|800|1600)\.webp$/;

type Plugin = Parameters<NestFastifyApplication['register']>[0];

interface FastifyReplyLike {
  header(name: string, value: string): FastifyReplyLike;
  code(status: number): FastifyReplyLike;
  type(contentType: string): FastifyReplyLike;
  send(payload?: unknown): unknown;
}

type MediaRouteHandler = (request: unknown, reply: unknown) => Promise<void>;

function mediaHeaders(reply: FastifyReplyLike) {
  reply.header('X-Content-Type-Options', 'nosniff');
  reply.header('Cache-Control', 'public, max-age=31536000, immutable');
  // L'admin et la boutique sont d'autres origines : sans cela, le navigateur
  // bloquerait l'affichage de ces images publiques.
  reply.header('Cross-Origin-Resource-Policy', 'cross-origin');
}

export async function registerMedia(
  app: NestFastifyApplication,
  storage: StorageService,
  directory: string,
) {
  await app.register(fastifyMultipart as unknown as Plugin, {
    limits: {
      fileSize: MAX_FILE_BYTES,
      files: MAX_FILES,
      fields: 0,
      parts: MAX_FILES,
    },
  });

  if (storage instanceof S3StorageService) {
    // Stockage externe : un relais dynamique, même contrat que le disque.
    type RequestLike = { params: { folder: string; file: string } };
    const handler: MediaRouteHandler = async (request, reply) => {
      const { params } = request as RequestLike;
      const typedReply = reply as FastifyReplyLike;
      const key = `${params.folder}/${params.file}`;
      if (!SERVED.test(key)) {
        typedReply.code(404).send();
        return;
      }
      try {
        const content = await storage.read(key);
        mediaHeaders(typedReply);
        typedReply.type('image/webp');
        typedReply.send(content);
      } catch {
        typedReply.code(404).send();
      }
    };
    const adapter = app.getHttpAdapter() as unknown as {
      get(path: string, handler: MediaRouteHandler): void;
    };
    // Fastify expose déjà HEAD pour toute route GET (exposeHeadRoutes,
    // activé par défaut) : la déclarer ici en plus provoque
    // FastifyError « Method 'HEAD' already declared ».
    adapter.get(`${MEDIA_PREFIX}:folder/:file`, handler);
    return;
  }

  // Stockage local (défaut, dev et tests) : fichiers statiques.
  const root = resolve(directory);
  mkdirSync(root, { recursive: true });
  await app.register(fastifyStatic as unknown as Plugin, {
    root,
    prefix: MEDIA_PREFIX,
    decorateReply: false,
    // Ni liste de dossier, ni index, ni fichiers cachés.
    index: false,
    dotfiles: 'deny',
    allowedPath: (path: string) => SERVED.test(path.replace(/^\//, '')),
    // Un fichier ne change jamais de contenu : cache d'un an.
    maxAge: '365d',
    immutable: true,
    // « reply » est la réponse Fastify.
    setHeaders: (reply: FastifyReplyLike) => mediaHeaders(reply),
  });
}
