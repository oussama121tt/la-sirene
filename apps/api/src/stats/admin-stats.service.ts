// Rapport du tableau de bord (étape 4.9) : les totaux de la période viennent
// de DailySales (précalculé par le worker) ; les classements (produits,
// gouvernorats, familles, marques, codes promo) sont calculés ici, en direct,
// sur les commandes de la période — une période est bornée à 366 jours
// (même limite que PeriodSelector côté admin), donc toujours un volume
// raisonnable à parcourir sans dénormalisation supplémentaire.
import { BadRequestException, Injectable } from '@nestjs/common';
import type { AdminRole } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StockReadsService } from '../stock/stock-reads.service.js';
import { tunisDayBounds } from './tunis-day.js';

const COUNTED_STATUSES = ['CONFIRMED', 'PREPARING', 'SHIPPED', 'DELIVERED'] as const;
const MAX_DAYS = 366;
const UNCLASSIFIED = 'Non classé';

export interface Totals {
  revenue: string;
  orderCount: number;
  cancelledCount: number;
  returnedCount: number;
  itemsSold: number;
  couponUsedCount: number;
}

export interface RankedRow {
  label: string;
  sublabel?: string;
  value: string;
  quantity?: number;
  href?: string;
}

export interface StatsReport {
  totals: Totals;
  previousTotals: Totals | null;
  series: { date: string; value: string }[];
  previousSeries: { date: string; value: string }[];
  topProducts: RankedRow[];
  byGovernorate: RankedRow[];
  byFamily: RankedRow[];
  byBrand: RankedRow[];
  coupons: RankedRow[];
  cancellationRate: number | null;
  /** ADMIN seulement : marge (coûts manquants exclus, jamais comptés à 0). */
  margin?: string;
  marginExcludedItems?: number;
  /** ADMIN seulement : valeur du stock actuel, indépendante de la période. */
  stockValue?: string;
}

type Breakdown = Pick<
  StatsReport,
  | 'topProducts'
  | 'byGovernorate'
  | 'byFamily'
  | 'byBrand'
  | 'coupons'
  | 'margin'
  | 'marginExcludedItems'
  | 'stockValue'
>;

function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000) + 1;
}

function money(millimesValue: bigint): string {
  const negative = millimesValue < 0n;
  const abs = negative ? -millimesValue : millimesValue;
  return `${negative ? '-' : ''}${abs / 1000n}.${String(abs % 1000n).padStart(3, '0')}`;
}

function toMillimes(value: { toFixed(decimals: number): string }): bigint {
  return BigInt(value.toFixed(3).replace('.', ''));
}

function sortedRows(totals: Map<string, { value: bigint; quantity: number }>): RankedRow[] {
  return [...totals.entries()]
    .sort((a, b) => (b[1].value > a[1].value ? 1 : b[1].value < a[1].value ? -1 : 0))
    .map(([label, row]) => ({
      label,
      value: money(row.value),
      quantity: row.quantity,
    }));
}

