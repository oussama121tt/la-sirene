// Prépare le catalogue une fois par fichier de test, puis le remet dans cet
// état avant chaque test : une copie SQL des tables du catalogue, rejouée au
// lieu de refaire le seed (et ses photos). Réservé à la base de TEST.
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { resetCatalog } from './catalog-reset.js';

/** Dans l'ordre des clés étrangères. */
const TABLES = [
  'Universe',
  'Brand',
  'Category',
  'AttributeDefinition',
  'Product',
  'ProductCategory',
  'ProductVariant',
  'ProductImage',
  'StockOperation',
  'StockMovement',
  'AdminNotification',
];

export async function snapshotCatalog(prisma: PrismaClient) {
  if (!process.env.DATABASE_URL?.endsWith('_test')) {
    throw new Error('Refusé : ce n’est pas la base de test.');
  }
  const schema = `snapshot_${process.pid}`;
  await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await prisma.$executeRawUnsafe(`CREATE SCHEMA ${schema}`);
  for (const table of TABLES) {
    await prisma.$executeRawUnsafe(
      `CREATE TABLE ${schema}."${table}" AS TABLE public."${table}"`,
    );
  }
  return {
    /** Vide le catalogue (et le journal d'audit) puis rejoue la copie. */
    async restore() {
      await resetCatalog(prisma);
      await prisma.auditLog.deleteMany();
      await prisma.adminNotification.deleteMany();
      await prisma.stockOperation.deleteMany();
      // resetCatalog garde Pêche : la copie la rapporte avec les autres.
      await prisma.universe.deleteMany();
      for (const table of TABLES) {
        await prisma.$executeRawUnsafe(
          `INSERT INTO public."${table}" SELECT * FROM ${schema}."${table}"`,
        );
      }
    },
    async drop() {
      await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    },
  };
}
