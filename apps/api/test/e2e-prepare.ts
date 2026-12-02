// Prépare la base de TEST pour les tests de bout en bout des fronts.
import { PrismaPg } from '@prisma/adapter-pg';
import { seed } from '../prisma/seed-data.js';
import { LocalStorageService } from '../src/media/local-storage.service.js';
import { sha256 } from '../src/auth/crypto.js';
import { hashPassword } from '../src/auth/password.js';
import { createAdmin } from '../src/cli/create-admin.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { resetCatalog } from './catalog-reset.js';
import setupDatabase from './global-setup.js';
import { loadTestEnv, removeTestUploads } from './test-env.js';

const {
  E2E_ADMIN_EMAIL: email,
  E2E_ADMIN_NAME: name,
  E2E_ADMIN_PASSWORD: password,
} = process.env;
if (!email || !name || !password) {
  throw new Error('E2E_ADMIN_EMAIL, _NAME et _PASSWORD sont requis.');
}

// Refuse toute base dont le nom ne finit pas par « _test ».
Object.assign(process.env, loadTestEnv());
await setupDatabase();
removeTestUploads();

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
// Catalogue neuf à chaque lancement : les vraies catégories et 3 produits.
await resetCatalog(prisma);
await seed(prisma, new LocalStorageService(process.env.UPLOAD_DIR!));
// Pire cas de mise en page : un nom long sans espace.
await prisma.category.create({
  data: {
    name: 'Anticonstitutionnellementpecheursousmarinextreme',
    slug: 'nom-tres-long',
    type: 'FAMILY',
    position: 99,
  },
});
await prisma.adminUser.deleteMany({ where: { email } });
await createAdmin(prisma, { email, name, password, force: true });
// Autres rôles, avec une session déjà ouverte (jetons fictifs, base de test).
for (const role of ['CATALOG', 'PREPARATION', 'SUPPORT'] as const) {
  const token = process.env[`E2E_${role}_SESSION`];
  if (!token) {
    continue;
  }
  const address = `e2e-${role.toLowerCase()}@example.com`;
  await prisma.adminUser.deleteMany({ where: { email: address } });
  await prisma.adminUser.create({
    data: {
      email: address,
      name: `Test ${role}`,
      role,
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
await prisma.$disconnect();