@Injectable()
export class AdminStatsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stockReads: StockReadsService,
  ) {}

  async report(
    query: { from: string; to: string; previousFrom?: string; previousTo?: string },
    role: AdminRole,
  ): Promise<StatsReport> {
    if (query.from > query.to) {
      throw new BadRequestException('La date de début doit précéder la date de fin.');
    }
    if (daysBetween(query.from, query.to) > MAX_DAYS) {
      throw new BadRequestException('La période ne peut pas dépasser 366 jours.');
    }

    const [totals, series] = await this.totalsAndSeries(query.from, query.to);
    let previousTotals: Totals | null = null;
    let previousSeries: { date: string; value: string }[] = [];
    if (query.previousFrom && query.previousTo) {
      [previousTotals, previousSeries] = await this.totalsAndSeries(
        query.previousFrom,
        query.previousTo,
      );
    }

    const breakdown = await this.breakdown(query.from, query.to, role);

    const consideredOrders =
      totals.orderCount + totals.cancelledCount + totals.returnedCount;
    const cancellationRate =
      consideredOrders === 0
        ? null
        : Math.round(
            ((totals.cancelledCount + totals.returnedCount) / consideredOrders) * 1000,
          ) / 10;

    return {
      totals,
      previousTotals,
      series,
      previousSeries,
      cancellationRate,
      ...breakdown,
    };
  }

  private async totalsAndSeries(
    from: string,
    to: string,
  ): Promise<[Totals, { date: string; value: string }[]]> {
    const rows = await this.prisma.dailySales.findMany({
      where: { day: { gte: from, lte: to } },
      orderBy: { day: 'asc' },
    });
    const byDay = new Map(rows.map((row) => [row.day, row]));

    let revenue = 0n;
    let orderCount = 0;
    let cancelledCount = 0;
    let returnedCount = 0;
    let itemsSold = 0;
    let couponUsedCount = 0;
    const series: { date: string; value: string }[] = [];

    for (const day of eachDay(from, to)) {
      const row = byDay.get(day);
      const dayRevenue = row ? toMillimes(row.revenue) : 0n;
      series.push({ date: day, value: money(dayRevenue) });
      if (!row) continue;
      revenue += dayRevenue;
      orderCount += row.orderCount;
      cancelledCount += row.cancelledCount;
      returnedCount += row.returnedCount;
      itemsSold += row.itemsSold;
      couponUsedCount += row.couponUsedCount;
    }

    return [
      {
        revenue: money(revenue),
        orderCount,
        cancelledCount,
        returnedCount,
        itemsSold,
        couponUsedCount,
      },
      series,
    ];
  }

  private async breakdown(
    from: string,
    to: string,
    role: AdminRole,
  ): Promise<Breakdown> {
    const { start } = tunisDayBounds(from);
    const { end } = tunisDayBounds(to);
    const orders = await this.prisma.order.findMany({
      where: { createdAt: { gte: start, lt: end } },
      select: {
        status: true,
        governorate: true,
        subtotal: true,
        discountAmount: true,
        couponCode: true,
        items: {
          select: {
            productSlug: true,
            productName: true,
            brand: true,
            unitPrice: true,
            quantity: true,
            variantId: true,
            variant: { select: { costPrice: true } },
          },
        },
      },
    });
    const counted = orders.filter((order) =>
      (COUNTED_STATUSES as readonly string[]).includes(order.status),
    );

    const products = new Map<string, { value: bigint; quantity: number }>();
    const governorates = new Map<string, { value: bigint; quantity: number }>();
    const brands = new Map<string, { value: bigint; quantity: number }>();
    const coupons = new Map<string, { value: bigint; quantity: number }>();
    const productSlugs = new Set<string>();

    let margin = 0n;
    let marginExcludedItems = 0;

    for (const order of counted) {
      const net = toMillimes(order.subtotal.minus(order.discountAmount ?? 0));
      const gov = governorates.get(order.governorate) ?? { value: 0n, quantity: 0 };
      gov.value += net;
      gov.quantity += 1;
      governorates.set(order.governorate, gov);

      if (order.couponCode) {
        const coupon = coupons.get(order.couponCode) ?? { value: 0n, quantity: 0 };
        coupon.value += net;
        coupon.quantity += 1;
        coupons.set(order.couponCode, coupon);
      }

      for (const item of order.items) {
        productSlugs.add(item.productSlug);
        const lineValue = toMillimes(item.unitPrice) * BigInt(item.quantity);

        const product = products.get(item.productSlug) ?? {
          value: 0n,
          quantity: 0,
        };
        product.value += lineValue;
        product.quantity += item.quantity;
        products.set(item.productSlug, product);

        const brandName = item.brand ?? UNCLASSIFIED;
        const brand = brands.get(brandName) ?? { value: 0n, quantity: 0 };
        brand.value += lineValue;
        brand.quantity += item.quantity;
        brands.set(brandName, brand);

        if (role === 'ADMIN') {
          const cost = item.variant?.costPrice ?? null;
          if (cost === null) {
            marginExcludedItems += item.quantity;
          } else {
            margin += (toMillimes(item.unitPrice) - toMillimes(cost)) * BigInt(item.quantity);
          }
        }
      }
    }

    const byFamily = await this.familyBreakdown(counted, productSlugs);

    const names = new Map<string, string>();
    for (const order of counted) {
      for (const item of order.items) {
        names.set(item.productSlug, item.productName);
      }
    }
    const topProducts = [...products.entries()]
      .sort((a, b) => (b[1].value > a[1].value ? 1 : b[1].value < a[1].value ? -1 : 0))
      .slice(0, 20)
      .map(([slug, row]) => ({
        label: names.get(slug) ?? slug,
        value: money(row.value),
        quantity: row.quantity,
        href: `/produits/${slug}`,
      }));

    const result: Breakdown = {
      topProducts,
      byGovernorate: sortedRows(governorates),
      byFamily,
      byBrand: sortedRows(brands),
      coupons: sortedRows(coupons),
    };

    if (role === 'ADMIN') {
      result.margin = money(margin);
      result.marginExcludedItems = marginExcludedItems;
      result.stockValue = await this.stockValue();
    }

    return result;
  }

  private async familyBreakdown(
    counted: {
      items: { productSlug: string; unitPrice: { toFixed(decimals: number): string }; quantity: number }[];
    }[],
    productSlugs: Set<string>,
  ): Promise<RankedRow[]> {
    const products = await this.prisma.product.findMany({
      where: { slug: { in: [...productSlugs] } },
      select: {
        slug: true,
        categories: {
          select: { category: { select: { type: true, name: true } } },
        },
      },
    });
    const familiesOf = new Map<string, string[]>();
    for (const product of products) {
      const families = product.categories
        .map((link) => link.category)
        .filter((category) => category.type === 'FAMILY')
        .map((category) => category.name);
      familiesOf.set(product.slug, families.length > 0 ? families : [UNCLASSIFIED]);
    }

    const families = new Map<string, { value: bigint; quantity: number }>();
    for (const order of counted) {
      for (const item of order.items) {
        const lineValue = toMillimes(item.unitPrice) * BigInt(item.quantity);
        // Un produit dans plusieurs familles compte dans chacune : une somme
        // par famille n'égale alors pas forcément le chiffre d'affaires total.
        for (const family of familiesOf.get(item.productSlug) ?? [UNCLASSIFIED]) {
          const row = families.get(family) ?? { value: 0n, quantity: 0 };
          row.value += lineValue;
          row.quantity += item.quantity;
          families.set(family, row);
        }
      }
    }
    return sortedRows(families);
  }

  /** Valeur du stock actuel (coût d'achat), toujours « maintenant ». */
  /** Réutilise le calcul déjà exact (SQL) de StockReadsService.value(). */
  private async stockValue(): Promise<string> {
    const { purchaseMillimes } = await this.stockReads.value();
    return money(BigInt(purchaseMillimes));
  }
}

function* eachDay(from: string, to: string): Generator<string> {
  let cursor = Date.parse(`${from}T00:00:00Z`);
  const last = Date.parse(`${to}T00:00:00Z`);
  while (cursor <= last) {
    yield new Date(cursor).toISOString().slice(0, 10);
    cursor += 86_400_000;
  }
}
