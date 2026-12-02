import { buttonVariants } from '@la-sirene/ui/button';
import Link from 'next/link';
import type { HomeData } from '../../lib/api/types';
import { SHOP_PHONE } from '../../lib/shop';
import { CategoryImage } from '../category-image';
import { HorizontalScroller } from '../catalogue/HorizontalScroller';
import { ProductCard, ProductImagePlaceholder } from '../catalogue/ProductCard';
import { SectionHeader } from '../catalogue/SectionHeader';

const LINK =
  'rounded-ui focus-visible:ring-2 focus-visible:ring-brand-teal focus-visible:ring-offset-2';

export function SearchBox() {
  return (
    <form action="/recherche" method="get" role="search" className="flex gap-2">
      <label htmlFor="accueil-recherche" className="sr-only">
        Rechercher
      </label>
      <input
        id="accueil-recherche"
        type="search"
        name="q"
        maxLength={100}
        autoComplete="off"
        enterKeyHint="search"
        placeholder="Rechercher une canne, une turlutte…"
        className="min-h-12 min-w-0 flex-1 rounded-ui border border-ink/60 bg-white px-4 text-base placeholder:text-sm"
      />
      <button
        type="submit"
        className={buttonVariants({ size: 'lg', className: 'shrink-0 px-4' })}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-5 fill-none stroke-current stroke-2"
          strokeLinecap="round"
        >
          <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-4-4" />
        </svg>
        <span className="sr-only">Lancer la recherche</span>
      </button>
    </form>
  );
}

/** Du texte seulement : affichée sans attendre le moindre fichier. */
export function Banner() {
  return (
    <section
      aria-labelledby="banniere-titre"
      className="overflow-hidden rounded-ui bg-gradient-brand-text text-white"
    >
      <div className="px-4 py-8 text-center sm:py-12">
        <h1
          id="banniere-titre"
          className="font-display text-hero font-semibold"
        >
          Tout pour la pêche en mer
        </h1>
        <p className="mt-2 text-lg">
          Livraison partout en Tunisie · Paiement à la livraison
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            prefetch={false}
            href="/promos"
            className={buttonVariants({ variant: 'promo', size: 'lg' })}
          >
            Voir les promos
          </Link>
          <a
            href="#techniques"
            className={buttonVariants({ variant: 'secondary', size: 'lg' })}
          >
            Nos techniques
          </a>
        </div>
      </div>
      {/* Décoratif : le dégradé complet, avec son cyan, n'a pas de texte. */}
      <div aria-hidden="true" className="h-1.5 bg-gradient-brand" />
    </section>
  );
}

function Techniques({ data }: { data: HomeData['techniques'] }) {
  if (!data.length) {
    return null;
  }
  return (
    <div id="techniques" className="scroll-mt-4">
      <HorizontalScroller title="Nos techniques" ariaLabel="Nos techniques">
        {data.map((technique, index) => (
          <li key={technique.slug}>
            <Link
              prefetch={false}
              href={`/categorie/${technique.slug}`}
              className={`${LINK} flex min-h-11 flex-col items-center gap-2 py-1 text-center font-semibold text-brand-navy`}
            >
              <CategoryImage
                image={technique.image}
                name={technique.name}
                // La première image visible de la page.
                priority={index === 0}
              />
              <span data-name className="wrap-anywhere">
                {technique.name}
              </span>
            </Link>
          </li>
        ))}
      </HorizontalScroller>
    </div>
  );
}

