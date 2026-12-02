import { buttonVariants } from '@la-sirene/ui/button';
import Link from 'next/link';
import { phoneHref } from '../../lib/shop';
import { EmptyState } from '../catalogue/EmptyState';

/** Raccourcis vers les techniques : une recherche sans issue n'est pas une impasse. */
export function TechniqueLinks({
  techniques,
}: {
  techniques: { name: string; slug: string }[];
}) {
  if (techniques.length === 0) return null;
  return (
    <ul
      aria-label="Nos techniques"
      className="flex flex-wrap justify-center gap-2"
    >
      {techniques.map((technique) => (
        <li key={technique.slug}>
          <Link
            prefetch={false}
            href={`/categorie/${technique.slug}`}
            className="inline-flex min-h-11 items-center rounded-full border border-line bg-white px-4 font-semibold text-brand-navy hover:shadow-md focus-visible:ring-2 focus-visible:ring-brand-teal"
          >
            {technique.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Aucun résultat : un conseil, des raccourcis et le téléphone de la boutique. */
export function NoResults({
  query,
  techniques,
  phone = null,
}: {
  query: string;
  techniques: { name: string; slug: string }[];
  phone?: string | null;
}) {
  return (
    <div className="space-y-4">
      <EmptyState
        title={`Aucun résultat pour « ${query} »`}
        description="Vérifiez l’orthographe, ou essayez un mot plus court ou plus général (« canne » plutôt que « canne à lancer »)."
      />
      <div className="space-y-3 text-center">
        <p className="font-semibold text-brand-navy">
          Parcourez nos techniques
        </p>
        <TechniqueLinks techniques={techniques} />
        {phone && (
          <a
            href={phoneHref(phone)}
            className={buttonVariants({ variant: 'secondary' })}
          >
            Appeler la boutique
          </a>
        )}
      </div>
    </div>
  );
}
