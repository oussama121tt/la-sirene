// pnpm --filter api db:demo-reset : recrée les produits de démonstration.
import { PrismaPg } from '@prisma/adapter-pg';
import { existsSync } from 'node:fs';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { ImagesService } from '../src/media/images.service.js';
import { LocalStorageService } from '../src/media/local-storage.service.js';
import { assertLocalDevelopment } from './demo-guard.js';
import { deleteDemoProducts } from './demo-products.js';
import { seedDemo } from './demo-data.js';
import { seed } from './seed-data.js';

// Une variable déjà définie dans le terminal l'emporte sur .env.
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}
assertLocalDevelopment(process.env);
if (!process.env.UPLOAD_DIR) {
  throw new Error('UPLOAD_DIR manquant dans .env.');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
try {
  const storage = new LocalStorageService(process.env.UPLOAD_DIR);
  const removed = await deleteDemoProducts(prisma, new ImagesService(storage));
  console.log(`Supprimés (${removed.length}) : ${removed.join(', ') || '—'}`);
  // Recrée ce qui manque, dont les produits de démonstration.
  await seed(prisma);
  await seedDemo(prisma, storage);
  // seedDemo() réconcilie les alertes ; on rappelle leur nombre.
  console.log(
    `Notifications non lues : ${await prisma.adminNotification.count({ where: { readAt: null } })}`,
  );
  const products = await prisma.product.findMany({
    where: { variants: { some: { sku: { startsWith: 'DEMO-' } } } },
    orderBy: { createdAt: 'asc' },
    include: { variants: { orderBy: { position: 'asc' } } },
  });
  for (const product of products) {
    console.log(
      `${product.status} ${product.name} : ` +
        product.variants
          .map((v) => `${v.sku} (${v.label || 'unique'}, stock ${v.stock})`)
          .join(' | '),
    );
  }
} finally {
  await prisma.$disconnect();
}
