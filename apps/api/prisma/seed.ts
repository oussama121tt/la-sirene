// pnpm --filter api db:seed. À ne jamais lancer en production.
import { PrismaPg } from '@prisma/adapter-pg';
import { existsSync } from 'node:fs';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { LocalStorageService } from '../src/media/local-storage.service.js';
import { seed } from './seed-data.js';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}
if (process.env.NODE_ENV === 'production') {
  throw new Error('Le seed de démonstration est interdit en production.');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

try {
  if (!process.env.UPLOAD_DIR) {
    throw new Error('UPLOAD_DIR manquant dans .env.');
  }
  await seed(prisma, new LocalStorageService(process.env.UPLOAD_DIR));
  const categories = await prisma.category.findMany({
    orderBy: [{ type: 'asc' }, { position: 'asc' }],
  });
  for (const type of ['TECHNIQUE', 'FAMILY']) {
    const list = categories.filter((category) => category.type === type);
    console.log(
      `${type} (${list.length}) : ${list.map((c) => c.slug).join(', ')}`,
    );
  }
  const families = await prisma.category.findMany({
    where: { attributeDefinitions: { some: {} } },
    orderBy: { position: 'asc' },
    include: { attributeDefinitions: { orderBy: { position: 'asc' } } },
  });
  for (const family of families) {
    console.log(
      `${family.name} : ${family.attributeDefinitions.map((a) => a.key).join(', ')}`,
    );
  }
  console.log(
    `Marques : ${(await prisma.brand.findMany({ orderBy: { position: 'asc' } })).map((b) => b.name).join(', ')}`,
  );
  console.log(
    `Seed terminé : ${categories.length} catégories, ` +
      `${await prisma.brand.count()} marques, ` +
      `${await prisma.product.count()} produits, ` +
      `${await prisma.productVariant.count()} variantes, ` +
      `${await prisma.productImage.count()} photos.`,
  );
} finally {
  await prisma.$disconnect();
}
