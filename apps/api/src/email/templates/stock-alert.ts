// Alertes de stock envoyées à l'administrateur (une fois par épisode).
import { layout, oneLine, type RenderedEmail } from './layout.js';

export interface StockAlertData {
  /** « Turlutte Sele Eging Pro — 3,0 · Orange » */
  product: string;
  sku: string;
  stock: number;
}

export function parseStockAlert(data: unknown): StockAlertData {
  const value = (data ?? {}) as Record<string, unknown>;
  const stock = Number(value.stock);
  if (!value.product || !value.sku || !Number.isInteger(stock)) {
    throw new Error('Données de l’alerte de stock invalides.');
  }
  return {
    product: oneLine(value.product),
    sku: oneLine(value.sku, 60),
    stock,
  };
}

export function lowStock(data: unknown): RenderedEmail {
  const { product, sku, stock } = parseStockAlert(data);
  return layout({
    subject: `Stock bas : ${product}`,
    title: 'Stock bas',
    paragraphs: [
      `${product} (réf. ${sku}) n'a plus que ${stock} en stock.`,
      'Pensez à le réapprovisionner depuis la page Stock de l’administration.',
    ],
  });
}

export function outOfStock(data: unknown): RenderedEmail {
  const { product, sku } = parseStockAlert(data);
  return layout({
    subject: `Rupture de stock : ${product}`,
    title: 'Rupture de stock',
    paragraphs: [
      `${product} (réf. ${sku}) est en rupture de stock.`,
      'Il n’est plus disponible à la commande tant qu’il n’est pas réapprovisionné.',
    ],
  });
}
