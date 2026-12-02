// pnpm --filter api search:reindex : index temporaire puis échange, sans
// interruption de la recherche. Les services sont assemblés à la main : tsx
// n'émet pas les métadonnées dont l'injection de Nest a besoin.
import { ConfigService } from '@nestjs/config';
import { existsSync } from 'node:fs';
import { validateEnv } from '../src/config/env.validation.js';
import { ImagesService } from '../src/media/images.service.js';
import { LocalStorageService } from '../src/media/local-storage.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { SearchIndexService } from '../src/search/search-index.service.js';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}
// Même contrôle de configuration qu'au démarrage de l'API.
const config = new ConfigService(validateEnv(process.env)) as ConfigService<
  never,
  true
>;
const prisma = new PrismaService(config as never);
try {
  const storage = new LocalStorageService(process.env.UPLOAD_DIR!);
  const index = new SearchIndexService(
    prisma,
    new ImagesService(storage),
    config as never,
  );
  await index.reindex();
  console.log('Index de recherche reconstruit et échangé.');
} finally {
  await prisma.$disconnect();
}
