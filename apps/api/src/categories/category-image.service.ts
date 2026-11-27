import { Injectable, NotFoundException } from '@nestjs/common';
import { Actor, writeAudit } from '../common/audit.js';
import { locked } from '../common/locked.js';
import type { ProcessedImage } from '../media/image-processor.js';
import { ImagesService } from '../media/images.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class CategoryImageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImagesService,
  ) {}

  /** Ajoute ou remplace la photo, sous un nouveau nom de fichier. */
  async set(id: string, image: ProcessedImage, actor: Actor) {
    const key = await this.images.store('categories', image);
    let previous: string | null;
    try {
      previous = await this.write(id, key, actor, 'CATEGORY_IMAGE_SET');
    } catch (error) {
      await this.images.discard([key]);
      throw error;
    }
    // Seulement après la réussite de l'écriture en base.
    await this.images.discard([previous]);
    return { imageUrl: this.images.urls(key) };
  }

  async remove(id: string, actor: Actor) {
    const previous = await this.write(
      id,
      null,
      actor,
      'CATEGORY_IMAGE_REMOVED',
    );
    await this.images.discard([previous]);
  }

  private write(
    id: string,
    imageKey: string | null,
    actor: Actor,
    action: string,
  ): Promise<string | null> {
    return locked(this.prisma, 'categories', async (tx) => {
      const category = await tx.category.findUnique({
        where: { id },
        select: { imageKey: true },
      });
      if (!category || (imageKey === null && !category.imageKey)) {
        throw new NotFoundException(
          category ? 'Aucune photo à supprimer.' : 'Catégorie introuvable.',
        );
      }
      await tx.category.update({ where: { id }, data: { imageKey } });
      await writeAudit(tx, actor, action, 'Category', id, {
        before: { imageKey: category.imageKey },
        after: { imageKey },
      });
      return category.imageKey;
    });
  }
}
