import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Pas de télémétrie : désactive le « checkpoint » du CLI Prisma.
process.env.CHECKPOINT_DISABLE = '1';

// Prisma 7 ne lit plus .env tout seul. Node sait le faire sans dépendance.
// Une DATABASE_URL déjà définie (tests) a la priorité : .env n'est pas lu.
if (!process.env.DATABASE_URL && existsSync('.env')) {
  process.loadEnvFile('.env');
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  // Peut rester vide pour `prisma generate`, qui ne touche pas à la base.
  datasource: {
    url: process.env.DATABASE_URL ?? '',
  },
});
