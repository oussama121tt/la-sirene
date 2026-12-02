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
import {
  AttributeDefinition,
  AttributeLevel,
  AttributeType,
  Category,
  Prisma,
} from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AttributeOption, toKey, uniqueKey } from './attribute-types.js';
import { toDefinition } from './definitions.js';
import type {
  CreateAttributeDto,
  OptionDto,
  UpdateAttributeDto,
} from './attributes.dto.js';

type Tx = Prisma.TransactionClient;
type Parent = { id: string; name: string } | null;

function fieldError(field: string, message: string) {
  return { message, errors: { [field]: message } };
}

const same = (a: string, b: string) =>
  (slugify(a) || a.toLowerCase()) === (slugify(b) || b.toLowerCase());

function view(row: AttributeDefinition, inheritedFrom: string | null) {
  return {
    id: row.id,
    ...toDefinition(row),
    filterable: row.filterable,
    position: row.position,
    inherited: inheritedFrom !== null,
    inheritedFrom,
  };
}

export type AttributeView = ReturnType<typeof view>;

/**
 * La nouvelle borne si elle est plus stricte, sinon null.
 * « direction » : 1 pour un minimum, -1 pour un maximum.
 */
function tightened(
  before: number | null,
  after: number | null,
  direction: 1 | -1,
) {
  if (after === null) {
    return null;
  }
  return before === null || (after - before) * direction > 0 ? after : null;
}

/** Réglages propres au type : le reste est effacé. */
function shape(
  type: AttributeType,
  input: {
    unit: string | null;
    min: number | null;
    max: number | null;
    decimals: number;
    options: AttributeOption[];
  },
) {
  const number = type === 'NUMBER';
  const choices = type === 'SELECT' || type === 'MULTISELECT';
  if (number && input.min !== null && input.max !== null) {
    if (input.min > input.max) {
      throw new BadRequestException(
        fieldError('max', 'Le maximum doit dépasser le minimum.'),
      );
    }
  }
  if (choices && input.options.length === 0) {
    throw new BadRequestException(
      fieldError('options', 'Ajoutez au moins une option.'),
    );
  }
  return {
    unit: number ? input.unit : null,
    min: number ? input.min : null,
    max: number ? input.max : null,
    decimals: number ? input.decimals : 0,
    options: choices
      ? (input.options as unknown as Prisma.InputJsonValue)
      : Prisma.DbNull,
  };
}

/** Les options existantes gardent leur id ; les nouvelles en reçoivent un. */
function buildOptions(
  incoming: OptionDto[],
  existing: AttributeOption[],
): AttributeOption[] {
  const taken = new Set(existing.map((option) => option.id));
  const result: AttributeOption[] = [];
  for (const { id, label } of incoming) {
    if (result.some((option) => same(option.label, label))) {
      throw new BadRequestException(
        fieldError('options', `L’option « ${label} » est en double.`),
      );
    }
    if (id !== undefined) {
      if (
        !existing.some((option) => option.id === id) ||
        result.some((option) => option.id === id)
      ) {
        throw new BadRequestException(
          fieldError('options', 'Option inconnue. Rechargez la page.'),
        );
      }
      result.push({ id, label });
    } else {
      if (!toKey(label)) {
        throw new BadRequestException(
          fieldError('options', `L’option « ${label} » n’est pas utilisable.`),
        );
      }
      const created = uniqueKey(label, taken);
      taken.add(created);
      result.push({ id: created, label });
    }
  }
  return result;
}

