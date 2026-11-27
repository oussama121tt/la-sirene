import type { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';

/**
 * Transaction avec un verrou nommé : les écritures qui partagent ce nom passent
 * l'une après l'autre. Les règles ne peuvent pas être contournées par des
 * requêtes simultanées.
 */
export function locked<T>(
  prisma: PrismaService,
  name: string,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${name}))`;
    return work(tx);
  });
}
