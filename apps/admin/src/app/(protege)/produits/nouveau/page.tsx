import type { Metadata } from 'next';
import { ProductCreator } from '../../../../components/products/product-creator';

export const metadata: Metadata = { title: 'Nouveau produit' };

export default function NewProductPage() {
  return <ProductCreator />;
}