@Injectable()
export class AttributesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Héritées d'abord, puis les caractéristiques propres. */
  async list(categoryId: string) {
    const { category, parent } = await this.family(this.prisma, categoryId);
    const rows = await this.prisma.attributeDefinition.findMany({
      where: {
        categoryId: { in: [category.id, ...(parent ? [parent.id] : [])] },
      },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    });
    const inherited = rows.filter((row) => row.categoryId === parent?.id);
    const own = rows.filter((row) => row.categoryId === category.id);
    return {
      category: { id: category.id, name: category.name, parent },
      attributes: [
        ...inherited.map((row) => view(row, parent!.name)),
        ...own.map((row) => view(row, null)),
      ],
    };
  }

  create(categoryId: string, dto: CreateAttributeDto, actor: Actor) {
    return this.locked((tx) => this.createIn(tx, categoryId, dto, actor));
  }

  /**
   * Dans la transaction de l'appelant, qui tient le verrou « categories » :
   * la création d'une famille ajoute ainsi ses caractéristiques d'un coup.
   */
  async createIn(
    tx: Tx,
    categoryId: string,
    dto: CreateAttributeDto,
    actor: Actor,
  ) {
    {
      const { category, parent } = await this.family(tx, categoryId);
      await this.checkLabel(tx, category.id, parent, dto.label);
      if (!toKey(dto.label)) {
        throw new BadRequestException(
          fieldError('label', 'Ce libellé ne donne aucune clé technique.'),
        );
      }
      // La clé est unique dans toute la famille : parent et sous-catégories.
      const tree = await this.tree(tx, parent?.id ?? category.id);
      const keys = await tx.attributeDefinition.findMany({
        where: { categoryId: { in: tree } },
        select: { key: true },
      });
      const { _max } = await tx.attributeDefinition.aggregate({
        where: { categoryId },
        _max: { position: true },
      });
      const row = await tx.attributeDefinition.create({
        data: {
          categoryId,
          key: uniqueKey(dto.label, new Set(keys.map((entry) => entry.key))),
          label: dto.label,
          type: dto.type,
          level: dto.level,
          filterable: dto.filterable ?? false,
          required: dto.required ?? false,
          position: (_max.position ?? -1) + 1,
          ...shape(dto.type, {
            unit: dto.unit || null,
            min: dto.min ?? null,
            max: dto.max ?? null,
            decimals: dto.decimals ?? 0,
            options: buildOptions(dto.options ?? [], []),
          }),
        },
      });
      await this.audit(tx, actor, 'ATTRIBUTE_CREATED', row.id, {
        after: view(row, null),
      });
      return view(row, null);
    }
  }

  update(
    categoryId: string,
    attributeId: string,
    dto: UpdateAttributeDto,
    actor: Actor,
  ) {
    return this.locked(async (tx) => {
      const { category, parent } = await this.family(tx, categoryId);
      const before = await this.own(tx, categoryId, attributeId);
      const type = dto.type ?? before.type;
      const level: AttributeLevel = dto.level ?? before.level;
      if (dto.label !== undefined && dto.label !== before.label) {
        await this.checkLabel(tx, category.id, parent, dto.label, attributeId);
      }

      const tree = await this.tree(tx, categoryId);
      if (type !== before.type || level !== before.level) {
        const used = await this.usage(tx, tree, before.key);
        if (used) {
          const what = type !== before.type ? 'le type' : 'le niveau';
          throw new ConflictException(
            `Impossible de changer ${what} de « ${before.label} » : ${plural(used, 'produit')} l’utilise${used > 1 ? 'nt' : ''}.`,
          );
        }
      }

      const previous = toDefinition(before);
      const options =
        dto.options === undefined
          ? previous.options
          : buildOptions(dto.options, previous.options);
      // Une option retirée ne doit être utilisée par aucun produit.
      if (type === before.type) {
        for (const option of previous.options) {
          if (options.some((entry) => entry.id === option.id)) {
            continue;
          }
          const used = await this.usage(tx, tree, before.key, option.id);
          if (used) {
            throw new ConflictException(
              `Impossible de retirer l’option « ${option.label} » : ${plural(used, 'produit')} l’utilise${used > 1 ? 'nt' : ''}.`,
            );
          }
        }
      }

      const settings = {
        unit: dto.unit === undefined ? before.unit : dto.unit || null,
        min: dto.min === undefined ? previous.min : dto.min,
        max: dto.max === undefined ? previous.max : dto.max,
        decimals: dto.decimals ?? before.decimals,
        options,
      };
      const data = shape(type, settings);
      if (type === 'NUMBER' && before.type === 'NUMBER') {
        const broken = await this.outOfBounds(tx, tree, before.key, {
          min: tightened(previous.min, settings.min, 1),
          max: tightened(previous.max, settings.max, -1),
          decimals:
            settings.decimals < previous.decimals ? settings.decimals : null,
        });
        if (broken) {
          throw new ConflictException(
            `Impossible de modifier « ${before.label} » : ${plural(broken, 'produit')} ${broken > 1 ? 'ont' : 'a'} une valeur hors des nouvelles limites.`,
          );
        }
      }

      const row = await tx.attributeDefinition.update({
        where: { id: attributeId },
        data: {
          label: dto.label,
          type,
          level,
          filterable: dto.filterable,
          required: dto.required,
          ...data,
        },
      });
      await this.audit(tx, actor, 'ATTRIBUTE_UPDATED', attributeId, {
        before: view(before, null),
        after: view(row, null),
      });
      return view(row, null);
    });
  }

  remove(categoryId: string, attributeId: string, actor: Actor) {
    return this.locked(async (tx) => {
      await this.family(tx, categoryId);
      const row = await this.own(tx, categoryId, attributeId);
      const used = await this.usage(
        tx,
        await this.tree(tx, categoryId),
        row.key,
      );
      if (used) {
        throw new ConflictException(
          `Impossible de supprimer « ${row.label} » : ${plural(used, 'produit')} l’utilise${used > 1 ? 'nt' : ''}.`,
        );
      }
      await tx.attributeDefinition.delete({ where: { id: attributeId } });
      await this.audit(tx, actor, 'ATTRIBUTE_DELETED', attributeId, {
        before: view(row, null),
      });
    });
  }

  reorder(categoryId: string, ids: string[], actor: Actor) {
    return this.locked(async (tx) => {
      await this.family(tx, categoryId);
      const rows = await tx.attributeDefinition.findMany({
        where: { categoryId },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
        select: { id: true },
      });
      const current = rows.map((row) => row.id);
      if (
        current.length !== ids.length ||
        !current.every((id) => ids.includes(id))
      ) {
        throw new BadRequestException(
          'La liste doit contenir exactement les caractéristiques de la catégorie. Rechargez la page.',
        );
      }
      for (const [position, id] of ids.entries()) {
        await tx.attributeDefinition.update({
          where: { id },
          data: { position },
        });
      }
      await writeAudit(
        tx,
        actor,
        'ATTRIBUTES_REORDERED',
        'Category',
        categoryId,
        { before: { ids: current }, after: { ids } },
      );
    });
  }

  // Même verrou que les catégories : l'héritage ne change pas en cours de route.
  private locked<T>(work: (tx: Tx) => Promise<T>) {
    return locked(this.prisma, 'categories', work);
  }

  private async family(
    tx: Tx,
    id: string,
  ): Promise<{ category: Category; parent: Parent }> {
    const category = await tx.category.findUnique({
      where: { id },
      include: { parent: { select: { id: true, name: true } } },
    });
    if (!category) {
      throw new NotFoundException('Catégorie introuvable.');
    }
    if (category.type !== 'FAMILY') {
      throw new BadRequestException(
        'Les caractéristiques se définissent sur les familles uniquement.',
      );
    }
    return { category, parent: category.parent };
  }

  /** La catégorie et ses sous-catégories. */
  private async tree(tx: Tx, id: string): Promise<string[]> {
    const children = await tx.category.findMany({
      where: { parentId: id },
      select: { id: true },
    });
    return [id, ...children.map((child) => child.id)];
  }

  private async own(tx: Tx, categoryId: string, id: string) {
    const row = await tx.attributeDefinition.findFirst({
      where: { id, categoryId },
    });
    if (!row) {
      throw new NotFoundException('Caractéristique introuvable.');
    }
    return row;
  }

  private async checkLabel(
    tx: Tx,
    categoryId: string,
    parent: Parent,
    label: string,
    ignoreId?: string,
  ) {
    // Visibles ensemble : celles du parent, les siennes et celles des enfants.
    const ids = [
      ...(parent ? [parent.id] : []),
      ...(await this.tree(tx, categoryId)),
    ];
    const others = await tx.attributeDefinition.findMany({
      where: {
        categoryId: { in: ids },
        id: ignoreId ? { not: ignoreId } : undefined,
      },
      select: { label: true },
    });
    if (others.some((other) => same(other.label, label))) {
      throw new ConflictException(
        fieldError('label', 'Ce libellé existe déjà dans cette famille.'),
      );
    }
  }

  /** Nombre de produits (ou de leurs variantes) qui ont une valeur. */
  private async usage(
    tx: Tx,
    categoryIds: string[],
    key: string,
    option?: string,
  ): Promise<number> {
    // jsonb « @> » couvre un choix simple comme une liste de choix.
    const matches = (column: Prisma.Sql) =>
      option === undefined
        ? Prisma.sql`jsonb_exists(${column}, ${key})`
        : Prisma.sql`(${column} -> ${key}) @> to_jsonb(${option}::text)`;
    const [{ count }] = await tx.$queryRaw<{ count: number }[]>`
      SELECT count(DISTINCT p.id)::int AS count
      FROM "Product" p
      JOIN "ProductCategory" pc ON pc."productId" = p.id
      LEFT JOIN "ProductVariant" v ON v."productId" = p.id
      WHERE pc."categoryId" IN (${Prisma.join(categoryIds)})
        AND (${matches(Prisma.sql`p.attributes`)}
          OR ${matches(Prisma.sql`v.attributes`)})`;
    return count;
  }

  /** Nombre de produits dont une valeur ne respecterait plus les limites. */
  private async outOfBounds(
    tx: Tx,
    categoryIds: string[],
    key: string,
    limits: {
      min: number | null;
      max: number | null;
      decimals: number | null;
    },
  ): Promise<number> {
    const { min, max, decimals } = limits;
    if (min === null && max === null && decimals === null) {
      return 0;
    }
    const matches = (column: Prisma.Sql) => {
      // Le CASE évite de convertir ce qui n'est pas un nombre.
      const value = Prisma.sql`(CASE WHEN jsonb_typeof(${column} -> ${key}) = 'number'
        THEN (${column} ->> ${key})::numeric END)`;
      const tests: Prisma.Sql[] = [];
      if (min !== null) {
        tests.push(Prisma.sql`${value} < ${min}::numeric`);
      }
      if (max !== null) {
        tests.push(Prisma.sql`${value} > ${max}::numeric`);
      }
      if (decimals !== null) {
        tests.push(Prisma.sql`${value} <> round(${value}, ${decimals}::int)`);
      }
      return Prisma.join(tests, ' OR ');
    };
    const [{ count }] = await tx.$queryRaw<{ count: number }[]>`
      SELECT count(DISTINCT p.id)::int AS count
      FROM "Product" p
      JOIN "ProductCategory" pc ON pc."productId" = p.id
      LEFT JOIN "ProductVariant" v ON v."productId" = p.id
      WHERE pc."categoryId" IN (${Prisma.join(categoryIds)})
        AND (${matches(Prisma.sql`p.attributes`)}
          OR ${matches(Prisma.sql`v.attributes`)})`;
    return count;
  }

  private audit(
    tx: Tx,
    actor: Actor,
    action: string,
    id: string,
    change: { before?: object; after?: object },
  ) {
    return writeAudit(tx, actor, action, 'AttributeDefinition', id, change);
  }
}
