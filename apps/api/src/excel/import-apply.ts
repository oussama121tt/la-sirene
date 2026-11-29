// Application d'un plan, dans la transaction de l'import. Le stock passe par
// StockService, comme partout.
import { Actor } from '../common/audit.js';
import type { Prisma } from '../generated/prisma/client.js';
import { nextSku, searchText, variantLabel } from '../products/rules.js';
import { lockVariant, StockService } from '../stock/stock.service.js';
import {
  baseFor,
  type NewVariant,
  type Plan,
  type VariantData,
} from './import-plan.js';

type Tx = Prisma.TransactionClient;
const json = (value: unknown) => value as Prisma.InputJsonValue;

export interface Applied {
  productIds: string[];
  created: number;
  updated: number;
  stockMovements: number;
}

function variantRow(variant: NewVariant, sku: string, label: string) {
  // oxlint-disable-next-line no-unused-vars
  const { stock, sku: given, attributes, ...data } = variant;
  return { ...data, sku, label, attributes: json(attributes) };
}

export async function applyPlan(
  tx: Tx,
  plan: Plan,
  options: { actor: Actor; reference: string; updateStock: boolean },
): Promise<Applied> {
  const { actor, reference, updateStock } = options;
  const { catalog } = plan;
  const audit: Prisma.AuditLogCreateManyInput[] = [];
  const log = (action: string, id: string, after: object, before?: object) =>
    audit.push({
      ...actor,
      action,
      entity: 'Product',
      entityId: id,
      after: json(after),
      before: before && json(before),
    });
  const productIds: string[] = [];
  let stockMovements = 0;

  const initialStock = async (variantId: string, quantity: number) => {
    if (quantity) {
      await StockService.apply(
        tx,
        variantId,
        { delta: quantity },
        {
          reason: 'ADJUSTMENT',
          motif: 'INITIAL',
          note: 'Stock initial',
          reference,
          actorId: actor.actorId,
        },
      );
      stockMovements += 1;
    }
  };

  // Numéros des nouveaux produits, en une requête.
  const numbers = plan.creates.length
    ? (
        await tx.$queryRaw<{ number: number }[]>`
          SELECT nextval('"Product_number_seq"')::int AS number
          FROM generate_series(1, ${plan.creates.length}::int)`
      ).map((row) => row.number)
    : [];

  for (const [index, entry] of plan.creates.entries()) {
    const number = numbers[index];
    const definitions = catalog.definitionsFor(entry.familyId);
    const base = baseFor(catalog, entry.rootId, number);
    const variants = entry.variants.map((variant, position) => ({
      stock: variant.stock,
      row: {
        ...variantRow(
          variant,
          variant.sku ?? nextSku(base, plan.takenSkus),
          variantLabel(definitions, variant.attributes),
        ),
        position,
      },
    }));
    // Un nouveau produit est toujours un brouillon (aucune photo).
    // oxlint-disable-next-line no-unused-vars
    const { attributes, status, ...data } = entry.data;
    const product = await tx.product.create({
      data: {
        ...data,
        number,
        slug: entry.slug,
        attributes: json(attributes ?? {}),
        searchText: searchText(
          data.name,
          variants.map((variant) => variant.row),
        ),
        categories: {
          create: [entry.familyId, ...new Set(entry.techniqueIds)].map(
            (categoryId) => ({ categoryId }),
          ),
        },
      },
      select: { id: true },
    });
    const created = await tx.productVariant.createManyAndReturn({
      data: variants.map(({ row }) => ({ ...row, productId: product.id })),
      select: { id: true, sku: true },
    });
    const ids = new Map(created.map((variant) => [variant.sku, variant.id]));
    for (const variant of variants) {
      await initialStock(ids.get(variant.row.sku)!, variant.stock);
    }
    productIds.push(product.id);
    log('PRODUCT_CREATED', product.id, {
      reference,
      name: data.name,
      skus: variants.map((variant) => variant.row.sku),
    });
  }

  for (const entry of plan.updates) {
    const definitions = catalog.definitionsFor(entry.familyId);
    const product = await tx.product.findUniqueOrThrow({
      where: { id: entry.id },
      include: { variants: { orderBy: { position: 'asc' } } },
    });
    const { attributes, status, ...data } = entry.data;
    const changed =
      Object.keys(entry.data).length > 0 ||
      entry.categoryIds !== null ||
      entry.changedVariants.length > 0 ||
      entry.newVariants.length > 0;

    if (entry.categoryIds) {
      await tx.productCategory.deleteMany({ where: { productId: entry.id } });
      await tx.productCategory.createMany({
        data: entry.categoryIds.map((categoryId) => ({
          productId: entry.id,
          categoryId,
        })),
      });
    }

    for (const change of entry.changedVariants) {
      const values: VariantData = change.data;
      const { attributes: next, sku: _, ...rest } = values;
      const before =
        rest.lowStockThreshold === undefined
          ? null
          : await lockVariant(tx, change.id);
      await tx.productVariant.update({
        where: { id: change.id },
        data: {
          ...rest,
          attributes: next && json(next),
          label: next && variantLabel(definitions, next),
        },
      });
      if (before) {
        await StockService.thresholdChanged(tx, change.id, before);
      }
    }

    if (entry.newVariants.length) {
      const base = baseFor(catalog, entry.rootId, product.number);
      let position = Math.max(-1, ...product.variants.map((v) => v.position));
      for (const variant of entry.newVariants) {
        position += 1;
        const created = await tx.productVariant.create({
          data: {
            ...variantRow(
              variant,
              variant.sku ?? nextSku(base, plan.takenSkus),
              variantLabel(definitions, variant.attributes),
            ),
            productId: entry.id,
            position,
          },
        });
        await initialStock(created.id, variant.stock);
      }
    }

    const stock = updateStock ? entry.stock : [];
    // Dans l'ordre des identifiants : pas d'interblocage avec une réception.
    for (const change of [...stock].sort((a, b) =>
      a.variantId.localeCompare(b.variantId),
    )) {
      const applied = await StockService.apply(
        tx,
        change.variantId,
        { counted: change.counted },
        { reason: 'IMPORT', reference, actorId: actor.actorId },
      );
      stockMovements += applied.delta ? 1 : 0;
    }

    if (!changed && !stock.length) {
      continue;
    }
    if (changed) {
      const variants = await tx.productVariant.findMany({
        where: { productId: entry.id },
        select: { id: true, sku: true, ean: true },
      });
      await tx.product.update({
        where: { id: entry.id },
        data: {
          ...data,
          status,
          attributes: attributes && json(attributes),
          searchText: searchText(data.name ?? product.name, variants),
          // La fiche ouverte ailleurs devra être rechargée.
          updatedAt: new Date(
            Math.max(Date.now(), product.updatedAt.getTime() + 1),
          ),
        },
      });
      if (status === 'ACTIVE') {
        await StockService.becameEligible(
          tx,
          variants.map((variant) => variant.id),
        );
      }
    }
    productIds.push(entry.id);
    log(
      'PRODUCT_IMPORTED',
      entry.id,
      {
        reference,
        ...entry.data,
        categoryIds: entry.categoryIds,
        variants: entry.changedVariants,
        newVariants: entry.newVariants.length,
        stock,
      },
      {
        name: product.name,
        status: product.status,
        variants: product.variants
          .filter((v) => entry.changedVariants.some((c) => c.id === v.id))
          .map((v) => ({
            id: v.id,
            price: v.price?.toFixed(3) ?? null,
            costPrice: v.costPrice?.toFixed(3) ?? null,
          })),
      },
    );
  }

  if (audit.length) {
    await tx.auditLog.createMany({ data: audit });
  }
  return {
    productIds,
    created: plan.creates.length,
    updated: productIds.length - plan.creates.length,
    stockMovements,
  };
}
