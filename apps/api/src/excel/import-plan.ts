// Ce qu'un fichier changerait, et ses erreurs. Rien n'est écrit ici : la même
// fonction sert à l'aperçu et, sous verrou, à l'import.
//
// Les règles sont celles de l'API produit : mêmes DTO, mêmes fonctions.
import { HttpException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync, type ValidationError } from 'class-validator';
import type {
  AttributeValue,
  Definition,
} from '../attributes/attribute-types.js';
import { validateAttributeValues } from '../attributes/validate-values.js';
import { slugify } from '../categories/slugify.js';
import { Prisma } from '../generated/prisma/client.js';
import type {
  AdminRole,
  Availability,
  ProductStatus,
} from '../generated/prisma/client.js';
import {
  CreateProductDto,
  NewVariantDto,
  UpdateProductDto,
  UpdateVariantDto,
} from '../products/products.dto.js';
import {
  checkPrices,
  checkValues,
  TRANSITIONS,
} from '../products/products.service.js';
import {
  missingForActive,
  skuBase,
  variantSignature,
  type Missing,
} from '../products/rules.js';
import {
  attributeHeader,
  AVAILABILITY_LABELS,
  FIELDS,
  headerKey,
  SEPARATOR,
  STATUS_LABELS,
  type FieldKey,
} from './catalog-columns.js';
import { loadCatalog, type CatalogContext } from './catalog-context.js';
import type { ParsedRow, ParsedSheet } from './parse.js';

type Tx = Prisma.TransactionClient;
type Values = Record<string, AttributeValue>;

export const MAX_ERRORS = 1000;

export interface ImportError {
  sheet: string;
  line: number;
  /** Titre de la colonne, ou vide pour toute la ligne. */
  column: string;
  message: string;
}

export interface VariantData {
  sku?: string;
  ean?: string | null;
  price?: string | null;
  compareAtPrice?: string | null;
  costPrice?: string | null;
  lowStockThreshold?: number;
  availability?: Availability;
  attributes?: Values;
}

export interface NewVariant extends VariantData {
  attributes: Values;
  stock: number;
}

export interface VariantUpdate {
  id: string;
  data: VariantData;
}

export interface StockChange {
  variantId: string;
  counted: number;
  from: number;
}

export interface ProductData {
  name?: string;
  shortDescription?: string | null;
  description?: string | null;
  brandId?: string;
  attributes?: Values;
  status?: ProductStatus;
}

export interface ProductCreate {
  rootId: string;
  familyId: string;
  techniqueIds: string[];
  data: ProductData & { name: string };
  slug: string;
  variants: NewVariant[];
}

export interface ProductUpdate {
  id: string;
  rootId: string;
  familyId: string;
  /** Null : catégories inchangées. */
  categoryIds: string[] | null;
  data: ProductData;
  changedVariants: VariantUpdate[];
  newVariants: NewVariant[];
  stock: StockChange[];
}

export interface Plan {
  errors: ImportError[];
  creates: ProductCreate[];
  updates: ProductUpdate[];
  catalog: CatalogContext;
  /** SKU déjà pris, en base ou dans le fichier. */
  takenSkus: Set<string>;
  counts: {
    rows: number;
    productsToCreate: number;
    productsToUpdate: number;
    variantsToCreate: number;
    variantsToUpdate: number;
    stockChanges: number;
    errors: number;
  };
}

const text = (value: string) => headerKey(value);
const CODE = /^([A-Z]{3})-(\d{4,})$/i;

/** « 13 204,800 » → « 13204.800 ». */
const amount = (value: string) => value.replace(/\s/g, '').replace(',', '.');

const stable = (values: unknown) =>
  JSON.stringify(
    Object.entries((values ?? {}) as Values)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => [
        key,
        Array.isArray(value) ? sorted(value) : value,
      ]),
  );

const money = (value: Prisma.Decimal | null) => value?.toFixed(3) ?? null;