function Families({ data }: { data: HomeData['families'] }) {
  if (!data.length) {
    return null;
  }
  return (
    <section aria-label="Nos familles" className="space-y-3">
      <SectionHeader title="Nos familles" href="/categories" />
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
        {data.map((family) => (
          <li key={family.slug}>
            <Link
              prefetch={false}
              href={`/categorie/${family.slug}`}
              className={`${LINK} group flex h-full flex-col overflow-hidden border border-line bg-white hover:shadow-md`}
            >
              <span className="relative block aspect-square w-full overflow-hidden bg-surface">
                {family.image?.['400'] ? (
                  <img
                    src={family.image['400']}
                    srcSet={`${family.image['400']} 400w, ${family.image['800']} 800w`}
                    sizes="(min-width: 1024px) 22vw, 46vw"
                    alt=""
                    width={400}
                    height={400}
                    loading="lazy"
                    decoding="async"
                    className="size-full object-cover transition-transform duration-200 ease-brand group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                ) : (
                  <ProductImagePlaceholder />
                )}
              </span>
              <span
                data-name
                className="p-3 font-semibold wrap-anywhere text-brand-navy"
              >
                {family.name}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Brands({ data }: { data: HomeData['brands'] }) {
  if (!data.length) {
    return null;
  }
  return (
    <section aria-label="Nos marques" className="space-y-3">
      <SectionHeader title="Nos marques" />
      <ul className="flex flex-wrap gap-3">
        {data.map((brand) => (
          <li key={brand.slug}>
            <Link
              prefetch={false}
              href={`/marque/${brand.slug}`}
              className={`${LINK} flex min-h-11 min-w-28 flex-col items-center gap-1 border border-line bg-white p-3 text-center text-sm font-semibold text-brand-navy hover:shadow-md`}
            >
              {brand.logo?.['400'] ? (
                <img
                  src={brand.logo['400']}
                  alt=""
                  width={96}
                  height={48}
                  loading="lazy"
                  decoding="async"
                  className="h-12 w-24 object-contain"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex size-12 items-center justify-center rounded-full bg-surface font-display text-xl text-brand-navy"
                >
                  {brand.name.charAt(0).toUpperCase()}
                </span>
              )}
              <span data-name className="wrap-anywhere">
                {brand.name}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const ICON =
  'size-8 shrink-0 fill-none stroke-brand-teal stroke-2 [stroke-linecap:round] [stroke-linejoin:round]';

export function Reassurance() {
  return (
    <section aria-label="Nos engagements">
      <ul className="grid gap-3 sm:grid-cols-3">
        <li className="flex items-center gap-3 rounded-ui border border-line bg-white p-3">
          <svg aria-hidden="true" viewBox="0 0 24 24" className={ICON}>
            <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM17 19.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />
          </svg>
          <span className="font-semibold">Livraison partout en Tunisie</span>
        </li>
        <li className="flex items-center gap-3 rounded-ui border border-line bg-white p-3">
          <svg aria-hidden="true" viewBox="0 0 24 24" className={ICON}>
            <path d="M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM6 10v4M18 10v4" />
          </svg>
          <span className="font-semibold">Paiement à la livraison</span>
        </li>
        <li className="rounded-ui border border-line bg-white">
          <a
            href={`tel:${SHOP_PHONE}`}
            className={`${LINK} flex min-h-11 items-center gap-3 p-3`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className={ICON}>
              <path d="M5 4h4l2 5-3 2a12 12 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
            </svg>
            <span>
              <span className="block font-semibold">
                Conseils par téléphone
              </span>
              <span className="block text-sm text-stock-order">
                {SHOP_PHONE}
              </span>
            </span>
          </a>
        </li>
      </ul>
    </section>
  );
}

/** Toute la page d'accueil, d'après une seule réponse de l'API. */
export function HomeSections({ data }: { data: HomeData }) {
  return (
    <div className="space-y-10">
      <SearchBox />
      <Banner />
      <Techniques data={data.techniques} />
      {/* Sans promotion, la section n'existe pas. */}
      {data.promotions.length > 0 && (
        <HorizontalScroller
          title="Promos du moment"
          href="/promos"
          ariaLabel="Promos du moment"
        >
          {data.promotions.map((product) => (
            <li key={product.href}>
              <ProductCard product={product} />
            </li>
          ))}
        </HorizontalScroller>
      )}
      <Families data={data.families} />
      {data.newProducts.length > 0 && (
        <HorizontalScroller
          title="Nouveautés"
          href="/recherche?sort=newest"
          ariaLabel="Nouveautés"
        >
          {data.newProducts.map((product) => (
            <li key={product.href}>
              <ProductCard product={product} />
            </li>
          ))}
        </HorizontalScroller>
      )}
      <Brands data={data.brands} />
      <Reassurance />
    </div>
  );
}
