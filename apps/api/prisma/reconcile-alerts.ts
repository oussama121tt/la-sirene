// pnpm --filter api stock:reconcile : remet les alertes de stock d'accord avec
// le stock réel (une notification par variante sous son seuil, sans doublon).
// L'API le fait aussi au démarrage, après les écritures de produits et toutes
// les heures.
import { PrismaPg } from '@prisma/adapter-pg';
import { existsSync } from 'node:fs';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { StockService } from '../src/stock/stock.service.js';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
try {
  const { created, rearmed } = await StockService.reconcileAlerts(prisma);
  const unread = await prisma.adminNotification.count({
    where: { readAt: null },
  });
  console.log(
    `Alertes de stock : ${created} créée(s), ${rearmed} réarmée(s) ; ${unread} notification(s) non lue(s).`,
  );
} finally {
  await prisma.$disconnect();
}
