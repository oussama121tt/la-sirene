import { BadRequestException, Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import type { AttributeValue } from '../attributes/attribute-types.js';
import type { AdminRole, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { skuBase, variantStockStatus } from '../products/rules.js';
import { seesCost } from '../products/product-reads.service.js';
import { StockReadsService } from '../stock/stock-reads.service.js';
import type { MovementsQueryDto } from '../stock/stock.dto.js';
import {
  AVAILABILITY_LABELS,
  BOOLEAN_LABELS,
  catalogColumns,
  META_SHEET,
  SEPARATOR,
  STATUS_LABELS,
  type FieldKey,
} from './catalog-columns.js';
import { loadCatalog } from './catalog-context.js';
import { addTable, toBuffer, type CellValue } from './cells.js';
import type { CatalogExportDto } from './excel.dto.js';

/** Au-delà, le fichier ne serait plus maniable : on demande un filtre. */
export const MAX_EXPORT_ROWS = 50_000;
const TOO_LARGE = 'Export trop volumineux : affinez les filtres.';

const money = (value: Prisma.Decimal | null) =>
  value === null ? null : Number(value.toFixed(3));

const REASONS = {
  RESTOCK: 'Réception',
  ADJUSTMENT: 'Correction',
  RETURN: 'Retour client',
  SALE: 'Vente',
  IMPORT: 'Import',
} as const;

const MOTIFS = {
  INITIAL: 'Stock initial',
  INVENTORY: 'Inventaire',
  BREAKAGE: 'Casse',
  LOSS: 'Perte',
  ENTRY_ERROR: 'Erreur de saisie',
  OTHER: 'Autre',
} as const;

const STOCK_STATES = { OK: 'En stock', LOW: 'Stock bas', OUT: 'Rupture' };

@Injectable()
export class ExportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stock: StockReadsService,
  ) {}

  /** Un onglet par famille, une ligne par variante. */
  async catalog(query: CatalogExportDto, role: AdminRole): Promise<Buffer> {
    const catalog = await loadCatalog(this.prisma);
    const familyIds = query.familyId
      ? [
          query.familyId,
          ...catalog.childrenOf(query.familyId).map((entry) => entry.id),
        ]
      : undefined;
    const where: Prisma.ProductWhereInput = {
      status: query.status,
      brandId: query.brandId,
      categories: familyIds
        ? { some: { categoryId: { in: familyIds } } }
        : undefined,
    };
    const total = await this.prisma.productVariant.count({
      where: { product: where },
    });
    if (total > MAX_EXPORT_ROWS) {
      throw new BadRequestException(TOO_LARGE);
    }
    const products = await this.prisma.product.findMany({
      where,
      orderBy: { number: 'asc' },
      include: {
        categories: { select: { categoryId: true } },
        brand: { select: { name: true } },
        variants: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
      },
    });

    const familyOf = (product: (typeof products)[number]) =>
      product.categories
        .map((link) => catalog.categories.get(link.categoryId)!)
        .find((category) => category.type === 'FAMILY');

    const workbook = new ExcelJS.Workbook();
    const meta: [string, string][] = [];
    for (const root of catalog.families) {
      const members = products.filter((product) => {
        const family = familyOf(product);
        return family && catalog.rootOf(family.id).id === root.id;
      });
      if (!members.length) {
        continue;
      }
      const attributes = catalog.columnsFor(root.id);
      const { fields, columns } = catalogColumns(attributes, seesCost(role));
      const rows: CellValue[][] = [];
      for (const product of members) {
        const family = familyOf(product)!;
        const definitions = catalog.definitionsFor(family.id);
        const techniques = product.categories
          .map((link) => catalog.categories.get(link.categoryId)!)
          .filter((category) => category.type === 'TECHNIQUE')
          .map((category) => catalog.path(category.id))
          .join(`${SEPARATOR} `);
        for (const variant of product.variants) {
          const values: Record<FieldKey, CellValue> = {
            code: skuBase(root.name, product.number),
            name: product.name,
            subfamily: family.name,
            brand: product.brand?.name ?? null,
            techniques: techniques || null,
            shortDescription: product.shortDescription,
            description: product.description,
            status: STATUS_LABELS[product.status],
            sku: variant.sku,
            ean: variant.ean,
            price: money(variant.price),
            compareAtPrice: money(variant.compareAtPrice),
            costPrice: money(variant.costPrice),
            lowStockThreshold: variant.lowStockThreshold,
            availability: AVAILABILITY_LABELS[variant.availability],
            stock: variant.stock,
          };
          const stored = {
            PRODUCT: product.attributes as Record<string, AttributeValue>,
            VARIANT: variant.attributes as Record<string, AttributeValue>,
          };
          rows.push([
            ...fields.map((field) => values[field.key]),
            ...attributes.map((column) => {
              const definition = definitions.find(
                (entry) => entry.label === column.label,
              );
              const value = definition
                ? stored[definition.level][definition.key]
                : undefined;
              if (!definition || value === undefined) {
                return null;
              }
              const option = (id: unknown) =>
                definition.options.find((entry) => entry.id === id)?.label ??
                String(id);
              switch (definition.type) {
                case 'SELECT':
                  return option(value);
                case 'MULTISELECT':
                  return (value as string[]).map(option).join(`${SEPARATOR} `);
                case 'BOOLEAN':
                  return BOOLEAN_LABELS[`${value as boolean}`];
                default:
                  return value as string | number;
              }
            }),
          ]);
        }
      }
      const sheet = addTable(workbook, root.name, columns, rows);
      meta.push([sheet.name, root.id]);
    }
    if (!meta.length) {
      addTable(workbook, 'Catalogue', catalogColumns([], false).columns, []);
    }
    addMeta(workbook, meta);
    return toBuffer(workbook);
  }

  async stockState(role: AdminRole): Promise<Buffer> {
    const admin = seesCost(role);
    if ((await this.prisma.productVariant.count()) > MAX_EXPORT_ROWS) {
      throw new BadRequestException(TOO_LARGE);
    }
    const variants = await this.prisma.productVariant.findMany({
      orderBy: [
        { product: { searchText: 'asc' } },
        { position: 'asc' },
        { id: 'asc' },
      ],
      include: { product: { select: { name: true, status: true } } },
    });
    const workbook = new ExcelJS.Workbook();
    addTable(
      workbook,
      'Stock',
      [
        { header: 'Produit' },
        { header: 'Variante' },
        { header: 'SKU', format: 'text' },
        { header: 'Code-barres', format: 'text' },
        { header: 'Stock' },
        { header: 'Seuil d’alerte' },
        { header: 'État' },
        ...(admin
          ? [
              {
                header: 'Valeur au prix d’achat (DT)',
                format: 'money' as const,
              },
            ]
          : []),
      ],
      variants.map((variant) => {
        const status = variantStockStatus(
          variant.product.status,
          variant.price !== null,
          variant,
        );
        return [
          variant.product.name,
          variant.label || null,
          variant.sku,
          variant.ean,
          variant.stock,
          variant.lowStockThreshold,
          status ? STOCK_STATES[status] : null,
          ...(admin
            ? [money(variant.costPrice?.times(variant.stock) ?? null)]
            : []),
        ];
      }),
    );
    return toBuffer(workbook);
  }

  /** Mêmes filtres que l'onglet « Historique ». */
  async movements(query: MovementsQueryDto, role: AdminRole): Promise<Buffer> {
    const admin = seesCost(role);
    const rows: CellValue[][] = [];
    for (let page = 1; ; page++) {
      const result = await this.stock.movements(
        {
          reason: query.reason,
          from: query.from,
          to: query.to,
          productId: query.productId,
          variantId: query.variantId,
          actorId: query.actorId,
          page,
          pageSize: 1000,
        },
        role,
      );
      if (result.total > MAX_EXPORT_ROWS) {
        throw new BadRequestException(TOO_LARGE);
      }
      for (const m of result.items) {
        rows.push([
          m.createdAt,
          m.productName,
          m.variantLabel || null,
          m.sku,
          REASONS[m.reason],
          m.motif ? MOTIFS[m.motif] : null,
          m.delta,
          m.stockBefore,
          m.stockAfter,
          m.reference,
          m.note,
          m.actor?.name ?? null,
          ...(admin ? [m.costPrice ? Number(m.costPrice) : null] : []),
        ]);
      }
      if (rows.length >= result.total || !result.items.length) {
        break;
      }
    }
    const workbook = new ExcelJS.Workbook();
    addTable(
      workbook,
      'Mouvements',
      [
        { header: 'Date', format: 'date' },
        { header: 'Produit' },
        { header: 'Variante' },
        { header: 'SKU', format: 'text' },
        { header: 'Raison' },
        { header: 'Motif' },
        { header: 'Écart' },
        { header: 'Stock avant' },
        { header: 'Stock après' },
        { header: 'Référence', format: 'text' },
        { header: 'Note' },
        { header: 'Auteur' },
        ...(admin
          ? [{ header: 'Prix d’achat (DT)', format: 'money' as const }]
          : []),
      ],
      rows,
    );
    return toBuffer(workbook);
  }
}

/** Identité des feuilles : le nom seul ne suffit pas (31 caractères). */
export function addMeta(
  workbook: ExcelJS.Workbook,
  entries: [string, string][],
) {
  const sheet = workbook.addWorksheet(META_SHEET, { state: 'veryHidden' });
  for (const entry of entries) {
    sheet.addRow(entry);
  }
}
