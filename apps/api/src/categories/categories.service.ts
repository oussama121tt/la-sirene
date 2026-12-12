import { PECHE_ID, publicFamily } from '../universes/visibility.js';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AttributesService } from '../attributes/attributes.service.js';
import { Actor, writeAudit } from '../common/audit.js';
import { locked } from '../common/locked.js';
import { plural } from '../common/plural.js';
import type {
  Category,
  CategoryType,
  Prisma,
} from '../generated/prisma/client.js';
import { ImagesService, ImageUrls } from '../media/images.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateCategoryDto, UpdateCategoryDto } from './categories.dto.js';
import { slugify } from './slugify.js';

type Tx = Prisma.TransactionClient;

/** Les erreurs de champ d'une caractéristique, repérées par sa place. */
function withPrefix(error: unknown, prefix: string) {
  if (error instanceof HttpException) {
    const body = error.getResponse();
    const fields =
      typeof body === 'object' && body !== null && 'errors' in body
        ? (body.errors as Record<string, string>)
        : null;
    if (fields) {
      // Même statut qu'à l'origine (400, ou 409 pour un doublon).
      return new HttpException(
        {
          message: 'Données invalides.',
          errors: Object.fromEntries(
            Object.entries(fields).map(([key, message]) => [
              `${prefix}${key}`,
              message,
            ]),
          ),
        },
        error.getStatus(),
      );
    }
  }
  return error;
}

export interface AdminCategory {
  id: string;
  universeId: string | null;
  type: CategoryType;
  parentId: string | null;
  name: string;
  slug: string;
  intro: string | null;
  imageUrl: ImageUrls | null;
  position: number;
  isActive: boolean;
  productCount: number;
  publishedProductCount: number;
  children: AdminCategory[];
}

export interface PublicCategory {
  type: CategoryType;
  name: string;
  slug: string;
  intro: string | null;
  imageUrl: ImageUrls | null;
  productCount: number;
  children: PublicCategory[];
}

const ORDER = [
  { type: 'asc' },
  { position: 'asc' },
  { name: 'asc' },
] satisfies Prisma.CategoryOrderByWithRelationInput[];

/** Erreur rattachée à un champ du formulaire. */
function fieldError(field: string, message: string) {
  return { message, errors: { [field]: message } };
}

function snapshot(category: Category) {
  const { type, parentId, universeId, name, slug, intro, position, isActive } =
    category;
  return {
    type,
    parentId,
    universeId,
    name,
    slug,
    intro,
    position,
    isActive,
  };
}

