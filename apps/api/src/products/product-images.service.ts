import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Actor, writeAudit } from '../common/audit.js';
import { locked } from '../common/locked.js';
import type { Prisma, ProductImage } from '../generated/prisma/client.js';
import type { ProcessedImage } from '../media/image-processor.js';
import { ImagesService, ImageUrls } from '../media/images.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { imagesLockName, refusePublication } from './product-state.js';

export const MAX_PRODUCT_IMAGES = 10;
const LIMIT_ERROR = `${MAX_PRODUCT_IMAGES} photos au maximum par produit`;

export interface ProductImageView {
  id: string;
  alt: string;
  position: number;
  width: number;
  height: number;
  urls: ImageUrls;
}

type Tx = Prisma.TransactionClient;

@Injectable()
export class ProductImagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImagesService,
  ) {}

  /** La première est la photo principale. */
  async list(productId: string): Promise<ProductImageView[]> {
    await this.product(this.prisma, productId);
    const rows = await this.rows(this.prisma, productId);
    return rows.map((row) => this.view(row));
  }

  async add(productId: string, files: ProcessedImage[], actor: Actor) {
    // Contrôle rapide avant d'écrire sur le disque ; refait sous verrou.
    await this.checkRoom(this.prisma, productId, files.length);

    const stored: (ProcessedImage & { key: string })[] = [];
    try {
      for (const file of files) {
        const key = await this.images.store('products', file);
        stored.push({ ...file, key });
      }
      await this.locked(productId, async (tx) => {
        const { name, count } = await this.checkRoom(
          tx,
          productId,
          stored.length,
        );
        await tx.productImage.createMany({
          data: stored.map((file, index) => ({
            productId,
            storageKey: file.key,
            alt: name.slice(0, 160),
            position: count + index,
            width: file.width,
            height: file.height,
          })),
        });
        await writeAudit(
          tx,
          actor,
          'PRODUCT_IMAGES_ADDED',
          'Product',
          productId,
          { after: { storageKeys: stored.map((file) => file.key) } },
        );
      });
    } catch (error) {
      await this.images.discard(stored.map((file) => file.key));
      throw error;
    }
    return this.list(productId);
  }

  async reorder(productId: string, ids: string[], actor: Actor) {
    await this.locked(productId, async (tx) => {
      await this.product(tx, productId);
      const current = (await this.rows(tx, productId)).map((row) => row.id);
      if (
        current.length !== ids.length ||
        !current.every((id) => ids.includes(id))
      ) {
        throw new BadRequestException(
          'La liste doit contenir exactement les photos du produit. Rechargez la page.',
        );
      }
      await this.positions(tx, ids);
      await writeAudit(
        tx,
        actor,
        'PRODUCT_IMAGES_REORDERED',
        'Product',
        productId,
        { before: { ids: current }, after: { ids } },
      );
    });
  }

  async setAlt(productId: string, imageId: string, alt: string, actor: Actor) {
    return this.locked(productId, async (tx) => {
      const before = await this.own(tx, productId, imageId);
      const image = await tx.productImage.update({
        where: { id: imageId },
        data: { alt },
      });
      await writeAudit(
        tx,
        actor,
        'PRODUCT_IMAGE_UPDATED',
        'Product',
        productId,
        {
          before: { imageId, alt: before.alt },
          after: { imageId, alt },
        },
      );
      return this.view(image);
    });
  }

  async remove(productId: string, imageId: string, actor: Actor) {
    const key = await this.locked(productId, async (tx) => {
      const image = await this.own(tx, productId, imageId);
      const { status } = await tx.product.findUniqueOrThrow({
        where: { id: productId },
        select: { status: true },
      });
      if (
        status === 'ACTIVE' &&
        (await tx.productImage.count({ where: { productId } })) === 1
      ) {
        refusePublication(
          [{ code: 'photo', message: 'Ajoutez au moins une photo.' }],
          'Ce produit est publié : il doit garder au moins une photo.',
        );
      }
      await tx.productImage.delete({ where: { id: imageId } });
      // Les positions restent continues : la suivante devient principale.
      const left = await this.rows(tx, productId);
      await this.positions(
        tx,
        left.map((row) => row.id),
      );
      await writeAudit(
        tx,
        actor,
        'PRODUCT_IMAGE_DELETED',
        'Product',
        productId,
        {
          before: { imageId, storageKey: image.storageKey, alt: image.alt },
        },
      );
      return image.storageKey;
    });
    await this.images.discard([key]);
  }

  private locked<T>(productId: string, work: (tx: Tx) => Promise<T>) {
    return locked(this.prisma, imagesLockName(productId), work);
  }

  private async product(tx: Tx, id: string) {
    const product = await tx.product.findUnique({
      where: { id },
      select: { name: true },
    });
    if (!product) {
      throw new NotFoundException('Produit introuvable.');
    }
    return product;
  }

  private async checkRoom(tx: Tx, productId: string, adding: number) {
    const { name } = await this.product(tx, productId);
    const count = await tx.productImage.count({ where: { productId } });
    if (count + adding > MAX_PRODUCT_IMAGES) {
      throw new BadRequestException({
        message: LIMIT_ERROR,
        errors: { file: LIMIT_ERROR },
      });
    }
    return { name, count };
  }

  /** La photo doit appartenir à CE produit, sinon elle n'existe pas. */
  private async own(tx: Tx, productId: string, imageId: string) {
    const image = await tx.productImage.findFirst({
      where: { id: imageId, productId },
    });
    if (!image) {
      throw new NotFoundException('Photo introuvable.');
    }
    return image;
  }

  private rows(tx: Tx, productId: string) {
    return tx.productImage.findMany({
      where: { productId },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    });
  }

  private async positions(tx: Tx, ids: string[]) {
    for (const [position, id] of ids.entries()) {
      await tx.productImage.update({ where: { id }, data: { position } });
    }
  }

  private view(row: ProductImage): ProductImageView {
    const { id, alt, position, width, height, storageKey } = row;
    return {
      id,
      alt,
      position,
      width,
      height,
      urls: this.images.urls(storageKey),
    };
  }
}
