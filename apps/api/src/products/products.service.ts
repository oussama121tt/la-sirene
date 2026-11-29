// Écritures sur les produits et leurs variantes.
//
// Toutes passent par le verrou des catégories : la famille et ses
// caractéristiques ne changent pas pendant qu'on contrôle les valeurs.
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Definition } from '../attributes/attribute-types.js';
import { familyDefinitions } from '../attributes/definitions.js';
import { validateAttributeValues } from '../attributes/validate-values.js';
import { slugify } from '../categories/slugify.js';
import { Actor, writeAudit } from '../common/audit.js';
import { locked } from '../common/locked.js';
import { Prisma } from '../generated/prisma/client.js';
import type {
  AdminRole,
  Product,
  ProductStatus,
  ProductVariant,
} from '../generated/prisma/client.js';
import { ImagesService } from '../media/images.service.js';
import { lockVariant, StockService } from '../stock/stock.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { formatMoney } from './money.js';
import { lockImages, missingOf, refusePublication } from './product-state.js';
import { seesCost } from './product-reads.service.js';
import type {
  AddVariantDto,
  CreateProductDto,
  DefaultVariantDto,
  FamilyPreviewDto,
  NewVariantDto,
  UpdateProductDto,
  UpdateVariantDto,
} from './products.dto.js';
import {
  display,
  nextSku,
  searchText,
  skuBase,
  variantLabel,
  variantSignature,
} from './rules.js';

type Tx = Prisma.TransactionClient;
type Values = Record<string, unknown>;

export interface Author {
  actor: Actor;
  role: AdminRole;
}

export const STALE =
  'Ce produit a été modifié par quelqu’un d’autre. Rechargez la page.';
const COPY = ' (copie)';

export const TRANSITIONS: Record<ProductStatus, ProductStatus[]> = {
  DRAFT: ['ACTIVE'],
  ACTIVE: ['ARCHIVED'],
  ARCHIVED: ['DRAFT'],
};

function fieldError(field: string, message: string) {
  return { message, errors: { [field]: message } };
}

const json = (value: unknown) => value as Prisma.InputJsonValue;

/** Le prix d'achat est réservé à ADMIN, y compris pour l'effacer. */
function checkCost(role: AdminRole, variants: { costPrice?: string | null }[]) {
  if (
    !seesCost(role) &&
    variants.some((variant) => variant.costPrice !== undefined)
  ) {
    throw new ForbiddenException(
      'Seul un administrateur peut saisir le prix d’achat.',
    );
  }
}

/** Le prix barré dépasse strictement le prix de vente. */
export function checkPrices(
  price: Prisma.Decimal | string | null | undefined,
  compareAt: Prisma.Decimal | string | null | undefined,
  prefix: string,
) {
  if (compareAt === null || compareAt === undefined) {
    return;
  }
  if (
    price === null ||
    price === undefined ||
    !new Prisma.Decimal(compareAt).gt(price)
  ) {
    throw new BadRequestException(
      fieldError(
        `${prefix}compareAtPrice`,
        'Le prix barré doit être supérieur au prix de vente.',
      ),
    );
  }
}

/** Les valeurs saisies sont valides, même sur un brouillon incomplet. */
export function checkValues(
  definitions: Definition[],
  level: 'PRODUCT' | 'VARIANT',
  input: Values,
  prefix: string,
): Values {
  const { values, errors } = validateAttributeValues(
    definitions,
    level,
    input,
    { complete: false },
  );
  const entries = Object.entries(errors);
  if (entries.length) {
    throw new BadRequestException({
      message: 'Caractéristiques invalides.',
      errors: Object.fromEntries(
        entries.map(([key, message]) => [`${prefix}${key}`, message]),
      ),
    });
  }
  return values;
}

