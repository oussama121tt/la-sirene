import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ProductList } from '../../../components/products/product-list';

export const metadata: Metadata = { title: 'Produits' };

export default function ProductsPage() {
  // La liste lit ses filtres dans l'adresse.
  return (
    <Suspense>
      <ProductList />
    </Suspense>
  );
}