const sorted = (values: unknown[]) =>
  values.map(String).sort((a, b) => a.localeCompare(b));

// oxlint-disable-next-line no-unused-vars
const withoutLine = ({ line, ...variant }: NewVariant & { line: number }) =>
  variant;

/** La saisie dit-elle exactement la valeur déjà enregistrée ? */
function unchanged(input: unknown, stored: AttributeValue | undefined) {
  if (stored === undefined) {
    return false;
  }
  if (typeof stored === 'number') {
    return Number(String(input).replace(',', '.')) === stored;
  }
  if (Array.isArray(stored)) {
    return (
      Array.isArray(input) && sorted(input).join() === sorted(stored).join()
    );
  }
  return typeof input === 'string' ? input.trim() === stored : input === stored;
}

interface Column {
  index: number;
  header: string;
  field?: FieldKey;
  attribute?: Definition;
}

/** Un seul message par colonne et par ligne. */
class Report {
  readonly errors: ImportError[] = [];
  total = 0;
  private readonly seen = new Set<string>();

  add(sheet: string, line: number, column: string, message: string) {
    const key = `${sheet}\u0000${line}\u0000${column}\u0000${message}`;
    if (this.seen.has(key)) {
      return;
    }
    this.seen.add(key);
    this.total += 1;
    if (this.errors.length < MAX_ERRORS) {
      this.errors.push({ sheet, line, column, message });
    }
  }
}

function dtoErrors(dto: object): [string, string][] {
  const walk = (error: ValidationError, path: string): [string, string][] =>
    error.children?.length
      ? error.children.flatMap((child) =>
          walk(child, `${path}.${child.property}`),
        )
      : [
          [
            path,
            Object.values(error.constraints ?? {})[0] ?? 'Valeur invalide.',
          ],
        ];
  return validateSync(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  }).flatMap((error) => walk(error, error.property));
}

/** Message d'une règle partagée qui lève une exception HTTP. */
function refusal(error: unknown): [string, string][] {
  if (!(error instanceof HttpException)) {
    throw error;
  }
  const body = error.getResponse() as {
    message?: string;
    errors?: Record<string, string>;
  };
  return Object.entries(body.errors ?? { '': body.message ?? 'Refusé.' });
}