function checkDistinct(variants: { attributes: unknown }[]) {
  const signatures = variants.map((variant) =>
    variantSignature(variant.attributes as Values),
  );
  if (new Set(signatures).size !== signatures.length) {
    throw new ConflictException(
      fieldError(
        'variants',
        'Deux variantes ont les mêmes caractéristiques : distinguez-les.',
      ),
    );
  }
}

function productSnapshot(product: Product, categoryIds: string[]) {
  const {
    name,
    slug,
    shortDescription,
    description,
    brandId,
    attributes,
    status,
  } = product;
  return {
    name,
    slug,
    shortDescription,
    description,
    brandId,
    attributes,
    status,
    categoryIds: [...categoryIds].sort(),
  };
}

function variantSnapshot(variant: ProductVariant) {
  return {
    variantId: variant.id,
    sku: variant.sku,
    ean: variant.ean,
    price: formatMoney(variant.price),
    compareAtPrice: formatMoney(variant.compareAtPrice),
    costPrice: formatMoney(variant.costPrice),
    lowStockThreshold: variant.lowStockThreshold,
    availability: variant.availability,
    attributes: variant.attributes,
    isActive: variant.isActive,
  };
}

/** Seulement ce qui a changé (plus les champs à toujours garder). */
function changes(before: object, after: object, keep: string[] = []) {
  const previous = before as Values;
  const next = after as Values;
  const keys = Object.keys(next).filter(
    (key) =>
      keep.includes(key) ||
      JSON.stringify(previous[key]) !== JSON.stringify(next[key]),
  );
  const pick = (source: Values) =>
    Object.fromEntries(keys.map((key) => [key, source[key]]));
  return { before: pick(previous), after: pick(next) };
}

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImagesService,
  ) {}

  create(dto: CreateProductDto, { actor, role }: Author) {
    checkCost(role, dto.variants);
    return this.locked(async (tx) => {
      const familyId = await this.family(tx, dto.categoryIds);
      const number = await this.nextNumber(tx);
      await this.checkBrand(tx, dto.brandId);
      const definitions = await familyDefinitions(tx, familyId);
      const attributes = checkValues(
        definitions,
        'PRODUCT',
        dto.attributes ?? {},
        'attributes.',
      );
      const variants = await this.newVariants(
        tx,
        skuBase(await this.familyName(tx, familyId), number),
        definitions,
        dto.variants,
        actor,
      );
      checkDistinct(variants);

      const product = await tx.product.create({
        data: {
          number,
          name: dto.name,
          slug: await this.resolveSlug(tx, dto.name, dto.slug),
          shortDescription: dto.shortDescription ?? null,
          description: dto.description ?? null,
          brandId: dto.brandId ?? null,
          attributes: json(attributes),
          searchText: searchText(dto.name, variants),
          categories: {
            create: dto.categoryIds.map((categoryId) => ({ categoryId })),
          },
          variants: {
            create: variants.map(
              // Le stock initial n'est pas une colonne : voir plus bas.
              // oxlint-disable-next-line no-unused-vars
              ({ initialStock, ...variant }, position) => ({
                ...variant,
                position,
              }),
            ),
          },
        },
        include: { variants: { orderBy: { position: 'asc' } } },
      });
      for (const [position, variant] of product.variants.entries()) {
        await this.initialStock(
          tx,
          variant.id,
          variants[position].initialStock,
          actor,
        );
      }
      await this.audit(tx, actor, 'PRODUCT_CREATED', product.id, {
        after: {
          ...productSnapshot(product, dto.categoryIds),
          variants: product.variants.map(variantSnapshot),
        },
      });
      return product.id;
    });
  }

  update(id: string, dto: UpdateProductDto, { actor, role }: Author) {
    if (dto.defaultVariant) {
      checkCost(role, [dto.defaultVariant]);
    }
    return this.write(id, dto.updatedAt, async (tx, before) => {
      if (dto.defaultVariant && before.variants.length !== 1) {
        throw new ConflictException(
          'Ce produit a plusieurs variantes : modifiez-les une par une.',
        );
      }
      const categoryIds = dto.categoryIds ?? before.categoryIds;
      const familyId = await this.family(tx, categoryIds);
      if (dto.brandId !== undefined) {
        await this.checkBrand(tx, dto.brandId);
      }
      const definitions = await familyDefinitions(tx, familyId);
      const moved = familyId !== before.familyId;

      // Nouvelle famille : on garde les valeurs qui y ont encore un sens.
      const kept = (level: 'PRODUCT' | 'VARIANT', stored: unknown) =>
        validateAttributeValues(definitions, level, stored as Values, {
          complete: false,
        }).values;
      const attributes =
        dto.attributes !== undefined
          ? checkValues(definitions, 'PRODUCT', dto.attributes, 'attributes.')
          : moved
            ? kept('PRODUCT', before.product.attributes)
            : undefined;

      if (moved) {
        const variants = before.variants.map((variant) => ({
          id: variant.id,
          attributes: kept('VARIANT', variant.attributes),
        }));
        checkDistinct(variants);
        for (const variant of variants) {
          await tx.productVariant.update({
            where: { id: variant.id },
            data: {
              attributes: json(variant.attributes),
              label: variantLabel(definitions, variant.attributes),
            },
          });
        }
      }

      const name = dto.name ?? before.product.name;
      if (dto.categoryIds !== undefined) {
        await tx.productCategory.deleteMany({ where: { productId: id } });
        await tx.productCategory.createMany({
          data: categoryIds.map((categoryId) => ({
            productId: id,
            categoryId,
          })),
        });
      }
      const product = await tx.product.update({
        where: { id },
        data: {
          name: dto.name,
          // Renommer ne change pas l'adresse.
          slug:
            dto.slug === undefined || dto.slug === before.product.slug
              ? undefined
              : await this.resolveSlug(tx, name, dto.slug),
          shortDescription: dto.shortDescription,
          description: dto.description,
          brandId: dto.brandId,
          attributes: attributes && json(attributes),
          searchText: searchText(name, before.variants),
        },
      });
      const change = changes(
        productSnapshot(before.product, before.categoryIds),
        productSnapshot(product, categoryIds),
      );
      if (Object.keys(change.after).length) {
        await this.audit(tx, actor, 'PRODUCT_UPDATED', id, change);
      }
      if (dto.defaultVariant) {
        const [current] = await tx.productVariant.findMany({
          where: { productId: id },
        });
        await this.applyVariant(
          tx,
          id,
          [current],
          current,
          dto.defaultVariant,
          definitions,
          actor,
          'defaultVariant.',
        );
      }
    });
  }

  /** Ce qu'un changement de famille effacerait, avant de le confirmer. */
  async familyPreview(id: string, dto: FamilyPreviewDto) {
    const before = await this.load(this.prisma, id);
    const family = await this.prisma.category.findUnique({
      where: { id: dto.familyId },
      select: { type: true },
    });
    if (family?.type !== 'FAMILY') {
      throw new BadRequestException(
        fieldError('familyId', 'Choisissez une famille.'),
      );
    }
    const previous = await familyDefinitions(this.prisma, before.familyId);
    const next = await familyDefinitions(this.prisma, dto.familyId);

    const lost: string[] = [];
    const kept = (
      level: 'PRODUCT' | 'VARIANT',
      stored: unknown,
      prefix: string,
    ) => {
      const input = stored as Values;
      const { values } = validateAttributeValues(next, level, input, {
        complete: false,
      });
      for (const definition of previous) {
        const value = input[definition.key];
        const filled =
          value !== undefined &&
          value !== null &&
          value !== '' &&
          !(Array.isArray(value) && !value.length);
        if (
          definition.level === level &&
          filled &&
          !Object.hasOwn(values, definition.key)
        ) {
          const checked = validateAttributeValues(
            previous,
            level,
            { [definition.key]: value },
            { complete: false },
          ).values[definition.key];
          const text =
            checked === undefined
              ? JSON.stringify(value)
              : display(checked, definition);
          lost.push(`${prefix}${definition.label} : ${text}`);
        }
      }
      return values;
    };
    kept('PRODUCT', before.product.attributes, '');
    const variants = before.variants.map((variant) => ({
      attributes: kept(
        'VARIANT',
        variant.attributes,
        before.variants.length > 1 ? `${variant.sku} — ` : '',
      ),
    }));
    const signatures = variants.map((v) => variantSignature(v.attributes));
    return {
      lost,
      blocked:
        new Set(signatures).size === signatures.length
          ? null
          : 'Les variantes deviendraient identiques. Supprimez-en avant de changer de famille.',
    };
  }

  addVariant(id: string, dto: AddVariantDto, { actor, role }: Author) {
    checkCost(role, [dto]);
    return this.write(id, dto.updatedAt, async (tx, before) => {
      const definitions = await familyDefinitions(tx, before.familyId);
      const [data] = await this.newVariants(
        tx,
        skuBase(
          await this.familyName(tx, before.familyId),
          before.product.number,
        ),
        definitions,
        [dto],
        actor,
        '',
      );
      checkDistinct([...before.variants, data]);
      const last = before.variants.at(-1);
      const { initialStock, ...values } = data;
      const variant = await tx.productVariant.create({
        data: {
          ...values,
          productId: id,
          position: (last?.position ?? -1) + 1,
        },
      });
      await this.initialStock(tx, variant.id, initialStock, actor);
      await this.refreshSearch(tx, id);
      await this.audit(tx, actor, 'VARIANT_CREATED', id, {
        after: variantSnapshot(variant),
      });
    });
  }

  updateVariant(
    id: string,
    variantId: string,
    dto: UpdateVariantDto,
    { actor, role }: Author,
  ) {
    checkCost(role, [dto]);
    return this.write(id, dto.updatedAt, async (tx, before) => {
      await this.applyVariant(
        tx,
        id,
        before.variants,
        this.own(before.variants, variantId),
        dto,
        await familyDefinitions(tx, before.familyId),
        actor,
        '',
      );
    });
  }

  private async applyVariant(
    tx: Tx,
    productId: string,
    variants: ProductVariant[],
    current: ProductVariant,
    dto: DefaultVariantDto,
    definitions: Definition[],
    actor: Actor,
    /** Préfixe des erreurs de champ. */
    prefix: string,
  ) {
    const attributes =
      dto.attributes === undefined
        ? undefined
        : checkValues(
            definitions,
            'VARIANT',
            dto.attributes,
            `${prefix}attributes.`,
          );
    if (attributes) {
      checkDistinct(
        variants.map((variant) =>
          variant.id === current.id ? { attributes } : variant,
        ),
      );
    }
    checkPrices(
      dto.price === undefined ? current.price : dto.price,
      dto.compareAtPrice === undefined
        ? current.compareAtPrice
        : dto.compareAtPrice,
      prefix,
    );
    if (dto.sku !== undefined && dto.sku !== current.sku) {
      await this.checkTaken(tx, 'sku', dto.sku, `${prefix}sku`);
    }
    if (dto.ean && dto.ean !== current.ean) {
      await this.checkTaken(tx, 'ean', dto.ean, `${prefix}ean`);
    }
    const stocked =
      dto.lowStockThreshold === undefined ||
      dto.lowStockThreshold === current.lowStockThreshold
        ? null
        : await lockVariant(tx, current.id);
    const variant = await tx.productVariant.update({
      where: { id: current.id },
      data: {
        sku: dto.sku,
        ean: dto.ean,
        price: dto.price,
        compareAtPrice: dto.compareAtPrice,
        costPrice: dto.costPrice,
        lowStockThreshold: dto.lowStockThreshold,
        availability: dto.availability,
        isActive: dto.isActive,
        attributes: attributes && json(attributes),
        label: attributes && variantLabel(definitions, attributes),
      },
    });
    if (stocked) {
      await StockService.thresholdChanged(tx, current.id, stocked);
    }
    if (dto.isActive === true && !current.isActive) {
      await StockService.becameEligible(tx, [current.id]);
    }
    await this.refreshSearch(tx, productId);
    const change = changes(variantSnapshot(current), variantSnapshot(variant), [
      'variantId',
      'sku',
    ]);
    if (Object.keys(change.after).length > 2) {
      await this.audit(tx, actor, 'VARIANT_UPDATED', productId, change);
    }
  }

  removeVariant(
    id: string,
    variantId: string,
    updatedAt: string,
    { actor }: Author,
  ) {
    return this.write(id, updatedAt, async (tx, before) => {
      const variant = this.own(before.variants, variantId);
      // Verrou : aucune réception ne peut s'intercaler.
      const { stock } = await lockVariant(tx, variantId);
      if (before.variants.length === 1) {
        throw new ConflictException(
          'Un produit garde au moins une variante : celle-ci est la dernière.',
        );
      }
      if (stock > 0) {
        throw new ConflictException(
          `Impossible de supprimer la variante ${variant.sku} : elle a ${stock} en stock.`,
        );
      }
      await this.forgetInitialStock(
        tx,
        [variantId],
        `Impossible de supprimer la variante ${variant.sku} : elle a un historique de stock. Désactivez-la.`,
      );
      await tx.productVariant.delete({ where: { id: variantId } });
      await this.refreshSearch(tx, id);
      await this.audit(tx, actor, 'VARIANT_DELETED', id, {
        before: variantSnapshot(variant),
      });
    });
  }

  reorderVariants(
    id: string,
    ids: string[],
    updatedAt: string,
    { actor }: Author,
  ) {
    return this.write(id, updatedAt, async (tx, before) => {
      const current = before.variants.map((variant) => variant.id);
      if (
        current.length !== ids.length ||
        !current.every((entry) => ids.includes(entry))
      ) {
        throw new BadRequestException(
          'La liste doit contenir exactement les variantes du produit. Rechargez la page.',
        );
      }
      for (const [position, variantId] of ids.entries()) {
        await tx.productVariant.update({
          where: { id: variantId },
          data: { position },
        });
      }
      await this.audit(tx, actor, 'VARIANTS_REORDERED', id, {
        before: { ids: current },
        after: { ids },
      });
    });
  }

  setStatus(
    id: string,
    status: ProductStatus,
    updatedAt: string,
    { actor }: Author,
  ) {
    return this.write(
      id,
      updatedAt,
      async (tx, before) => {
        const from = before.product.status;
        if (!TRANSITIONS[from].includes(status)) {
          throw new ConflictException(
            'Changement de statut impossible : un brouillon se publie, un produit publié s’archive, un produit archivé redevient brouillon.',
          );
        }
        if (status === 'ACTIVE') {
          const missing = await missingOf(tx, id);
          if (missing.length) {
            refusePublication(missing, 'Ce produit ne peut pas être publié.');
          }
        }
        await tx.product.update({ where: { id }, data: { status } });
        if (status === 'ACTIVE') {
          // Le stock peut déjà être bas au moment de la mise en vente.
          await StockService.becameEligible(
            tx,
            before.variants.map((variant) => variant.id),
          );
        }
        await this.audit(tx, actor, 'PRODUCT_STATUS_CHANGED', id, {
          before: { status: from },
          after: { status },
        });
      },
      // La publication contrôle déjà tout elle-même.
      { checkPublished: false },
    );
  }

  /** Suppression définitive : un brouillon seulement, fichiers compris. */
  async remove(id: string, updatedAt: string, { actor }: Author) {
    const keys = await this.locked(async (tx) => {
      await lockImages(tx, id);
      await tx.$executeRaw`SELECT id FROM "ProductVariant"
        WHERE "productId" = ${id} FOR UPDATE`;
      const before = await this.load(tx, id, updatedAt);
      if (before.product.status !== 'DRAFT') {
        throw new ConflictException(
          'Seul un brouillon se supprime. Un produit publié s’archive.',
        );
      }
      await this.forgetInitialStock(
        tx,
        before.variants.map((variant) => variant.id),
        'Impossible de supprimer ce produit : il a un historique de stock. Laissez-le archivé.',
      );
      const images = await tx.productImage.findMany({
        where: { productId: id },
        select: { storageKey: true },
      });
      await tx.product.delete({ where: { id } });
      await this.audit(tx, actor, 'PRODUCT_DELETED', id, {
        before: {
          ...productSnapshot(before.product, before.categoryIds),
          variants: before.variants.map(variantSnapshot),
        },
      });
      return images.map((image) => image.storageKey);
    });
    await this.images.discard(keys);
  }

  /** Copie en brouillon : nouveaux SKU et fichiers, ni stock ni code-barres. */
  async duplicate(id: string, { actor }: Author) {
    const images = await this.prisma.productImage.findMany({
      where: { productId: id },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    });
    // Les fichiers d'abord, hors transaction ; effacés si la suite échoue.
    const copies: string[] = [];
    try {
      for (const image of images) {
        copies.push(await this.images.copy('products', image.storageKey));
      }
      return await this.locked(async (tx) => {
        const { product, categoryIds, variants } = await this.load(tx, id);
        const name = `${product.name.slice(0, 120 - COPY.length).trim()}${COPY}`;
        const number = await this.nextNumber(tx);
        const familyId = (await this.load(tx, id)).familyId;
        const base = skuBase(await this.familyName(tx, familyId), number);
        const taken = await this.takenSkus(tx, base);
        const copied = variants.map((variant) => ({
          sku: nextSku(base, taken),
          label: variant.label,
          attributes: json(variant.attributes),
          price: variant.price,
          compareAtPrice: variant.compareAtPrice,
          costPrice: variant.costPrice,
          lowStockThreshold: variant.lowStockThreshold,
          availability: variant.availability,
          position: variant.position,
          isActive: variant.isActive,
        }));
        const created = await tx.product.create({
          data: {
            number,
            name,
            slug: await this.resolveSlug(tx, name),
            shortDescription: product.shortDescription,
            description: product.description,
            brandId: product.brandId,
            attributes: json(product.attributes),
            searchText: searchText(name, copied),
            categories: {
              create: categoryIds.map((categoryId) => ({ categoryId })),
            },
            variants: { create: copied },
            images: {
              create: images.map((image, position) => ({
                storageKey: copies[position],
                alt: image.alt,
                position,
                width: image.width,
                height: image.height,
              })),
            },
          },
        });
        await this.audit(tx, actor, 'PRODUCT_DUPLICATED', created.id, {
          after: { from: id, name, slug: created.slug },
        });
        return created.id;
      });
    } catch (error) {
      await this.images.discard(copies);
      throw error;
    }
  }

  private locked<T>(work: (tx: Tx) => Promise<T>) {
    return locked(this.prisma, 'categories', work);
  }

  /**
   * Écriture sur un produit existant : date vérifiée, date avancée, et un
   * produit publié ne peut pas devenir incomplet.
   */
  private async write(
    id: string,
    updatedAt: string,
    work: (tx: Tx, before: Loaded) => Promise<void>,
    { checkPublished = true } = {},
  ): Promise<string> {
    await this.locked(async (tx) => {
      await lockImages(tx, id);
      const before = await this.load(tx, id, updatedAt);
      const published = checkPublished && before.product.status === 'ACTIVE';
      const known = new Set(
        published ? (await missingOf(tx, id)).map((entry) => entry.code) : [],
      );

      await work(tx, before);

      if (published) {
        // Ce qui manquait déjà (règle ajoutée depuis) ne bloque pas.
        const added = (await missingOf(tx, id)).filter(
          (entry) => !known.has(entry.code),
        );
        if (added.length) {
          refusePublication(
            added,
            'Ce produit est publié : cette modification le rendrait incomplet.',
          );
        }
      }
      // Toujours strictement croissante, même dans la même milliseconde.
      await tx.product.update({
        where: { id },
        data: {
          updatedAt: new Date(
            Math.max(Date.now(), before.product.updatedAt.getTime() + 1),
          ),
        },
      });
    });
    return id;
  }

  private async load(tx: Tx, id: string, updatedAt?: string) {
    const row = await tx.product.findUnique({
      where: { id },
      include: {
        categories: { include: { category: { select: { type: true } } } },
        variants: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
      },
    });
    if (!row) {
      throw new NotFoundException('Produit introuvable.');
    }
    if (
      updatedAt !== undefined &&
      new Date(updatedAt).getTime() !== row.updatedAt.getTime()
    ) {
      throw new ConflictException({
        statusCode: 409,
        message: STALE,
        code: 'STALE',
      });
    }
    const { categories, variants, ...product } = row;
    return {
      product,
      variants,
      categoryIds: categories.map((link) => link.categoryId),
      familyId:
        categories.find((link) => link.category.type === 'FAMILY')
          ?.categoryId ?? '',
    };
  }

  private own(variants: ProductVariant[], variantId: string) {
    // Une variante ne se modifie que par son propre produit.
    const variant = variants.find((entry) => entry.id === variantId);
    if (!variant) {
      throw new NotFoundException('Variante introuvable.');
    }
    return variant;
  }

  /** Exactement une famille, le reste en techniques. */
  private async family(tx: Tx, categoryIds: string[]): Promise<string> {
    const categories = await tx.category.findMany({
      where: { id: { in: categoryIds } },
      select: { id: true, type: true },
    });
    const refuse = (message: string) => {
      throw new BadRequestException(fieldError('categoryIds', message));
    };
    if (categories.length !== categoryIds.length) {
      refuse('Catégorie introuvable. Rechargez la page.');
    }
    const families = categories.filter((entry) => entry.type === 'FAMILY');
    if (families.length !== 1) {
      refuse(
        families.length
          ? 'Un produit n’a qu’une seule famille.'
          : 'Choisissez une famille.',
      );
    }
    return families[0].id;
  }

  private async checkBrand(tx: Tx, brandId: string | null | undefined) {
    if (brandId && !(await tx.brand.count({ where: { id: brandId } }))) {
      throw new BadRequestException(
        fieldError('brandId', 'Marque introuvable.'),
      );
    }
  }

  private async nextNumber(tx: Tx): Promise<number> {
    const [{ number }] = await tx.$queryRaw<{ number: number }[]>`
      SELECT nextval('"Product_number_seq"')::int AS number`;
    return number;
  }

  /** Nom de la famille de premier niveau, pour le préfixe des SKU. */
  private async familyName(tx: Tx, familyId: string): Promise<string> {
    const family = await tx.category.findUnique({
      where: { id: familyId },
      select: { name: true, parent: { select: { name: true } } },
    });
    return family?.parent?.name ?? family?.name ?? '';
  }

  private async newVariants(
    tx: Tx,
    /** « CAN-0042 » : la variante ajoute son numéro. */
    base: string,
    definitions: Definition[],
    inputs: NewVariantDto[],
    actor: Actor,
    /** Préfixe des erreurs ; par défaut « variants.<n>. ». */
    path?: string,
  ) {
    const taken = await this.takenSkus(tx, base);
    const skus = new Set<string>();
    const eans = new Set<string>();
    // Les SKU saisis d'abord : la proposition ne doit pas les reprendre.
    for (const input of inputs) {
      if (input.sku) {
        taken.add(input.sku);
      }
    }

    const result = [];
    for (const [index, input] of inputs.entries()) {
      const prefix = path ?? `variants.${index}.`;
      checkPrices(input.price, input.compareAtPrice, prefix);
      if (input.sku) {
        await this.checkTaken(tx, 'sku', input.sku, `${prefix}sku`, skus);
      }
      if (input.ean) {
        await this.checkTaken(tx, 'ean', input.ean, `${prefix}ean`, eans);
      }
      const attributes = checkValues(
        definitions,
        'VARIANT',
        input.attributes ?? {},
        `${prefix}attributes.`,
      );
      result.push({
        initialStock: input.initialStock ?? 0,
        sku: input.sku ?? nextSku(base, taken),
        ean: input.ean ?? null,
        label: variantLabel(definitions, attributes),
        attributes: json(attributes),
        price: input.price ?? null,
        compareAtPrice: input.compareAtPrice ?? null,
        costPrice: input.costPrice ?? null,
        lowStockThreshold: input.lowStockThreshold,
        availability: input.availability,
        isActive: input.isActive,
      });
    }
    return result;
  }

  private async takenSkus(tx: Tx, base: string) {
    const rows = await tx.productVariant.findMany({
      where: { sku: { startsWith: `${base}-` } },
      select: { sku: true },
    });
    return new Set(rows.map((row) => row.sku));
  }

  private async checkTaken(
    tx: Tx,
    column: 'sku' | 'ean',
    value: string,
    field: string,
    /** Valeurs déjà vues dans la même requête. */
    seen = new Set<string>(),
  ) {
    const used = await tx.productVariant.count({
      where: column === 'sku' ? { sku: value } : { ean: value },
    });
    if (used || seen.has(value)) {
      throw new ConflictException(
        fieldError(
          field,
          column === 'sku'
            ? 'Ce SKU est déjà utilisé.'
            : 'Ce code-barres est déjà utilisé.',
        ),
      );
    }
    seen.add(value);
  }

  private async resolveSlug(tx: Tx, name: string, requested?: string) {
    const taken = async (slug: string) =>
      (await tx.product.count({ where: { slug } })) > 0;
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

  private async refreshSearch(tx: Tx, id: string) {
    const product = await tx.product.findUniqueOrThrow({
      where: { id },
      select: { name: true, variants: { select: { sku: true, ean: true } } },
    });
    await tx.product.update({
      where: { id },
      data: { searchText: searchText(product.name, product.variants) },
    });
  }

  private async initialStock(
    tx: Tx,
    variantId: string,
    quantity: number,
    actor: Actor,
  ) {
    await StockService.apply(
      tx,
      variantId,
      { delta: quantity },
      {
        reason: 'ADJUSTMENT',
        motif: 'INITIAL',
        note: 'Stock initial',
        actorId: actor.actorId,
      },
    );
  }

  /**
   * Le stock saisi à la création s'efface avec la variante. Tout autre
   * mouvement (vente, réassort…) est un historique qu'on ne détruit pas.
   */
  private async forgetInitialStock(
    tx: Tx,
    variantIds: string[],
    refusal: string,
  ) {
    const history = await tx.stockMovement.count({
      where: {
        variantId: { in: variantIds },
        OR: [{ motif: null }, { motif: { not: 'INITIAL' } }],
      },
    });
    if (history) {
      throw new ConflictException(refusal);
    }
    await StockService.forget(tx, variantIds);
  }

  private audit(
    tx: Tx,
    actor: Actor,
    action: string,
    productId: string,
    change: { before?: object; after?: object },
  ) {
    return writeAudit(tx, actor, action, 'Product', productId, change);
  }
}

type Loaded = {
  product: Product;
  variants: ProductVariant[];
  categoryIds: string[];
  familyId: string;
};
