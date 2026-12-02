import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { slugify } from '../categories/slugify.js';
import { Actor, writeAudit } from '../common/audit.js';
import { locked } from '../common/locked.js';
import { plural } from '../common/plural.js';
import type { Brand, Prisma } from '../generated/prisma/client.js';
import type { ProcessedImage } from '../media/image-processor.js';
import { ImagesService, ImageUrls } from '../media/images.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateBrandDto, UpdateBrandDto } from './brands.dto.js';

type Tx = Prisma.TransactionClient;

export interface AdminBrand {
  id: string;
  name: string;
  slug: string;
  logoUrl: ImageUrls | null;
  isActive: boolean;
  position: number;
  productCount: number;
  publishedProductCount: number;
}

/** Comparaison des noms sans casse ni accents. */
export const nameKey = (value: string) =>
  slugify(value) || value.trim().toLowerCase();

const ORDER = [
  { position: 'asc' },
  { name: 'asc' },
] satisfies Prisma.BrandOrderByWithRelationInput[];

function fieldError(field: string, message: string) {
  return { message, errors: { [field]: message } };
}

function snapshot({ name, slug, isActive, position }: Brand) {
  return { name, slug, isActive, position };
}

@Injectable()
export class BrandsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImagesService,
  ) {}

  async adminList(): Promise<AdminBrand[]> {
    const rows = await this.prisma.brand.findMany({
      orderBy: ORDER,
      include: {
        _count: {
          select: {
            products: true,
          },
        },
      },
    });
    const published = await this.prisma.product.groupBy({
      by: ['brandId'],
      where: {
        brandId: { not: null },
        status: 'ACTIVE',
        variants: { some: { isActive: true, price: { not: null } } },
        categories: {
          some: {
            category: {
              type: 'FAMILY',
              isActive: true,
              OR: [{ parentId: null }, { parent: { isActive: true } }],
            },
          },
        },
      },
      _count: { _all: true },
    });
    const publishedCounts = new Map(
      published.map((row) => [row.brandId, row._count._all]),
    );
    return rows.map((row) => ({
      ...this.view(row),
      productCount: row._count.products,
      publishedProductCount: publishedCounts.get(row.id) ?? 0,
    }));
  }

  /** Boutique : marques actives, sans identifiants ni compteurs. */
  async publicList() {
    const rows = await this.prisma.brand.findMany({
      where: { isActive: true },
      orderBy: ORDER,
    });
    return rows.map((row) => ({
      name: row.name,
      slug: row.slug,
      logoUrl: row.logoKey ? this.images.publicUrls(row.logoKey) : null,
    }));
  }

  create(dto: CreateBrandDto, actor: Actor) {
    return this.locked(async (tx) => {
      await this.checkName(tx, dto.name);
      const { _max } = await tx.brand.aggregate({ _max: { position: true } });
      const brand = await tx.brand.create({
        data: {
          name: dto.name,
          slug: await this.resolveSlug(tx, dto.name, dto.slug),
          isActive: dto.isActive ?? true,
          position: (_max.position ?? -1) + 1,
        },
      });
      await writeAudit(tx, actor, 'BRAND_CREATED', 'Brand', brand.id, {
        after: snapshot(brand),
      });
      return this.view(brand);
    });
  }

  update(id: string, dto: UpdateBrandDto, actor: Actor) {
    return this.locked(async (tx) => {
      const before = await this.find(tx, id);
      if (dto.name !== undefined && dto.name !== before.name) {
        await this.checkName(tx, dto.name, id);
      }
      const brand = await tx.brand.update({
        where: { id },
        data: {
          name: dto.name,
          // Renommer ne change pas l'adresse.
          slug:
            dto.slug === undefined || dto.slug === before.slug
              ? undefined
              : await this.resolveSlug(tx, before.name, dto.slug),
          isActive: dto.isActive,
        },
      });
      await writeAudit(tx, actor, 'BRAND_UPDATED', 'Brand', id, {
        before: snapshot(before),
        after: snapshot(brand),
      });
      return this.view(brand);
    });
  }

  async remove(id: string, actor: Actor) {
    const logoKey = await this.locked(async (tx) => {
      const brand = await this.find(tx, id);
      const products = await tx.product.count({ where: { brandId: id } });
      if (products) {
        throw new ConflictException(
          `Impossible de supprimer « ${brand.name} » : elle a ${plural(products, 'produit')}. Vous pouvez la désactiver pour la masquer de la boutique.`,
        );
      }
      await tx.brand.delete({ where: { id } });
      await writeAudit(tx, actor, 'BRAND_DELETED', 'Brand', id, {
        before: snapshot(brand),
      });
      return brand.logoKey;
    });
    await this.images.discard([logoKey]);
  }

  async setLogo(id: string, image: ProcessedImage, actor: Actor) {
    const key = await this.images.store('brands', image);
    let previous: string | null;
    try {
      previous = await this.writeLogo(id, key, actor, 'BRAND_LOGO_SET');
    } catch (error) {
      await this.images.discard([key]);
      throw error;
    }
    await this.images.discard([previous]);
    return { logoUrl: this.images.urls(key) };
  }

  async removeLogo(id: string, actor: Actor) {
    const previous = await this.writeLogo(
      id,
      null,
      actor,
      'BRAND_LOGO_REMOVED',
    );
    await this.images.discard([previous]);
  }

  private writeLogo(
    id: string,
    logoKey: string | null,
    actor: Actor,
    action: string,
  ) {
    return this.locked(async (tx) => {
      const brand = await this.find(tx, id);
      if (logoKey === null && !brand.logoKey) {
        throw new NotFoundException('Aucun logo à supprimer.');
      }
      await tx.brand.update({ where: { id }, data: { logoKey } });
      await writeAudit(tx, actor, action, 'Brand', id, {
        before: { logoKey: brand.logoKey },
        after: { logoKey },
      });
      return brand.logoKey;
    });
  }

  /** Le nouvel ordre d'affichage : toutes les marques, une fois chacune. */
  reorder(ids: string[], actor: Actor) {
    return this.locked(async (tx) => {
      const current = (
        await tx.brand.findMany({ orderBy: ORDER, select: { id: true } })
      ).map((brand) => brand.id);
      if (
        current.length !== ids.length ||
        !current.every((id) => ids.includes(id))
      ) {
        throw new BadRequestException(
          'La liste doit contenir exactement toutes les marques. Rechargez la page.',
        );
      }
      for (const [position, id] of ids.entries()) {
        await tx.brand.update({ where: { id }, data: { position } });
      }
      await writeAudit(tx, actor, 'BRAND_REORDERED', 'Brand', 'all', {
        before: { ids: current },
        after: { ids },
      });
    });
  }

  private locked<T>(work: (tx: Tx) => Promise<T>) {
    return locked(this.prisma, 'brands', work);
  }

  private logo(key: string | null) {
    return key ? this.images.urls(key) : null;
  }

  private view({ id, name, slug, logoKey, isActive, position }: Brand) {
    return {
      id,
      name,
      slug,
      logoUrl: this.logo(logoKey),
      isActive,
      position,
    };
  }

  private async find(tx: Tx, id: string) {
    const brand = await tx.brand.findUnique({ where: { id } });
    if (!brand) {
      throw new NotFoundException('Marque introuvable.');
    }
    return brand;
  }

  private async checkName(tx: Tx, name: string, ignoreId?: string) {
    const others = await tx.brand.findMany({
      where: ignoreId ? { id: { not: ignoreId } } : {},
      select: { name: true },
    });
    if (others.some((other) => nameKey(other.name) === nameKey(name))) {
      throw new ConflictException(
        fieldError('name', 'Une marque porte déjà ce nom.'),
      );
    }
  }

  private async resolveSlug(tx: Tx, name: string, requested?: string) {
    const taken = async (slug: string) =>
      (await tx.brand.count({ where: { slug } })) > 0;
    if (requested !== undefined) {
      if (await taken(requested)) {
        throw new ConflictException(
          fieldError('slug', 'Ce slug est déjà utilisé.'),
        );
      }
      return requested;
    }
    const base = slugify(name);
    if (!base) {
      throw new BadRequestException(
        fieldError('slug', 'Saisissez un slug : le nom n’en donne aucun.'),
      );
    }
    let slug = base;
    for (let n = 2; await taken(slug); n++) {
      slug = `${base}-${n}`;
    }
    return slug;
  }
}