export async function buildPlan(
  tx: Tx,
  sheets: ParsedSheet[],
  role: AdminRole,
): Promise<Plan> {
  const catalog = await loadCatalog(tx);
  const report = new Report();

  // Un code « existant » commence par le préfixe d'une famille (CAN, MOU…) ;
  // tout autre texte, même « LOT-1000 », est un code libre.
  const prefixes = new Set(
    catalog.families.map((family) => skuBase(family.name, 0).slice(0, 3)),
  );
  const productNumber = (code: string) => {
    const match = CODE.exec(code);
    return match && prefixes.has(match[1].toUpperCase())
      ? Number(match[2])
      : null;
  };

  const numbers = new Set<number>();
  for (const sheet of sheets) {
    const code = sheet.headers.findIndex(
      (header) => text(header) === text(FIELDS[0].header),
    );
    for (const row of sheet.rows) {
      const number = productNumber((row.cells[code] ?? '').trim());
      if (number !== null) {
        numbers.add(number);
      }
    }
  }
  const products = await tx.product.findMany({
    where: { number: { in: [...numbers].filter((n) => n < 2 ** 31) } },
    include: {
      categories: { select: { categoryId: true } },
      variants: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
      _count: { select: { images: true } },
    },
  });
  const byNumber = new Map(products.map((p) => [p.number, p]));
  const allVariants = await tx.productVariant.findMany({
    select: { id: true, sku: true, ean: true, productId: true },
  });
  const skuOwner = new Map(allVariants.map((v) => [v.sku, v]));
  const eanOwner = new Map(
    allVariants.filter((v) => v.ean).map((v) => [v.ean!, v.id]),
  );
  const slugs = new Set(
    (await tx.product.findMany({ select: { slug: true } })).map((p) => p.slug),
  );

  const takenSkus = new Set(skuOwner.keys());
  const fileSkus = new Set<string>();
  const fileEans = new Set<string>();
  const seenCodes = new Set<string>();
  const creates: ProductCreate[] = [];
  const updates: ProductUpdate[] = [];
  let variantsToCreate = 0;
  let variantsToUpdate = 0;
  let stockChanges = 0;
  let rows = 0;

  for (const sheet of sheets) {
    rows += sheet.rows.length;
    const fail = (line: number, column: string, message: string) =>
      report.add(sheet.name, line, column, message);

    const root = sheet.familyId
      ? catalog.families.find((family) => family.id === sheet.familyId)
      : catalog.families.find(
          (family) => text(family.name.slice(0, 31)) === text(sheet.name),
        );
    if (!root) {
      fail(
        1,
        '',
        `Famille inconnue pour l’onglet « ${sheet.name} » : repartez du modèle.`,
      );
      continue;
    }

    const attributes = catalog.columnsFor(root.id);
    const columns: Column[] = [];
    sheet.headers.forEach((header, index) => {
      if (!header.trim()) {
        return;
      }
      const field = FIELDS.find((f) => text(f.header) === text(header));
      const attribute = attributes.find(
        (a) => text(attributeHeader(a)) === text(header),
      );
      if (field) {
        columns.push({ index, header: field.header, field: field.key });
      } else if (attribute) {
        columns.push({
          index,
          header: attributeHeader(attribute),
          attribute,
        });
      } else if (text(header) !== 'erreur') {
        fail(1, header, `Colonne inconnue : « ${header} ».`);
      }
    });
    if (!columns.some((column) => column.field === 'code')) {
      fail(1, '', 'Colonne « Code produit (produit) » manquante.');
      continue;
    }
    const headerOf = (key: FieldKey) =>
      FIELDS.find((field) => field.key === key)!.header;
    const cell = (row: ParsedRow, key: FieldKey) => {
      const column = columns.find((entry) => entry.field === key);
      return column ? (row.cells[column.index]?.trim() ?? null) : null;
    };
    const priced = (row: ParsedRow) => cell(row, 'costPrice') !== null;

    const groups = new Map<string, ParsedRow[]>();
    for (const row of sheet.rows) {
      const code = cell(row, 'code');
      if (!code) {
        fail(row.line, headerOf('code'), 'Code produit manquant.');
        continue;
      }
      if (priced(row) && role !== 'ADMIN') {
        fail(
          row.line,
          headerOf('costPrice'),
          'Seul un administrateur peut saisir le prix d’achat.',
        );
      }
      const key = code.toUpperCase();
      groups.set(key, [...(groups.get(key) ?? []), row]);
    }

    for (const [code, group] of groups) {
      const first = group[0];
      if (seenCodes.has(code)) {
        fail(
          first.line,
          headerOf('code'),
          'Ce code figure sur plusieurs onglets.',
        );
        continue;
      }
      seenCodes.add(code);
      const number = productNumber(code);
      const existing = number === null ? undefined : byNumber.get(number);
      if (number !== null && !existing) {
        fail(
          first.line,
          headerOf('code'),
          `Aucun produit « ${code} ». Pour en créer un, utilisez un texte libre (NOUVEAU-1).`,
        );
        continue;
      }
      const before = report.total;

      /** Valeur « produit » : la première remplie, sans contradiction. */
      const shared = (column: Column | undefined) => {
        let value: string | null = null;
        let from = 0;
        for (const row of group) {
          const raw = column ? (row.cells[column.index]?.trim() ?? null) : null;
          if (raw === null) {
            continue;
          }
          if (value === null) {
            value = raw;
            from = row.line;
          } else if (raw !== value) {
            fail(
              row.line,
              column!.header,
              `Valeur différente de la ligne ${from} pour le même produit.`,
            );
          }
        }
        return value;
      };
      const productCell = (key: FieldKey) =>
        shared(columns.find((column) => column.field === key));
      const onFirst = (key: FieldKey, message: string) =>
        fail(first.line, headerOf(key), message);

      // Famille.
      const currentFamily = existing?.categories
        .map((link) => catalog.categories.get(link.categoryId)!)
        .find((category) => category.type === 'FAMILY');
      if (
        existing &&
        (!currentFamily || catalog.rootOf(currentFamily.id).id !== root.id)
      ) {
        onFirst('code', 'Ce produit appartient à une autre famille.');
        continue;
      }
      const wanted = productCell('subfamily');
      const choices = [root, ...catalog.childrenOf(root.id)];
      const chosen = wanted
        ? choices.find((entry) => text(entry.name) === text(wanted))
        : undefined;
      if (wanted && !chosen) {
        onFirst(
          'subfamily',
          `Sous-famille inconnue dans « ${root.name} » : « ${wanted} ».`,
        );
        continue;
      }
      const familyId = chosen?.id ?? currentFamily?.id ?? root.id;
      const moved = existing !== undefined && familyId !== currentFamily!.id;
      const definitions = catalog.definitionsFor(familyId);

      // Marque et techniques.
      const brandName = productCell('brand');
      const brand = brandName
        ? catalog.brands.find((entry) => text(entry.name) === text(brandName))
        : undefined;
      if (brandName && !brand) {
        onFirst('brand', `Marque inconnue : « ${brandName} ».`);
      }
      const techniqueText = productCell('techniques');
      const techniqueIds = techniqueText
        ?.split(SEPARATOR)
        .map((part) => part.trim())
        .filter(Boolean)
        .flatMap((part) => {
          const found =
            catalog.techniques.find(
              (entry) => text(catalog.path(entry.id)) === text(part),
            ) ??
            (() => {
              const named = catalog.techniques.filter(
                (entry) => text(entry.name) === text(part),
              );
              return named.length === 1 ? named[0] : undefined;
            })();
          if (!found) {
            onFirst('techniques', `Technique inconnue : « ${part} ».`);
            return [];
          }
          return [found.id];
        });

      const statusText = productCell('status');
      const status = statusText
        ? (Object.entries(STATUS_LABELS).find(
            ([, label]) => text(label) === text(statusText),
          )?.[0] as ProductStatus | undefined)
        : undefined;
      if (statusText && !status) {
        onFirst('status', 'Statut attendu : Brouillon, Publié ou Archivé.');
      }

      // Caractéristiques saisies, au format de l'API.
      const readAttribute = (definition: Definition, raw: string): unknown => {
        const option = (label: string) =>
          definition.options.find((o) => text(o.label) === text(label))?.id ??
          label;
        switch (definition.type) {
          case 'SELECT':
            return option(raw);
          case 'MULTISELECT':
            return raw
              .split(SEPARATOR)
              .map((part) => part.trim())
              .filter(Boolean)
              .map(option);
          case 'BOOLEAN':
            return text(raw) === 'oui'
              ? true
              : text(raw) === 'non'
                ? false
                : raw;
          case 'NUMBER':
            return raw.replace(/\s/g, '');
          default:
            return raw;
        }
      };
      const attributeColumns = columns.filter((column) => column.attribute);
      const entered = (
        level: 'PRODUCT' | 'VARIANT',
        read: (column: Column) => string | null,
        line: number,
      ) => {
        const input: Record<string, unknown> = {};
        for (const column of attributeColumns) {
          // Le niveau d'abord : une colonne de variante n'est pas « commune »
          // aux lignes d'un produit.
          if (column.attribute!.level !== level) {
            continue;
          }
          const raw = read(column);
          if (raw === null) {
            continue;
          }
          const definition = definitions.find(
            (d) => d.label === column.attribute!.label && d.level === level,
          );
          if (!definition) {
            fail(
              line,
              column.header,
              'Cette caractéristique ne concerne pas cette sous-famille.',
            );
            continue;
          }
          input[definition.key] = readAttribute(definition, raw);
        }
        return input;
      };
      const headerFor = (key: string) =>
        attributeColumns.find(
          (column) =>
            column.attribute!.label ===
            definitions.find((d) => d.key === key)?.label,
        )?.header ?? '';

      /** Fusionne et contrôle un niveau ; null si rien ne change. */
      const merge = (
        level: 'PRODUCT' | 'VARIANT',
        stored: unknown,
        input: Record<string, unknown>,
        line: number,
        isNew: boolean,
      ): Values | null => {
        const kept = validateAttributeValues(
          definitions,
          level,
          (stored ?? {}) as Values,
          { complete: false },
        ).values;
        const base = moved ? kept : ((stored ?? {}) as Values);
        if (!isNew && !Object.keys(input).length) {
          return moved && stable(base) !== stable(stored) ? base : null;
        }
        // Seules les valeurs réellement modifiées sont relues : une valeur
        // ancienne et inchangée ne bloque pas l'import.
        const fresh = Object.fromEntries(
          Object.entries(input).filter(
            ([key, value]) => !unchanged(value, (base as Values)[key]),
          ),
        );
        if (!isNew && !Object.keys(fresh).length) {
          return moved && stable(base) !== stable(stored) ? base : null;
        }
        let added: Values;
        try {
          added = checkValues(definitions, level, fresh, '') as Values;
        } catch (error) {
          for (const [key, message] of refusal(error)) {
            fail(line, headerFor(key), message);
          }
          return null;
        }
        const next = { ...base, ...added };
        return isNew || stable(next) !== stable(stored) ? next : null;
      };

      const productAttributes = entered('PRODUCT', shared, first.line);

      // Variantes : les valeurs de chaque ligne, contrôlées par les DTO.
      const lines = group.map((row) => {
        const raw: Record<string, unknown> = {};
        const set = (key: FieldKey, name: string, map = (v: string) => v) => {
          const value = cell(row, key);
          if (value !== null) {
            raw[name] = map(value);
          }
        };
        set('sku', 'sku');
        set('ean', 'ean', (v) => v.replace(/\s/g, ''));
        set('price', 'price', amount);
        set('compareAtPrice', 'compareAtPrice', amount);
        if (role === 'ADMIN') {
          set('costPrice', 'costPrice', amount);
        }
        const integer = (key: FieldKey, name: string) => {
          const value = cell(row, key);
          if (value !== null) {
            const clean = value.replace(/\s/g, '');
            raw[name] = /^\d{1,6}$/.test(clean) ? Number(clean) : value;
          }
        };
        integer('lowStockThreshold', 'lowStockThreshold');
        integer('stock', 'initialStock');
        const availability = cell(row, 'availability');
        if (availability !== null) {
          raw.availability =
            Object.entries(AVAILABILITY_LABELS).find(
              ([, label]) => text(label) === text(availability),
            )?.[0] ?? availability;
        }
        return { row, raw };
      });

      const fieldOfDto: Record<string, FieldKey> = {
        name: 'name',
        shortDescription: 'shortDescription',
        description: 'description',
        categoryIds: 'subfamily',
        sku: 'sku',
        ean: 'ean',
        price: 'price',
        compareAtPrice: 'compareAtPrice',
        costPrice: 'costPrice',
        lowStockThreshold: 'lowStockThreshold',
        availability: 'availability',
        initialStock: 'stock',
      };
      const columnOf = (property: string) =>
        fieldOfDto[property] ? headerOf(fieldOfDto[property]) : '';

      const productInput: Record<string, unknown> = {};
      for (const [key, name] of [
        ['name', 'name'],
        ['shortDescription', 'shortDescription'],
        ['description', 'description'],
      ] as const) {
        const value = productCell(key);
        if (value !== null) {
          productInput[name] = value;
        }
      }
      // Les mêmes DTO que l'API : règles et nettoyage identiques.
      const productDto: UpdateProductDto = existing
        ? plainToInstance(UpdateProductDto, {
            ...productInput,
            updatedAt: new Date().toISOString(),
          })
        : (plainToInstance(CreateProductDto, {
            ...productInput,
            name: productInput.name ?? '',
            categoryIds: [familyId],
            variants: [{}],
          }) as unknown as UpdateProductDto);
      for (const [property, message] of dtoErrors(productDto)) {
        onFirst(
          (fieldOfDto[property] as FieldKey | undefined) ?? 'code',
          message,
        );
      }

      // Variantes.
      const newVariants: (NewVariant & { line: number })[] = [];
      const changed: VariantUpdate[] = [];
      const stock: StockChange[] = [];
      const current = new Map(existing?.variants.map((v) => [v.sku, v]));
      /** État des variantes après import, pour les règles du produit. */
      const result = new Map(
        existing?.variants.map((v) => [
          v.id,
          {
            id: v.id,
            sku: v.sku,
            hasPrice: v.price !== null,
            isActive: v.isActive,
            attributes: v.attributes as Values,
          },
        ]),
      );
      let attributesMoved = false;

      for (const { row, raw } of lines) {
        const sku =
          typeof raw.sku === 'string' ? raw.sku.toUpperCase() : undefined;
        const known = sku ? current.get(sku) : undefined;
        // La colonne Stock d'une variante existante est traitée à part.
        const { initialStock: _stock, ...fields } = raw;
        const dto = (
          known
            ? plainToInstance(UpdateVariantDto, {
                ...fields,
                updatedAt: new Date().toISOString(),
              })
            : plainToInstance(NewVariantDto, raw)
        ) as NewVariantDto;
        const problems = dtoErrors(dto);
        for (const [property, message] of problems) {
          fail(row.line, columnOf(property), message);
        }
        const invalid = new Set(problems.map(([property]) => property));
        if (dto.sku && fileSkus.has(dto.sku)) {
          fail(row.line, headerOf('sku'), 'SKU en double dans le fichier.');
        }
        if (dto.sku) {
          fileSkus.add(dto.sku);
          takenSkus.add(dto.sku);
          const owner = skuOwner.get(dto.sku);
          if (owner && !known) {
            fail(
              row.line,
              headerOf('sku'),
              'Ce SKU appartient à un autre produit.',
            );
          }
        }
        if (dto.ean && !invalid.has('ean')) {
          const owner = eanOwner.get(dto.ean);
          if (fileEans.has(dto.ean)) {
            fail(
              row.line,
              headerOf('ean'),
              'Code-barres en double dans le fichier.',
            );
          } else if (owner && owner !== known?.id) {
            fail(row.line, headerOf('ean'), 'Ce code-barres est déjà utilisé.');
          }
          fileEans.add(dto.ean);
        }

        const price = invalid.has('price') ? undefined : dto.price;
        const compareAt = invalid.has('compareAtPrice')
          ? undefined
          : dto.compareAtPrice;
        const normalized = (value: string | null | undefined) =>
          value ? new Prisma.Decimal(value).toFixed(3) : undefined;
        if (price !== undefined || compareAt !== undefined || !known) {
          try {
            checkPrices(
              price ?? known?.price,
              compareAt ?? known?.compareAtPrice,
              '',
            );
          } catch (error) {
            for (const [, message] of refusal(error)) {
              fail(row.line, headerOf('compareAtPrice'), message);
            }
          }
        }

        const input = entered(
          'VARIANT',
          (column) => row.cells[column.index]?.trim() ?? null,
          row.line,
        );
        const attributes = merge(
          'VARIANT',
          known?.attributes,
          input,
          row.line,
          !known,
        );

        if (!known) {
          newVariants.push({
            line: row.line,
            sku: dto.sku,
            ean: dto.ean ?? null,
            price: normalized(price) ?? null,
            compareAtPrice: normalized(compareAt) ?? null,
            costPrice: normalized(dto.costPrice) ?? null,
            lowStockThreshold: dto.lowStockThreshold,
            availability: dto.availability,
            attributes: attributes ?? {},
            stock: invalid.has('initialStock') ? 0 : (dto.initialStock ?? 0),
          });
          continue;
        }

        const data: VariantData = {};
        if (dto.ean && dto.ean !== known.ean) {
          data.ean = dto.ean;
        }
        for (const [key, value, stored] of [
          ['price', price, known.price],
          ['compareAtPrice', compareAt, known.compareAtPrice],
          ['costPrice', dto.costPrice, known.costPrice],
        ] as const) {
          const next = invalid.has(key) ? undefined : normalized(value);
          if (next !== undefined && next !== money(stored)) {
            data[key] = next;
          }
        }
        if (
          dto.lowStockThreshold !== undefined &&
          dto.lowStockThreshold !== known.lowStockThreshold
        ) {
          data.lowStockThreshold = dto.lowStockThreshold;
        }
        if (dto.availability && dto.availability !== known.availability) {
          data.availability = dto.availability;
        }
        if (attributes) {
          data.attributes = attributes;
          attributesMoved = true;
        }
        if (Object.keys(data).length) {
          changed.push({ id: known.id, data });
        }
        const state = result.get(known.id)!;
        state.hasPrice ||= data.price !== undefined;
        state.attributes = data.attributes ?? state.attributes;

        const counted = raw.initialStock;
        if (counted !== undefined) {
          if (typeof counted !== 'number' || counted > 100_000) {
            fail(
              row.line,
              headerOf('stock'),
              'Saisissez un entier de 0 à 100 000.',
            );
          } else if (counted !== known.stock) {
            stock.push({ variantId: known.id, counted, from: known.stock });
          }
        }
      }

      // Variantes d'un produit déplacé et absentes du fichier.
      if (moved) {
        for (const variant of existing!.variants) {
          if (!changed.some((entry) => entry.id === variant.id)) {
            const attributes = merge(
              'VARIANT',
              variant.attributes,
              {},
              first.line,
              false,
            );
            if (attributes) {
              changed.push({ id: variant.id, data: { attributes } });
              result.get(variant.id)!.attributes = attributes;
              attributesMoved = true;
            }
          }
        }
      }

      newVariants.forEach((variant, i) => {
        result.set(`new-${i}`, {
          id: `new-${i}`,
          sku: variant.sku ?? `ligne ${variant.line}`,
          hasPrice: variant.price !== null,
          isActive: true,
          attributes: variant.attributes,
        });
      });
      if (newVariants.length || attributesMoved) {
        const signatures = [...result.values()].map((variant) =>
          variantSignature(variant.attributes),
        );
        if (new Set(signatures).size !== signatures.length) {
          fail(
            first.line,
            '',
            'Deux variantes ont les mêmes caractéristiques : distinguez-les.',
          );
        }
      }

      const attributes = merge(
        'PRODUCT',
        existing?.attributes,
        productAttributes,
        first.line,
        !existing,
      );

      // Publication : mêmes conditions que sur la fiche.
      const target = status ?? existing?.status ?? 'DRAFT';
      const publishable = (
        values: Values,
        variants: Parameters<typeof missingForActive>[1]['variants'],
        defs: Definition[],
      ) =>
        missingForActive(defs, {
          photoCount: existing?._count.images ?? 0,
          attributes: values,
          variants,
        });
      const refuse = (missing: Missing[], intro: string) => {
        if (missing.length) {
          onFirst(
            'status',
            `${intro} ${missing.map((entry) => entry.message).join(' ')}`,
          );
        }
      };
      const after = () =>
        publishable(
          attributes ?? ((existing?.attributes ?? {}) as Values),
          [...result.values()],
          definitions,
        );
      if (!existing) {
        if (target === 'ARCHIVED') {
          onFirst('status', 'Un nouveau produit ne peut pas être archivé.');
        } else if (target === 'ACTIVE') {
          refuse(after(), 'Publication impossible :');
        }
      } else if (target !== existing.status) {
        if (!TRANSITIONS[existing.status].includes(target)) {
          onFirst(
            'status',
            'Changement de statut impossible : un brouillon se publie, un produit publié s’archive, un produit archivé redevient brouillon.',
          );
        } else if (target === 'ACTIVE') {
          refuse(after(), 'Publication impossible :');
        }
      } else if (
        existing.status === 'ACTIVE' &&
        (attributes || changed.length || newVariants.length || moved)
      ) {
        // Un produit publié ne doit pas devenir incomplet.
        const known = new Set(
          publishable(
            existing.attributes as Values,
            existing.variants.map((v) => ({
              id: v.id,
              sku: v.sku,
              hasPrice: v.price !== null,
              isActive: v.isActive,
              attributes: v.attributes as Values,
            })),
            catalog.definitionsFor(currentFamily!.id),
          ).map((entry) => entry.code),
        );
        refuse(
          after().filter((entry) => !known.has(entry.code)),
          'Ce produit est publié et deviendrait incomplet :',
        );
      }

      if (report.total > before) {
        continue;
      }

      const dto = productDto;
      if (!existing) {
        const name = dto.name!;
        const base = slugify(name);
        if (!base) {
          onFirst('name', 'Ce nom ne donne aucune adresse de page.');
          continue;
        }
        let slug = base;
        for (let n = 2; slugs.has(slug); n++) {
          slug = `${base}-${n}`;
        }
        slugs.add(slug);
        variantsToCreate += newVariants.length;
        creates.push({
          rootId: root.id,
          familyId,
          techniqueIds: techniqueIds ?? [],
          slug,
          data: {
            name,
            shortDescription: dto.shortDescription ?? null,
            description: dto.description ?? null,
            brandId: brand?.id,
            attributes: attributes ?? {},
            status: target,
          },
          variants: newVariants.map(withoutLine),
        });
        continue;
      }

      const data: ProductData = {};
      if (dto.name !== undefined && dto.name !== existing.name) {
        data.name = dto.name;
      }
      for (const key of ['shortDescription', 'description'] as const) {
        const value = dto[key];
        if (value && value !== existing[key]) {
          data[key] = value;
        }
      }
      if (brand && brand.id !== existing.brandId) {
        data.brandId = brand.id;
      }
      if (attributes) {
        data.attributes = attributes;
      }
      if (target !== existing.status) {
        data.status = target;
      }
      const currentTechniques = existing.categories
        .map((link) => link.categoryId)
        .filter((id) => id !== currentFamily!.id);
      const nextTechniques = techniqueIds ?? currentTechniques;
      const categoriesChanged =
        moved ||
        sorted(nextTechniques).join() !== sorted(currentTechniques).join();

      const touched =
        Object.keys(data).length > 0 ||
        categoriesChanged ||
        changed.length > 0 ||
        newVariants.length > 0;
      variantsToCreate += newVariants.length;
      variantsToUpdate += changed.length;
      stockChanges += stock.length;
      if (touched || stock.length) {
        updates.push({
          id: existing.id,
          rootId: root.id,
          familyId,
          categoryIds: categoriesChanged
            ? [familyId, ...new Set(nextTechniques)]
            : null,
          data,
          changedVariants: changed,
          newVariants: newVariants.map(withoutLine),
          stock,
        });
      }
    }
  }

  return {
    errors: report.errors,
    creates,
    updates,
    catalog,
    takenSkus,
    counts: {
      rows,
      productsToCreate: creates.length,
      productsToUpdate: updates.filter(
        (update) =>
          Object.keys(update.data).length ||
          update.categoryIds ||
          update.changedVariants.length ||
          update.newVariants.length,
      ).length,
      variantsToCreate,
      variantsToUpdate,
      stockChanges,
      errors: report.total,
    },
  };
}

/** « CAN-0042 » : début des SKU proposés. */
export const baseFor = (catalog: CatalogContext, rootId: string, n: number) =>
  skuBase(catalog.categories.get(rootId)!.name, n);
