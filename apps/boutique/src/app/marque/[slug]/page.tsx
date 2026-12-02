import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Breadcrumb } from '../../../components/catalogue/Breadcrumb';
import { ProductResults } from '../../../components/product-results';
import { getBrands, getProducts } from '../../../lib/api';

type Props = { params: Promise<{ slug: string }> };

async function findBrand(slug: string) {
  const brand = (await getBrands()).find((entry) => entry.slug === slug);
  if (!brand) {
    notFound();
  }
  return brand;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const brand = (await getBrands().catch(() => [])).find(
    (entry) => entry.slug === slug,
  );
  return { title: brand?.name ?? 'Marque' };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const brand = await findBrand(slug);
  const { items, total } = await getProducts(
    new URLSearchParams({ brand: slug, limit: '24' }),
  );
  return (
    <div className="space-y-4">
      <Breadcrumb
        items={[{ label: 'Accueil', href: '/' }, { label: brand.name }]}
      />
      <h1 className="font-display text-title font-semibold text-brand-navy">
        {brand.name}
      </h1>
      <ProductResults
        items={items}
        total={total}
        empty={{
          title: `Aucun produit ${brand.name} pour le moment`,
          description: 'Parcourez nos catégories.',
        }}
      />
    </div>
  );
}
