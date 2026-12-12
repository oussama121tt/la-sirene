// Vide le catalogue. Réservé à la base de TEST (voir test-env.ts).
import type { PrismaClient } from '../src/generated/prisma/client.js';

export async function resetCatalog(prisma: PrismaClient) {
  if (!process.env.DATABASE_URL?.endsWith('_test')) {
    throw new Error('Refusé : ce n’est pas la base de test.');
  }
  await prisma.orderStatusEvent.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.coupon.deleteMany();
  await prisma.stockMovement.deleteMany();
  await prisma.stockOperation.deleteMany();
  await prisma.importJob.deleteMany();
  await prisma.product.deleteMany();
  await prisma.brand.deleteMany();
  await prisma.attributeDefinition.deleteMany();
  // Les enfants d'abord.
  await prisma.category.deleteMany({ where: { parentId: { not: null } } });
  await prisma.category.deleteMany();
  // Pêche existe toujours (voir la migration des univers).
  await prisma.universe.deleteMany({
    where: { id: { not: 'universe-peche' } },
  });
  await prisma.universe
    .update({
      where: { id: 'universe-peche' },
      data: { isActive: true, name: 'Pêche', slug: 'peche', imageKey: null },
    })
    .catch(() => undefined);
}
