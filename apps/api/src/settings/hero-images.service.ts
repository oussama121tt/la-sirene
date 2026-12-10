import { Injectable, NotFoundException } from '@nestjs/common';
import { Actor, writeAudit } from '../common/audit.js';
import { locked } from '../common/locked.js';
import type { ProcessedImage } from '../media/image-processor.js';
import { ImagesService, type ImageUrls } from '../media/images.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Trois emplacements, affichés dans cet ordre. */
export const HERO_SLOTS = [1, 2, 3] as const;
export type HeroSlot = (typeof HERO_SLOTS)[number];

@Injectable()
export class HeroImagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImagesService,
  ) {}

  /** Pour l'admin : les trois emplacements, vides compris. */
  async adminList(): Promise<{ slot: HeroSlot; imageUrl: ImageUrls | null }[]> {
    const rows = await this.prisma.heroImage.findMany();
    return HERO_SLOTS.map((slot) => {
      const row = rows.find((entry) => entry.slot === slot);
      return { slot, imageUrl: row ? this.images.urls(row.imageKey) : null };
    });
  }

  /** Pour la boutique : seulement les photos présentes, dans l'ordre. */
  async publicList(): Promise<ImageUrls[]> {
    const rows = await this.prisma.heroImage.findMany({
      orderBy: { slot: 'asc' },
      select: { imageKey: true },
    });
    return rows.map((row) => this.images.publicUrls(row.imageKey));
  }

  /** Ajoute ou remplace la photo d'un emplacement, sous un nouveau nom. */
  async set(slot: HeroSlot, image: ProcessedImage, actor: Actor) {
    const key = await this.images.store('hero', image);
    let previous: string | null;
    try {
      previous = await this.write(slot, key, actor, 'HERO_IMAGE_SET');
    } catch (error) {
      await this.images.discard([key]);
      throw error;
    }
    // Seulement après la réussite de l'écriture en base.
    await this.images.discard([previous]);
    return { imageUrl: this.images.urls(key) };
  }

  async remove(slot: HeroSlot, actor: Actor) {
    const previous = await this.write(slot, null, actor, 'HERO_IMAGE_REMOVED');
    await this.images.discard([previous]);
  }

  private write(
    slot: HeroSlot,
    imageKey: string | null,
    actor: Actor,
    action: string,
  ): Promise<string | null> {
    return locked(this.prisma, 'hero-images', async (tx) => {
      const current = await tx.heroImage.findUnique({ where: { slot } });
      if (imageKey === null) {
        if (!current) {
          throw new NotFoundException('Aucune photo à supprimer.');
        }
        await tx.heroImage.delete({ where: { slot } });
      } else {
        await tx.heroImage.upsert({
          where: { slot },
          create: { slot, imageKey },
          update: { imageKey },
        });
      }
      await writeAudit(tx, actor, action, 'HeroImage', String(slot), {
        before: { imageKey: current?.imageKey ?? null },
        after: { imageKey },
      });
      return current?.imageKey ?? null;
    });
  }
}
