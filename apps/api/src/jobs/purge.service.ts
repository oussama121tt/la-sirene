// Les purges : ce qui est périmé quitte la base et le disque. Chaque méthode
// prend l'heure en paramètre (les tests la fixent) et renvoie ce qu'elle a retiré.
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../media/storage.service.js';

const DAY_MS = 24 * 60 * 60_000;
/** Un fichier récent peut être en cours d'enregistrement : on attend un jour. */
export const ORPHAN_AFTER_MS = DAY_MS;
export const IDEMPOTENCY_KEEP_MS = 30 * DAY_MS;
export const CONTACT_KEEP_MS = 90 * DAY_MS;
const SESSION_GRACE_MS = DAY_MS;
const REVOKED_KEEP_MS = 7 * DAY_MS;

/** « products/<uuid>-400.webp » : seuls les fichiers fabriqués par l'API. */
const IMAGE_FILE =
  /^((?:products|categories|brands|hero)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-(?:400|800|1600)\.webp$/;

@Injectable()
export class PurgeService {
  private readonly logger = new Logger(PurgeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  /** Sessions d'administration expirées depuis un jour, ou révoquées depuis 7 jours. */
  async adminSessions(now = new Date()): Promise<number> {
    const { count } = await this.prisma.adminSession.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: new Date(now.getTime() - SESSION_GRACE_MS) } },
          { revokedAt: { lt: new Date(now.getTime() - REVOKED_KEEP_MS) } },
        ],
      },
    });
    return count;
  }

  /** Clés d'idempotence (opérations de stock) de plus de 30 jours. */
  async idempotencyKeys(now = new Date()): Promise<number> {
    const { count } = await this.prisma.stockOperation.deleteMany({
      where: {
        createdAt: { lt: new Date(now.getTime() - IDEMPOTENCY_KEEP_MS) },
      },
    });
    return count;
  }

  /** Messages du formulaire de contact de plus de 90 jours. */
  async contactMessages(now = new Date()): Promise<number> {
    const { count } = await this.prisma.contactMessage.deleteMany({
      where: { createdAt: { lt: new Date(now.getTime() - CONTACT_KEEP_MS) } },
    });
    return count;
  }

  /** Aperçus d'import jamais confirmés et expirés. */
  async importPreviews(now = new Date()): Promise<number> {
    const { count } = await this.prisma.importJob.deleteMany({
      where: { status: 'PREVIEWED', expiresAt: { lt: now } },
    });
    return count;
  }

  /** Fichiers d'images de plus de 24 h que plus rien ne référence. */
  async orphanImages(now = new Date()): Promise<number> {
    const [products, categories, brands, hero, universes, files] =
      await Promise.all([
        this.prisma.productImage.findMany({ select: { storageKey: true } }),
        this.prisma.category.findMany({
          where: { imageKey: { not: null } },
          select: { imageKey: true },
        }),
        this.prisma.brand.findMany({
          where: { logoKey: { not: null } },
          select: { logoKey: true },
        }),
        this.prisma.heroImage.findMany({ select: { imageKey: true } }),
        // Les photos d'univers sont rangées avec celles des catégories.
        this.prisma.universe.findMany({
          where: { imageKey: { not: null } },
          select: { imageKey: true },
        }),
        this.storage.list(),
      ]);
    const used = new Set<string>([
      ...products.map((row) => row.storageKey),
      ...hero.map((row) => row.imageKey),
      ...categories.flatMap((row) => (row.imageKey ? [row.imageKey] : [])),
      ...brands.flatMap((row) => (row.logoKey ? [row.logoKey] : [])),
      ...universes.flatMap((row) => (row.imageKey ? [row.imageKey] : [])),
    ]);
    const limit = now.getTime() - ORPHAN_AFTER_MS;
    let removed = 0;
    for (const file of files) {
      const base = IMAGE_FILE.exec(file.key)?.[1];
      if (!base || used.has(base) || file.modifiedAt.getTime() >= limit) {
        continue;
      }
      try {
        await this.storage.delete(file.key);
        removed += 1;
      } catch (error) {
        this.logger.error(
          `Fichier orphelin non effacé : ${file.key}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
    return removed;
  }
}
