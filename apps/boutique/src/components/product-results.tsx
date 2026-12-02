import type { ProductCardData } from './catalogue/types';
import { EmptyState } from './catalogue/EmptyState';
import { ProductCard } from './catalogue/ProductCard';
import { ProductGrid } from './catalogue/ProductGrid';

/** Une grille de produits, ou l'état vide ; seule la première image a la priorité. */
export function ProductResults({
  items,
  total,
  empty,
}: {
  items: ProductCardData[];
  total: number;
  empty: { title: string; description: string };
}) {
  if (!items.length) {
    return (
      <EmptyState
        title={empty.title}
        description={empty.description}
        action={{ label: 'Voir toutes les catégories', href: '/categories' }}
      />
    );
  }
  return (
    <div className="space-y-3">
      <p role="status" className="text-stock-order">
        {total} produit{total > 1 ? 's' : ''}
      </p>
      <ProductGrid>
        {items.map((product, index) => (
          <li key={product.href}>
            <ProductCard product={product} priority={index === 0} />
          </li>
        ))}
      </ProductGrid>
    </div>
  );
}
