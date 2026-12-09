import { buttonVariants } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import type { HomeData } from '../../lib/api/types';
import { phoneDisplay, phoneHref } from '../../lib/shop';
import { CategoryImage } from '../category-image';
import { HorizontalScroller } from '../catalogue/HorizontalScroller';
import { ProductCard, ProductImagePlaceholder } from '../catalogue/ProductCard';
import { SectionHeader } from '../catalogue/SectionHeader';
import { HomeSearchButton } from '../search/home-search-button';
import { HeroSlides } from './hero-banner';

const LINK =
  'rounded-ui focus-visible:ring-2 focus-visible:ring-brand-teal focus-visible:ring-offset-2';

/** Sur ordinateur, l'en-tête a déjà son champ : celui-ci ferait doublon. */
export function SearchBox() {
  return (
    <div className="lg:hidden">
      <HomeSearchButton />
    </div>
  );
}

type HeroPhoto = NonNullable<HomeData['hero']>[number];

/**
 * Le texte s'affiche sans attendre ; avec des photos, elles défilent derrière.
 * Sans photo, le dégradé de la marque.
 */
export function Banner({ photos = [] }: { photos?: HeroPhoto[] }) {
  const hasPhotos = photos.length > 0;
  return (
    <section
      aria-labelledby="banniere-titre"
      className={cn(
        'relative overflow-hidden rounded-ui bg-gradient-brand-text text-white',
        // Avec des photos : d'un bord à l'autre de l'écran, sans arrondi.
        hasPhotos && 'hero-banner mx-[calc(50%-50cqw)] rounded-none',
      )}
    >
      {hasPhotos && <HeroSlides photos={photos} />}
      <div
        className={cn(
          'relative px-4 py-8 text-center sm:py-12',
          hasPhotos && 'py-12 sm:py-16 lg:py-20',
        )}
      >
        {/*
         * Panneau opaque, pas le voile de la photo : le contraste du texte
         * ne doit pas dépendre de la photo choisie par l'admin.
         */}
        <div
          className={cn(
            'inline-block',
            hasPhotos &&
              'rounded-ui bg-brand-navy/80 px-6 py-5 backdrop-blur-sm',
          )}
        >
          <h1
            id="banniere-titre"
            className="font-display text-hero font-semibold"
          >
            Tout pour la pêche en mer
          </h1>
          <p className="mt-2 text-lg">
            Livraison partout en Tunisie · Paiement à la livraison
          </p>
        </div>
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
      <div aria-hidden="true" className="relative h-1.5 bg-gradient-brand" />
    </section>
  );
}

function Techniques({
  data,
  priorityFirst = true,
}: {
  data: HomeData['techniques'];
  priorityFirst?: boolean;
}) {
  if (!data.length) {
    return null;
  }
  return (
    <div id="techniques" className="scroll-mt-4">
      <HorizontalScroller
        title="Nos techniques"
        ariaLabel="Nos techniques"
        arrowGutter
      >
        {data.map((technique, index) => (
          <li key={technique.slug}>
            <Link
              prefetch={false}
              href={`/categorie/${technique.slug}`}
              className={`${LINK} flex min-h-11 flex-col items-center gap-2 py-1 text-center md:pt-3 lg:pt-4 font-semibold text-brand-navy`}
            >
              <CategoryImage
                image={technique.image}
                name={technique.name}
                // 96 px sur téléphone, plus grand sur tablette et ordinateur.
                className="md:size-32 lg:size-40"
                // La première image visible de la page.
                priority={priorityFirst && index === 0}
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

export function Reassurance({ phone }: { phone?: string | null }) {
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
        {phone && (
          <li className="rounded-ui border border-line bg-white">
            <a
              href={phoneHref(phone)}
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
                  {phoneDisplay(phone)}
                </span>
              </span>
            </a>
          </li>
        )}
      </ul>
    </section>
  );
}

/** Toute la page d'accueil, d'après une seule réponse de l'API. */
export function HomeSections({
  data,
  phone = null,
}: {
  data: HomeData;
  phone?: string | null;
}) {
  return (
    <div className="space-y-10">
      <SearchBox />
      <Banner photos={data.hero} />
      <Techniques
        data={data.techniques}
        // Avec des photos, la bannière est la première image visible.
        priorityFirst={!data.hero?.length}
      />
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
      <Reassurance phone={phone} />
    </div>
  );
}
