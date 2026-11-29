import { ConflictException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';

export const BUSY =
  'Un import ou une autre mise à jour est en cours. Réessayez dans un instant.';

// Sous la limite d'une transaction Prisma (5 s) : on répond avant qu'elle ne
// soit coupée.
const WAIT = '3s';

/**
 * Transaction avec un verrou nommé : les écritures qui partagent ce nom passent
 * l'une après l'autre. Les règles ne peuvent pas être contournées par des
 * requêtes simultanées. Si le verrou reste pris (un gros import), l'appelant
 * reçoit un refus clair au lieu d'une erreur.
 */
export function locked<T>(
  prisma: PrismaService,
  name: string,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`SET LOCAL lock_timeout = '${WAIT}'`);
    try {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${name}))`;
    } catch (error) {
      if (!/lock timeout|55P03/i.test(String(error))) {
        throw error;
      }
      throw new ConflictException(BUSY);
    }
    // Le travail lui-même peut attendre une ligne sans cette limite.
    await tx.$executeRawUnsafe('SET LOCAL lock_timeout = 0');
    return work(tx);
  });
}