@Injectable()
export class CategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImagesService,
    private readonly attributes: AttributesService,
  ) {}

  private saved({ imageKey, ...category }: Category) {
    return { ...category, imageUrl: this.imageUrl(imageKey) };
  }

  private imageUrl(key: string | null) {
    return key ? this.images.urls(key) : null;
  }

  async adminTree(): Promise<AdminCategory[]> {
    const [rows, publishedRows] = await Promise.all([
      this.prisma.category.findMany({
        orderBy: ORDER,
        include: { _count: { select: { products: true } } },
      }),
      this.prisma.productCategory.groupBy({
        by: ['categoryId'],
        where: {
          product: {
            status: 'ACTIVE',
            variants: { some: { isActive: true, price: { not: null } } },
            // Une marque désactivée les masque déjà.
            OR: [{ brandId: null }, { brand: { isActive: true } }],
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
        },
        _count: { _all: true },
      }),
    ]);
    const publishedCounts = new Map(
      publishedRows.map((row) => [row.categoryId, row._count._all]),
    );
    const nodes: AdminCategory[] = rows.map((row) => ({
      id: row.id,
      type: row.type,
      parentId: row.parentId,
      universeId: row.universeId,
      name: row.name,
      slug: row.slug,
      intro: row.intro,
      imageUrl: this.imageUrl(row.imageKey),
      position: row.position,
      isActive: row.isActive,
      productCount: row._count.products,
      publishedProductCount: publishedCounts.get(row.id) ?? 0,
      children: [],
    }));
    const roots = nodes.filter((node) => node.parentId === null);
    for (const root of roots) {
      root.children = nodes.filter((node) => node.parentId === root.id);
      root.publishedProductCount += root.children.reduce(
        (sum, child) => sum + child.publishedProductCount,
        0,
      );
    }
    return roots;
  }

  /** Boutique : catégories actives, sans identifiants ni compteurs. */
  async publicTree(): Promise<PublicCategory[]> {
    const rows = await this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: ORDER,
      select: {
        id: true,
        type: true,
        name: true,
        slug: true,
        intro: true,
        imageKey: true,
        parentId: true,
        universe: { select: { isActive: true } },
        _count: {
          select: {
            products: {
              where: {
                product: {
                  status: 'ACTIVE',
                  OR: [{ brandId: null }, { brand: { isActive: true } }],
                  categories: { some: { category: publicFamily } },
                  variants: { some: { isActive: true, price: { not: null } } },
                },
              },
            },
          },
        },
      },
    });
    // Le nombre d’une catégorie parente inclut les produits de ses enfants.
    const productCounts = new Map(
      rows.map((row) => [row.id, row._count.products]),
    );
    for (const row of rows) {
      if (row.parentId) {
        productCounts.set(
          row.parentId,
          (productCounts.get(row.parentId) ?? 0) + row._count.products,
        );
      }
    }
    const view = (
      row: (typeof rows)[number],
    ): PublicCategory & { productCount: number } => ({
      type: row.type,
      name: row.name,
      slug: row.slug,
      intro: row.intro,
      imageUrl: row.imageKey ? this.images.publicUrls(row.imageKey) : null,
      productCount: productCounts.get(row.id) ?? 0,
      // Les enfants d'une catégorie désactivée ne sont jamais atteints.
      children: rows.filter((child) => child.parentId === row.id).map(view),
    });
    // Une catégorie d'un univers inactif n'est pas publique.
    return rows
      .filter(
        (row) =>
          row.parentId === null && (!row.universe || row.universe.isActive),
      )
      .map(view);
  }

  create(dto: CreateCategoryDto, actor: Actor) {
    return this.locked(async (tx) => {
      const parentId = dto.parentId ?? null;
      await this.checkParent(tx, parentId, dto.type);
      await this.checkName(tx, dto.name, dto.type, parentId);
      const definitions = dto.attributes ?? [];
      if (definitions.length && dto.type !== 'FAMILY') {
        throw new BadRequestException(
          fieldError(
            'attributes',
            'Les caractéristiques se définissent sur les familles uniquement.',
          ),
        );
      }
      const category = await tx.category.create({
        data: {
          name: dto.name,
          type: dto.type,
          parentId,
          universeId: await this.resolveUniverse(
            tx,
            dto.type,
            parentId,
            dto.universeId,
            null,
          ),
          slug: await this.resolveSlug(tx, dto.name, dto.slug),
          intro: dto.intro || null,
          isActive: dto.isActive ?? true,
          position: await this.nextPosition(tx, dto.type, parentId),
        },
      });
      for (const [index, definition] of definitions.entries()) {
        try {
          await this.attributes.createIn(tx, category.id, definition, actor);
        } catch (error) {
          throw withPrefix(error, `attributes.${index}.`);
        }
      }
      await this.audit(tx, actor, 'CATEGORY_CREATED', category.id, {
        after: snapshot(category),
      });
      return this.saved(category);
    });
  }

  update(id: string, dto: UpdateCategoryDto, actor: Actor) {
    return this.locked(async (tx) => {
      const before = await this.find(tx, id);
      const type = dto.type ?? before.type;
      const parentId =
        dto.parentId === undefined ? before.parentId : dto.parentId;
      const name = dto.name ?? before.name;
      const moved = type !== before.type || parentId !== before.parentId;

      if (moved) {
        const children = await tx.category.count({ where: { parentId: id } });
        if (children && type !== before.type) {
          throw new BadRequestException(
            fieldError(
              'type',
              'Cette catégorie a des sous-catégories : son type ne peut pas changer.',
            ),
          );
        }
        if (parentId === id || (children && parentId !== null)) {
          throw new BadRequestException(
            fieldError(
              'parentId',
              'Les catégories se limitent à deux niveaux (parent puis enfant).',
            ),
          );
        }
        await this.checkParent(tx, parentId, type);
        await this.checkAttributes(tx, before, type, parentId);
      }
      if (moved || name !== before.name) {
        await this.checkName(tx, name, type, parentId, id);
      }

      const category = await tx.category.update({
        where: { id },
        data: {
          name,
          type,
          parentId,
          universeId:
            moved || dto.universeId !== undefined
              ? await this.resolveUniverse(
                  tx,
                  type,
                  parentId,
                  dto.universeId,
                  before.universeId,
                )
              : undefined,
          // Renommer ne change pas l'adresse : le slug reste, sauf demande.
          slug:
            dto.slug === undefined || dto.slug === before.slug
              ? undefined
              : await this.resolveSlug(tx, name, dto.slug),
          intro: dto.intro === undefined ? undefined : dto.intro || null,
          isActive: dto.isActive,
          position: moved
            ? await this.nextPosition(tx, type, parentId)
            : undefined,
        },
      });
      await this.audit(tx, actor, 'CATEGORY_UPDATED', id, {
        before: snapshot(before),
        after: snapshot(category),
      });
      return this.saved(category);
    });
  }

  async remove(id: string, actor: Actor) {
    const imageKey = await this.locked(async (tx) => {
      const category = await this.find(tx, id);
      const products = await tx.productCategory.count({
        where: { categoryId: id },
      });
      const children = await tx.category.count({ where: { parentId: id } });
      const attributes = await tx.attributeDefinition.count({
        where: { categoryId: id },
      });
      const content = [
        products && plural(products, 'produit'),
        children && plural(children, 'sous-catégorie'),
        attributes &&
          plural(
            attributes,
            'définition d’attribut',
            'définitions d’attributs',
          ),
      ].filter(Boolean);
      if (content.length) {
        throw new ConflictException(
          `Impossible de supprimer « ${category.name} » : elle contient ${content.join(' et ')}. Vous pouvez la désactiver pour la masquer de la boutique.`,
        );
      }
      await tx.category.delete({ where: { id } });
      await this.audit(tx, actor, 'CATEGORY_DELETED', id, {
        before: snapshot(category),
      });
      return category.imageKey;
    });
    // La photo disparaît avec la catégorie, une fois la base à jour.
    await this.images.discard([imageKey]);
  }

  reorder(ids: string[], actor: Actor) {
    return this.locked(async (tx) => {
      const first = await this.find(tx, ids[0]);
      const { type, parentId } = first;
      const siblings = await tx.category.findMany({
        where: { type, parentId },
        orderBy: ORDER,
        select: { id: true },
      });
      const current = siblings.map((sibling) => sibling.id);
      if (
        current.length !== ids.length ||
        !current.every((id) => ids.includes(id))
      ) {
        throw new BadRequestException(
          'La liste doit contenir exactement les catégories d’un même niveau. Rechargez la page.',
        );
      }
      for (const [position, id] of ids.entries()) {
        await tx.category.update({ where: { id }, data: { position } });
      }
      // L'entité est le niveau réordonné : le parent, ou le type à la racine.
      await this.audit(tx, actor, 'CATEGORY_REORDERED', parentId ?? type, {
        before: { ids: current },
        after: { ids },
      });
    });
  }

  private locked<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    return locked(this.prisma, 'categories', work);
  }

  private async find(tx: Tx, id: string): Promise<Category> {
    const category = await tx.category.findUnique({ where: { id } });
    if (!category) {
      throw new NotFoundException('Catégorie introuvable.');
    }
    return category;
  }

  private async checkAttributes(
    tx: Tx,
    category: Category,
    type: CategoryType,
    parentId: string | null,
  ) {
    const own = await tx.attributeDefinition.findMany({
      where: { categoryId: category.id },
      select: { key: true },
    });
    if (type !== category.type) {
      // Un produit garde exactement une famille.
      const products = await tx.productCategory.count({
        where: { categoryId: category.id },
      });
      if (products) {
        throw new BadRequestException(
          fieldError(
            'type',
            `Cette catégorie contient ${plural(products, 'produit')} : son type ne peut pas changer.`,
          ),
        );
      }
    }
    if (own.length && type !== 'FAMILY') {
      throw new BadRequestException(
        fieldError(
          'type',
          'Cette famille a des caractéristiques : son type ne peut pas changer.',
        ),
      );
    }
    if (parentId === category.parentId) {
      return;
    }
    await this.checkInherited(tx, category);
    if (parentId === null) {
      return;
    }
    // La clé doit rester unique dans la famille d'accueil.
    const clash = await tx.attributeDefinition.findFirst({
      where: {
        key: { in: own.map((entry) => entry.key) },
        category: { OR: [{ id: parentId }, { parentId }] },
        categoryId: { not: category.id },
      },
      select: { label: true },
    });
    if (clash) {
      throw new BadRequestException(
        fieldError(
          'parentId',
          `La famille d’accueil a déjà la caractéristique « ${clash.label} ».`,
        ),
      );
    }
  }

  /** Quitter un parent ferait perdre les caractéristiques héritées. */
  private async checkInherited(tx: Tx, category: Category) {
    if (!category.parentId) {
      return;
    }
    const keys = (
      await tx.attributeDefinition.findMany({
        where: { categoryId: category.parentId },
        select: { key: true },
      })
    ).map((attribute) => attribute.key);
    if (!keys.length) {
      return;
    }
    const [{ count }] = await tx.$queryRaw<{ count: number }[]>`
      SELECT count(DISTINCT p.id)::int AS count
      FROM "Product" p
      JOIN "ProductCategory" pc ON pc."productId" = p.id
      LEFT JOIN "ProductVariant" v ON v."productId" = p.id
      WHERE pc."categoryId" = ${category.id}
        AND (jsonb_exists_any(p.attributes, ${keys}::text[])
          OR jsonb_exists_any(v.attributes, ${keys}::text[]))`;
    if (count) {
      throw new BadRequestException(
        fieldError(
          'parentId',
          `Des caractéristiques de la famille actuelle sont utilisées par ${plural(count, 'produit')} : la déplacer les perdrait.`,
        ),
      );
    }
  }

  /**
   * L'univers d'une catégorie de premier niveau : Pêche pour une technique,
   * celui choisi (Pêche par défaut) pour une famille. Une sous-catégorie n'en
   * a pas : elle suit son parent.
   */
  private async resolveUniverse(
    tx: Tx,
    type: CategoryType,
    parentId: string | null,
    requested: string | null | undefined,
    current: string | null,
  ): Promise<string | null> {
    if (parentId !== null) return null;
    if (type === 'TECHNIQUE') {
      if (requested && requested !== PECHE_ID) {
        throw new BadRequestException(
          fieldError(
            'universeId',
            'Les techniques appartiennent à l’univers Pêche.',
          ),
        );
      }
    }
    const wanted =
      type === 'TECHNIQUE' ? PECHE_ID : (requested ?? current ?? PECHE_ID);
    if (wanted === PECHE_ID) {
      await tx.universe.upsert({
        where: { id: PECHE_ID },
        update: {},
        create: { id: PECHE_ID, name: 'Pêche', slug: 'peche' },
      });
    } else if (!(await tx.universe.findUnique({ where: { id: wanted } }))) {
      throw new BadRequestException(
        fieldError('universeId', 'Univers introuvable.'),
      );
    }
    return wanted;
  }

  private async checkParent(
    tx: Tx,
    parentId: string | null,
    type: CategoryType,
  ) {
    if (parentId === null) {
      return;
    }
    const parent = await tx.category.findUnique({ where: { id: parentId } });
    const problem = !parent
      ? 'Catégorie parente introuvable.'
      : parent.parentId !== null
        ? 'Les catégories se limitent à deux niveaux (parent puis enfant).'
        : parent.type !== type
          ? 'La catégorie parente doit être du même type.'
          : null;
    if (problem) {
      throw new BadRequestException(fieldError('parentId', problem));
    }
  }

  private async checkName(
    tx: Tx,
    name: string,
    type: CategoryType,
    parentId: string | null,
    ignoreId?: string,
  ) {
    const siblings = await tx.category.findMany({
      where: { type, parentId, id: ignoreId ? { not: ignoreId } : undefined },
      select: { name: true },
    });
    // Sans tenir compte de la casse ni des accents.
    const key = (value: string) => slugify(value) || value.toLowerCase();
    if (siblings.some((sibling) => key(sibling.name) === key(name))) {
      throw new ConflictException(
        fieldError('name', 'Une catégorie porte déjà ce nom à ce niveau.'),
      );
    }
  }

  private async resolveSlug(tx: Tx, name: string, requested?: string) {
    const taken = async (slug: string) =>
      (await tx.category.count({ where: { slug } })) > 0;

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
    // Même nom ailleurs dans l'arbre : « accessoires-2 », « accessoires-3 »…
    let slug = base;
    for (let n = 2; await taken(slug); n++) {
      slug = `${base}-${n}`;
    }
    return slug;
  }

  private async nextPosition(
    tx: Tx,
    type: CategoryType,
    parentId: string | null,
  ) {
    const { _max } = await tx.category.aggregate({
      where: { type, parentId },
      _max: { position: true },
    });
    return (_max.position ?? -1) + 1;
  }

  private audit(
    tx: Tx,
    actor: Actor,
    action: string,
    entityId: string,
    change: { before?: object; after?: object },
  ) {
    return writeAudit(tx, actor, action, 'Category', entityId, change);
  }
}
