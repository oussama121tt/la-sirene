import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductCard } from '../../../components/catalogue/ProductCard';
import { ProductGrid } from '../../../components/catalogue/ProductGrid';
import { SectionHeader } from '../../../components/catalogue/SectionHeader';
import { ProductView } from '../../../components/product/product-view';
import { ReviewsSection } from '../../../components/avis/ReviewsSection';
import { JsonLd } from '../../../components/json-ld';
import { AssociatedProducts } from '../../../components/commande/associated-products';
import {
  CatalogError,
  getAssociated,
  getProduct,
  getProducts,
} from '../../../lib/api';
import { breadcrumbJsonLd, productJsonLd } from '../../../lib/json-ld';
import { pageMetadata } from '../../../lib/seo';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Inconnu, brouillon ou archivé : l'API répond 404, la page aussi. */
async function load(slug: string) {
  try {
    return await getProduct(slug);
  } catch (error) {
    if (error instanceof CatalogError && error.status === 404) {
      notFound();
    }
    throw error;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug).catch(() => null);
  if (!product) {
    return { title: 'Produit introuvable' };
  }
  const image = product.images[0];
  return pageMetadata({
    title: product.seo.title,
    description: product.seo.description,
    path: `/produit/${slug}`,
    image: image
      ? {
          url: image.urls['1600'],
          width: image.width,
          height: image.height,
          alt: image.alt,
        }
      : undefined,
  });
}

export default async function Page({ params, searchParams }: Props) {
  const { slug } = await params;
  const { v } = await searchParams;
  // La vérification précède tout rendu : un produit inconnu répond 404.
  const product = await load(slug);

  // Huit produits de la même famille, sans celui-ci ; en cas de panne, rien.
  const related = product.family
    ? await getProducts(
        new URLSearchParams({ category: product.family.slug, limit: '9' }),
      )
        .then(({ items }) =>
          items.filter((item) => item.href !== `/produit/${slug}`).slice(0, 8),
        )
        .catch(() => [])
    : [];

  // Une panne des suggestions ne doit jamais faire échouer la fiche.
  const associated = await getAssociated(slug)
    .then(({ items }) => items)
    .catch(() => []);

  return (
    <div className="space-y-10">
      <JsonLd data={productJsonLd(product, `/produit/${slug}`)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Accueil', path: '/' },
          ...(product.family?.universe
            ? [
                {
                  name: product.family.universe.name,
                  path: `/univers/${product.family.universe.slug}`,
                },
              ]
            : []),
          ...(product.family?.parents ?? []).map((parent) => ({
            name: parent.name,
            path: `/categorie/${parent.slug}`,
          })),
          ...(product.family
            ? [
                {
                  name: product.family.name,
                  path: `/categorie/${product.family.slug}`,
                },
              ]
            : []),
          { name: product.name, path: `/produit/${slug}` },
        ])}
      />
      <ProductView
        product={product}
        initialSku={typeof v === 'string' ? v : null}
      />
      <AssociatedProducts items={associated} />
      <ReviewsSection
        productId={product.id}
        slug={slug}
        average={product.reviews.average}
        count={product.reviews.count}
        distribution={product.reviews.distribution}
      />
      {related.length > 0 && (
        <section aria-label="Vous aimerez aussi" className="space-y-4">
          <SectionHeader title="Vous aimerez aussi" />
          <ProductGrid>
            {related.map((item) => (
              <li key={item.href}>
                <ProductCard product={item} />
              </li>
            ))}
          </ProductGrid>
        </section>
      )}
    </div>
  );
}
