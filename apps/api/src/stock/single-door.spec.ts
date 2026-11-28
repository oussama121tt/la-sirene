// « Seul StockService modifie le stock » : on relit le code source.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const root = resolve(import.meta.dirname, '../..');

/** Les seuls fichiers autorisés. */
const DOOR = ['src/stock/stock.service.ts', 'src/stock/stock-alerts.ts'];

function sources(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return name === 'generated' ? [] : sources(path);
    }
    return path.endsWith('.ts') && !path.endsWith('.spec.ts') ? [path] : [];
  });
}

const FORBIDDEN: [string, RegExp][] = [
  ['SQL sur le stock', /UPDATE\s+"ProductVariant"[\s\S]{0,200}?\bstock"?\s*=/i],
  [
    'écriture de mouvement',
    /\bstockMovement\s*\.\s*(create|update|upsert|delete)/,
  ],
  ['mouvements imbriqués', /\bstockMovements\s*:\s*[^,}]*\{\s*create/],
  ['marqueur d’alerte', /\b(lowStock|outOfStock)NotifiedAt\s*:/],
  // « stock: » à l'intérieur d'une écriture de variante.
  [
    'stock dans une écriture de variante',
    /\bproductVariant\s*\.\s*(create|createMany|update|updateMany|upsert)\s*\(\s*\{(?:(?!\n\s*\}\);)[\s\S])*?\bstock\s*(?=[:,}])/,
  ],
  [
    'stock dans une variante imbriquée',
    /\bvariants\s*:\s*\{\s*(create|update|upsert)(?:(?!\n\s{8}\},)[\s\S]){0,600}?\bstock\s*[:,]/,
  ],
];

const violations = (code: string) =>
  FORBIDDEN.filter(([, pattern]) => pattern.test(code)).map(([name]) => name);

describe('porte d’entrée unique du stock', () => {
  const files = ['src', 'prisma'].flatMap((folder) =>
    sources(join(root, folder)),
  );

  it('aucun autre fichier n’écrit le stock', () => {
    expect(files.length).toBeGreaterThan(30);
    const found = files
      .map((path) => relative(root, path).split(sep).join('/'))
      .filter((path) => !DOOR.includes(path))
      .flatMap((path) =>
        violations(readFileSync(join(root, path), 'utf8')).map(
          (name) => `${path} : ${name}`,
        ),
      );
    expect(found).toEqual([]);
  });

  it.each([
    'await tx.productVariant.update({ where: { id }, data: { stock: 3 } });',
    'await prisma.productVariant.create({\n  data: { sku, stock },\n});',
    'tx.$executeRaw`UPDATE "ProductVariant" SET stock = 0`',
    'tx.$executeRaw`UPDATE "ProductVariant" SET "stock" = 0`',
    'await tx.stockMovement.create({ data });',
    'stockMovements: { create: { quantity: 1 } }',
    'data: { lowStockNotifiedAt: null }',
  ])('repère « %s »', (code) => {
    expect(violations(code)).not.toEqual([]);
  });
});
