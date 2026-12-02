import type { Metadata } from 'next';
import { ProductResults } from '../../components/product-results';
import { getProducts } from '../../lib/api';

export const metadata: Metadata = { title: 'Promos' };

export default async function Page() {
  const { items, total } = await getProducts(
    new URLSearchParams({ promo: 'true', limit: '24' }),
  );
  return (
    <div className="space-y-4">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Promos
      </h1>
      <ProductResults
        items={items}
        total={total}
        empty={{
          title: 'Aucune promotion pour le moment',
          description: 'Revenez bientôt, ou parcourez nos catégories.',
        }}
      />
    </div>
  );
}
