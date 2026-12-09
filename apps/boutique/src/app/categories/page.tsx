import { cn } from '@la-sirene/ui/cn';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CategoryImage } from '../../components/category-image';
import { Icon } from '../../components/catalogue/icons';
import { getCategories } from '../../lib/api';
import type { CategoryNode } from '../../lib/api/types';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Catégories',
  description:
    'Toutes les techniques de pêche et familles de matériel : cannes, moulinets, leurres, hameçons et accessoires.',
  path: '/categories',
});

const LINK =
  'rounded-ui focus-visible:ring-2 focus-visible:ring-brand-teal focus-visible:ring-offset-2';

const count = (n: number) => `${n} produit${n > 1 ? 's' : ''}`;

function Row({
  entry,
  child = false,
}: {
  entry: CategoryNode;
  child?: boolean;
}) {
  return (
    <Link
      href={`/categorie/${entry.slug}`}
      className={cn(
        LINK,
        'flex min-h-14 items-center gap-3 border border-line bg-white p-2 pr-3 hover:shadow-md',
        child && 'ml-6',
      )}
    >
      <CategoryImage
        image={entry.imageUrl}
        name={entry.name}
        // Plus grandes sur ordinateur ; inchangées sur téléphone.
        className={
          child
            ? 'size-10 p-[2px] lg:size-14'
            : 'size-14 p-[2px] lg:size-20'
        }
      />
      <span className="min-w-0 flex-1">
        <span
          data-name
          className="block font-semibold wrap-anywhere text-brand-navy"
        >
          {entry.name}
        </span>
        <span className="block text-sm text-stock-order">
          {count(entry.productCount)}
        </span>
      </span>
      <span aria-hidden="true" className="text-stock-order">
        <Icon name="next" />
      </span>
    </Link>
  );
}

export default async function Page() {
  const categories = await getCategories();
  const techniques = categories.filter((entry) => entry.type === 'TECHNIQUE');
  const families = categories.filter((entry) => entry.type === 'FAMILY');

  return (
    <div className="space-y-8">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Catégories
      </h1>

      {techniques.length > 0 && (
        <section aria-label="Techniques" className="space-y-4">
          <h2 className="font-display text-heading font-semibold text-brand-navy">
            Techniques
          </h2>
          <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {techniques.map((technique, index) => (
              <li key={technique.slug}>
                <Link
                  href={`/categorie/${technique.slug}`}
                  className={cn(
                    LINK,
                    'flex min-h-11 flex-col items-center gap-2 py-1 text-center font-semibold text-brand-navy',
                  )}
                >
                  <CategoryImage
                    image={technique.imageUrl}
                    name={technique.name}
                    // 96 px sur téléphone, comme à l'accueil sur tablette et ordinateur.
                    className="md:size-32 lg:size-40"
                    priority={index === 0}
                  />
                  <span data-name className="wrap-anywhere">
                    {technique.name}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {families.length > 0 && (
        <section aria-label="Familles" className="space-y-3">
          <h2 className="font-display text-heading font-semibold text-brand-navy">
            Familles
          </h2>
          <ul className="space-y-3">
            {families.map((family) => (
              <li key={family.slug} className="space-y-2">
                <Row entry={family} />
                {family.children.length > 0 && (
                  <ul
                    aria-label={`Sous-familles de ${family.name}`}
                    className="space-y-2"
                  >
                    {family.children.map((child) => (
                      <li key={child.slug}>
                        <Row entry={child} child />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
