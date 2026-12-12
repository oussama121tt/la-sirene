import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Actor, writeAudit } from '../common/audit.js';
import { locked } from '../common/locked.js';
import { slugify } from '../categories/slugify.js';
import type { Prisma, Universe } from '../generated/prisma/client.js';
import type { ProcessedImage } from '../media/image-processor.js';
import { ImagesService } from '../media/images.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateUniverseDto, UpdateUniverseDto } from './universes.dto.js';
import { PECHE_ID, publicFamily } from './visibility.js';

type Tx = Prisma.TransactionClient;
const ORDER = [
  { position: 'asc' },
  { name: 'asc' },
] satisfies Prisma.UniverseOrderByWithRelationInput[];

const fieldError = (field: string, message: string) => ({
  message,
  errors: { [field]: message },
});

const snapshot = ({ name, slug, intro, position, isActive }: Universe) => ({
  name,
  slug,
  intro,
  position,
  isActive,
});

@Injectable()
export class UniversesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImagesService,
  ) {}

  private locked<T>(work: (tx: Tx) => Promise<T>) {
    return locked(this.prisma, 'categories', work);
  }

  private view(row: Universe) {
    const { imageKey, ...rest } = row;
    return { ...rest, imageUrl: imageKey ? this.images.urls(imageKey) : null };
  }

  // --- Administration -------------------------------------------------

  async adminList() {
    const rows = await this.prisma.universe.findMany({
      orderBy: ORDER,
      include: { _count: { select: { categories: true } } },
    });
    return rows.map(({ _count, ...row }) => ({
      ...this.view(row),
      isDefault: row.id === PECHE_ID,
      categoryCount: _count.categories,
    }));
  }

  create(dto: CreateUniverseDto, actor: Actor) {
    return this.locked(async (tx) => {
      const last = await tx.universe.aggregate({ _max: { position: true } });
      const universe = await tx.universe.create({
        data: {
          name: dto.name,
          slug: await this.resolveSlug(tx, dto.name, dto.slug),
          intro: dto.intro || null,
          isActive: dto.isActive ?? true,
          position: (last._max.position ?? -1) + 1,
        },
      });
      await writeAudit(tx, actor, 'UNIVERSE_CREATED', 'Universe', universe.id, {
        after: snapshot(universe),
      });
      return this.view(universe);
    });
  }

  update(id: string, dto: UpdateUniverseDto, actor: Actor) {
    return this.locked(async (tx) => {
      const before = await this.find(tx, id);
      if (id === PECHE_ID && dto.isActive === false) {
        // Les techniques y sont rattachées : la boutique n'aurait plus de pêche.
        throw new BadRequestException(
          fieldError('isActive', 'L’univers Pêche ne peut pas être désactivé.'),
        );
      }
      const universe = await tx.universe.update({
        where: { id },
        data: {
          name: dto.name,
          slug:
            dto.slug === undefined || dto.slug === before.slug
              ? undefined
              : await this.resolveSlug(tx, dto.name ?? before.name, dto.slug),
          intro: dto.intro === undefined ? undefined : dto.intro || null,
          isActive: dto.isActive,
        },
      });
      await writeAudit(tx, actor, 'UNIVERSE_UPDATED', 'Universe', id, {
        before: snapshot(before),
        after: snapshot(universe),
      });
      return this.view(universe);
    });
  }

  reorder(ids: string[], actor: Actor) {
    return this.locked(async (tx) => {
      const all = await tx.universe.findMany({ select: { id: true } });
      if (
        ids.length !== all.length ||
        !all.every((row) => ids.includes(row.id))
      ) {
        throw new BadRequestException('Liste des univers incomplète.');
      }
      for (const [position, id] of ids.entries()) {
        await tx.universe.update({ where: { id }, data: { position } });
      }
      await writeAudit(tx, actor, 'UNIVERSE_REORDERED', 'Universe', 'all', {
        after: { ids },
      });
    });
  }

  async remove(id: string, actor: Actor) {
    const key = await this.locked(async (tx) => {
      const universe = await this.find(tx, id);
      if (id === PECHE_ID) {
        throw new ConflictException(
          'L’univers Pêche ne peut pas être supprimé.',
        );
      }
      const count = await tx.category.count({ where: { universeId: id } });
      if (count) {
        throw new ConflictException(
          `Impossible de supprimer « ${universe.name} » : ${count} ${count > 1 ? 'catégories y sont rattachées' : 'catégorie y est rattachée'}. Vous pouvez le désactiver pour le masquer de la boutique.`,
        );
      }
      await tx.universe.delete({ where: { id } });
      await writeAudit(tx, actor, 'UNIVERSE_DELETED', 'Universe', id, {
        before: snapshot(universe),
      });
      return universe.imageKey;
    });
    await this.images.discard([key]);
  }

  async setImage(id: string, image: ProcessedImage, actor: Actor) {
    const key = await this.images.store('categories', image);
    let previous: string | null;
    try {
      previous = await this.writeImage(id, key, actor);
    } catch (error) {
      await this.images.discard([key]);
      throw error;
    }
    await this.images.discard([previous]);
    return { imageUrl: this.images.urls(key) };
  }

  async removeImage(id: string, actor: Actor) {
    const previous = await this.writeImage(id, null, actor);
    await this.images.discard([previous]);
  }

  private writeImage(id: string, imageKey: string | null, actor: Actor) {
    return this.locked(async (tx) => {
      const universe = await this.find(tx, id);
      if (imageKey === null && !universe.imageKey) {
        throw new NotFoundException('Aucune photo à supprimer.');
      }
      await tx.universe.update({ where: { id }, data: { imageKey } });
      await writeAudit(tx, actor, 'UNIVERSE_IMAGE', 'Universe', id, {
        before: { imageKey: universe.imageKey },
        after: { imageKey },
      });
      return universe.imageKey;
    });
  }

  private async find(tx: Tx, id: string) {
    const universe = await tx.universe.findUnique({ where: { id } });
    if (!universe) throw new NotFoundException('Univers introuvable.');
    return universe;
  }

  private async resolveSlug(tx: Tx, name: string, requested?: string) {
    const taken = async (slug: string) =>
      (await tx.universe.count({ where: { slug } })) > 0;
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
    for (let n = 2; await taken(slug); n++) slug = `${base}-${n}`;
    return slug;
  }

  // --- Public ---------------------------------------------------------

  /**
   * Les univers actifs, chacun avec ses familles actives (cartes) et leur
   * nombre de produits publiés. Un univers inactif, ou une famille inactive,
   * n'apparaît jamais.
   */
  async publicList() {
    const [universes, counts] = await Promise.all([
      this.prisma.universe.findMany({
        where: { isActive: true },
        orderBy: ORDER,
        include: {
          categories: {
            where: { isActive: true, parentId: null },
            orderBy: [{ type: 'asc' }, { position: 'asc' }, { name: 'asc' }],
          },
        },
      }),
      this.familyCounts(),
    ]);
    return universes.map((universe) => this.publicView(universe, counts));
  }

  async publicOne(slug: string) {
    const universe = await this.prisma.universe.findFirst({
      where: { slug, isActive: true },
      include: {
        categories: {
          where: { isActive: true, parentId: null },
          orderBy: [{ type: 'asc' }, { position: 'asc' }, { name: 'asc' }],
        },
      },
    });
    if (!universe) throw new NotFoundException('Univers introuvable.');
    return this.publicView(universe, await this.familyCounts());
  }

  /** Produits publiés par famille de premier niveau (sous-familles comprises). */
  private async familyCounts(): Promise<Map<string, number>> {
    const rows = await this.prisma.productCategory.findMany({
      where: {
        category: publicFamily,
        product: {
          status: 'ACTIVE',
          OR: [{ brandId: null }, { brand: { isActive: true } }],
          variants: { some: { isActive: true, price: { not: null } } },
        },
      },
      select: {
        productId: true,
        category: { select: { id: true, parentId: true } },
      },
    });
    // Un produit compte une fois par famille de premier niveau.
    const seen = new Set<string>();
    const counts = new Map<string, number>();
    for (const { productId, category } of rows) {
      const root = category.parentId ?? category.id;
      const key = `${root}:${productId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      counts.set(root, (counts.get(root) ?? 0) + 1);
    }
    return counts;
  }

  private publicView(
    universe: Universe & {
      categories: {
        id: string;
        type: 'FAMILY' | 'TECHNIQUE';
        name: string;
        slug: string;
        imageKey: string | null;
      }[];
    },
    counts: Map<string, number>,
  ) {
    const card = (c: (typeof universe.categories)[number]) => ({
      name: c.name,
      slug: c.slug,
      image: c.imageKey ? this.images.publicUrls(c.imageKey) : null,
      productCount: counts.get(c.id) ?? 0,
    });
    const families = universe.categories
      .filter((c) => c.type === 'FAMILY')
      .map(card);
    return {
      name: universe.name,
      slug: universe.slug,
      intro: universe.intro,
      image: universe.imageKey
        ? this.images.publicUrls(universe.imageKey)
        : null,
      // Une famille sans produit publié reste affichée : la boutique se remplit.
      families,
      techniques: universe.categories
        .filter((c) => c.type === 'TECHNIQUE')
        .map(card),
      productCount: families.reduce((sum, f) => sum + f.productCount, 0),
    };
  }
}
