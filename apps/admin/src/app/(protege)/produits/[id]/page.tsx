import type { Metadata } from 'next';
import { ProductEditor } from '../../../../components/products/product-editor';

export const metadata: Metadata = { title: 'Fiche produit' };

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  // Un autre produit repart d'un état neuf.
  return <ProductEditor key={id} productId={id} />;
}
