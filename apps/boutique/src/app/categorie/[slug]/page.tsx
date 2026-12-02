import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Breadcrumb } from '../../../components/catalogue/Breadcrumb';
import { CategoryImage } from '../../../components/category-image';
import { ProductResults } from '../../../components/product-results';
import { CatalogError, getCategory, getProducts } from '../../../lib/api';

type Props = { params: Promise<{ slug: string }> };

/** Une catégorie inconnue est une page introuvable, pas une panne. */
const orNotFound = (error: unknown): never => {
  if (error instanceof CatalogError && error.status === 404) {
    notFound();
  }
  throw error;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategory(slug).catch(() => null);
  return {
    title: category?.name ?? 'Catégorie',
    description: category?.intro ?? undefined,
  };
}

// Version simple : la liste filtrable viendra plus tard.
export default async function Page({ params }: Props) {
  const { slug } = await params;
  const category = await getCategory(slug).catch(orNotFound);
  const { items, total } = await getProducts(
    new URLSearchParams({ category: slug, limit: '24' }),
  ).catch(orNotFound);

  return (
    <div className="space-y-4">
      <Breadcrumb
        items={[
          { label: 'Accueil', href: '/' },
          { label: 'Catégories', href: '/categories' },
          ...category.breadcrumbs.slice(0, -1).map((entry) => ({
            label: entry.name,
            href: `/categorie/${entry.slug}`,
          })),
          { label: category.name },
        ]}
      />
      <h1 className="font-display text-title font-semibold text-brand-navy">
        {category.name}
      </h1>
      {category.intro && <p className="max-w-prose">{category.intro}</p>}
      {category.children.length > 0 && (
        <ul aria-label="Sous-catégories" className="flex flex-wrap gap-3">
          {category.children.map((child) => (
            <li key={child.slug}>
              <Link
                href={`/categorie/${child.slug}`}
                className="flex min-h-11 items-center gap-2 rounded-ui border border-line bg-white p-2 pr-3 font-semibold text-brand-navy hover:shadow-md focus-visible:ring-2 focus-visible:ring-brand-teal"
              >
                <CategoryImage
                  image={child.image}
                  name={child.name}
                  className="size-9 p-[2px]"
                />
                {child.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ProductResults
        items={items}
        total={total}
        empty={{
          title: 'Aucun produit dans cette catégorie',
          description: 'Parcourez nos autres catégories.',
        }}
      />
    </div>
  );
}
