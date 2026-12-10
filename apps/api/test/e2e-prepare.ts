// Prépare les tests de bout en bout : base « _e2e » recréée, migrée et remplie
// par le seed (catalogue réel et produits de démonstration), index
// Meilisearch « products_e2e » reconstruit. Rien n'est à préparer à la main.
import { PrismaPg } from '@prisma/adapter-pg';
import { ConfigService } from '@nestjs/config';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { Meilisearch } from 'meilisearch';
import pg from 'pg';
import { seedDemo } from '../prisma/demo-data.js';
import { seed } from '../prisma/seed-data.js';
import { sha256 } from '../src/auth/crypto.js';
import { hashPassword } from '../src/auth/password.js';
import { createAdmin } from '../src/cli/create-admin.js';
import { Prisma, PrismaClient } from '../src/generated/prisma/client.js';
import { ImagesService } from '../src/media/images.service.js';
import { LocalStorageService } from '../src/media/local-storage.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { SearchIndexService } from '../src/search/search-index.service.js';
import { assertE2eEnv, E2E_INDEX, loadE2eEnv } from './e2e-env.js';

const root = resolve(import.meta.dirname, '..');
const {
  E2E_ADMIN_EMAIL: email = 'e2e@example.com',
  E2E_ADMIN_NAME: name = 'Amina Test',
  E2E_ADMIN_PASSWORD: password = 'Sirene2026',
} = process.env;

const env = loadE2eEnv();
Object.assign(process.env, env);
assertE2eEnv(process.env);

// Lu par e2e-start.mjs (Node seul, sans tsx) : la même configuration.
writeFileSync(
  resolve(root, '.env.e2e'),
  Object.entries(env)
    .map(([key, value]) => `${key}=${value}`)
    .join('\n') + '\n',
);

// 1. Base neuve : supprimée puis recréée, depuis la base système.
const url = new URL(env.DATABASE_URL);
const database = decodeURIComponent(url.pathname.slice(1));
const admin = new URL(url);
admin.pathname = '/postgres';
const client = new pg.Client({ connectionString: admin.href });
await client.connect();
try {
  const quoted = client.escapeIdentifier(database);
  await client.query(`DROP DATABASE IF EXISTS ${quoted} WITH (FORCE)`);
  await client.query(`CREATE DATABASE ${quoted}`);
} finally {
  await client.end();
}
execFileSync(
  process.execPath,
  [
    createRequire(import.meta.url).resolve('prisma/build/index.js'),
    'migrate',
    'deploy',
  ],
  { cwd: root, env: { ...process.env, ...env }, stdio: 'inherit' },
);

// 2. Images neuves.
const uploads = resolve(root, env.UPLOAD_DIR);
rmSync(uploads, { recursive: true, force: true });
mkdirSync(uploads, { recursive: true });

// 3. Données : le seed crée le catalogue réel, les produits de démonstration
//    et leurs alertes de stock.
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
});
const storage = new LocalStorageService(uploads);
await seed(prisma);
// Trente articles de plus, créés avant la démonstration (qui reste la plus
// récente) : assez pour « Afficher plus » (24 produits par page).
const accessories = await prisma.category.findUniqueOrThrow({
  where: { slug: 'accessoires' },
});
for (let index = 1; index <= 30; index += 1) {
  const name = `Accessoire de série ${String(index).padStart(2, '0')}`;
  await prisma.product.create({
    data: {
      slug: `accessoire-de-serie-${index}`,
      name,
      status: 'ACTIVE',
      searchText: name.toLowerCase(),
      categories: { create: { categoryId: accessories.id } },
      variants: {
        create: {
          sku: `SERIE-${index}`,
          attributes: {},
          label: '',
          price: `${10 + index}.000`,
          stock: 10,
          position: 0,
        },
      },
    },
  });
}
await seedDemo(prisma, storage);
// Une commande de démonstration : la page Commandes de l'admin (4.5) n'a
// rien à montrer sinon, et son détail n'est atteignable que par un clic.
const firstAccessory = await prisma.product.findUniqueOrThrow({
  where: { slug: 'accessoire-de-serie-01' },
  include: { variants: true },
});
const demoVariant = firstAccessory.variants[0];
const demoPrice = demoVariant.price ?? new Prisma.Decimal('11.000');
const demoOrder = await prisma.order.create({
  data: {
    clientRequestId: 'e2e-commande-demo',
    payloadHash: 'e2e-commande-demo',
    fullName: 'Hichem E2E Test',
    phone: '98765432',
    governorate: 'Tunis',
    city: 'Tunis',
    address: '1 rue de la Démonstration',
    subtotal: demoPrice,
    deliveryFee: '5.000',
    total: demoPrice.add('5.000'),
    items: {
      create: {
        variantId: demoVariant.id,
        productSlug: firstAccessory.slug,
        productName: firstAccessory.name,
        variantLabel: demoVariant.label,
        sku: demoVariant.sku,
        unitPrice: demoPrice,
        quantity: 1,
      },
    },
  },
});
await prisma.orderStatusEvent.create({
  data: { orderId: demoOrder.id, status: 'PENDING', note: null },
});
// Réglages de la boutique : ce que l'administrateur saisirait (numéro fictif).
await prisma.shopSettings.upsert({
  where: { id: 'shop' },
  create: { id: 'shop' },
  update: {},
});
await prisma.shopSettings.update({
  where: { id: 'shop' },
  data: {
    phone: '+21622345678',
    address: 'Rue du Port, Sfax',
    hours: 'Lun–Sam : 9 h – 18 h',
    deliveryTimes: 'Livraison en 2 à 4 jours ouvrés.',
    returnsPolicy: 'Retour sous 7 jours, produit non utilisé.',
    about: 'Boutique de pêche créée par des passionnés.',
    defaultFee: '7.000',
    freeAbove: '150.000',
    feePerGovernorate: { Tunis: '5.000' },
    adminAlertEmail: 'equipe@example.com',
  },
});
// Pire cas de mise en page : un nom long sans espace.
await prisma.category.create({
  data: {
    name: 'Anticonstitutionnellementpecheursousmarinextreme',
    slug: 'nom-tres-long',
    type: 'FAMILY',
    position: 99,
  },
});
await createAdmin(prisma, { email, name, password, force: true });
// Des employés, avec une session déjà ouverte (jetons fictifs, base jetable) :
// l'un pour les tests de droits, l'autre réservé au changement de mot de passe.
for (const key of ['EMPLOYE', 'EMPLOYE_MOT_DE_PASSE'] as const) {
  const token = process.env[`E2E_${key}_SESSION`];
  if (!token) {
    continue;
  }
  await prisma.adminUser.create({
    data: {
      email: `e2e-${key.toLowerCase().replaceAll('_', '-')}@example.com`,
      name: `Test ${key}`,
      role: 'EMPLOYE',
      passwordHash: await hashPassword(password),
      sessions: {
        create: {
          tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + 60 * 60_000),
        },
      },
    },
  });
}

// 4. Index de recherche neuf, rempli depuis la base.
const config = new ConfigService(env) as never;
const meili = new Meilisearch({
  host: env.MEILI_HOST,
  apiKey: env.MEILI_API_KEY,
});
await meili
  .deleteIndex(E2E_INDEX)
  .waitTask()
  .catch(() => undefined);
const service = new PrismaService(config);
try {
  await new SearchIndexService(
    service,
    new ImagesService(storage),
    config,
  ).reindex();
} finally {
  await service.$disconnect();
  await prisma.$disconnect();
}
