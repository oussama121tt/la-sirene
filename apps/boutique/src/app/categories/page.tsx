import { cn } from '@la-sirene/ui/cn';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CategoryImage } from '../../components/category-image';
import { Icon } from '../../components/catalogue/icons';
import { getCategories, getUniverses } from '../../lib/api';
import type { CategoryNode } from '../../lib/api/types';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Catégories',
  description:
    'Tous nos univers (pêche, camping, plongée) : familles de matériel, techniques de pêche et sous-familles.',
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
          child ? 'size-10 p-[2px] lg:size-14' : 'size-14 p-[2px] lg:size-20'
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
  const [categories, universes] = await Promise.all([
    getCategories(),
    // Sans univers (panne), la page garde l'ancienne liste à plat.
    getUniverses().catch(() => []),
  ]);
  const bySlug = new Map(categories.map((entry) => [entry.slug, entry]));
  // Les familles et techniques, rangées par univers ; le reste (aucun univers
  // connu) est affiché à plat plus bas, rien ne disparaît.
  const placed = new Set(
    universes.flatMap((universe) => [
      ...universe.families.map((entry) => entry.slug),
      ...universe.techniques.map((entry) => entry.slug),
    ]),
  );
  const rest = categories.filter((entry) => !placed.has(entry.slug));
  const groups = universes.map((universe) => ({
    key: universe.slug,
    name: universe.name,
    href: `/univers/${universe.slug}`,
    techniques: universe.techniques
      .map((entry) => bySlug.get(entry.slug))
      .filter((entry): entry is CategoryNode => !!entry),
    families: universe.families
      .map((entry) => bySlug.get(entry.slug))
      .filter((entry): entry is CategoryNode => !!entry),
  }));
  if (rest.length > 0) {
    groups.push({
      key: 'autres',
      name: groups.length ? 'Autres' : 'Catalogue',
      href: '',
      techniques: rest.filter((entry) => entry.type === 'TECHNIQUE'),
      families: rest.filter((entry) => entry.type === 'FAMILY'),
    });
  }

  return (
    <div className="space-y-10">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Catégories
      </h1>
      {groups.map((group, groupIndex) => (
        <section key={group.key} aria-label={group.name} className="space-y-5">
          <h2 className="font-display text-title font-semibold text-brand-navy">
            {group.href ? (
              <Link prefetch={false} href={group.href} className={LINK}>
                {group.name}
              </Link>
            ) : (
              group.name
            )}
          </h2>

          {group.techniques.length > 0 && (
            <div aria-label={`Techniques ${group.name}`} className="space-y-4">
              <h3 className="font-display text-heading font-semibold text-brand-teal">
                Techniques
              </h3>
              <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {group.techniques.map((technique, index) => (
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
                        priority={groupIndex === 0 && index === 0}
                      />
                      <span data-name className="wrap-anywhere">
                        {technique.name}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {group.families.length > 0 && (
            <div aria-label={`Familles ${group.name}`} className="space-y-3">
              <h3 className="font-display text-heading font-semibold text-brand-teal">
                Familles
              </h3>
              <ul className="space-y-3">
                {group.families.map((family) => (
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
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
