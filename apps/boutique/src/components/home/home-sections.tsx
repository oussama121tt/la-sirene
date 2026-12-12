import { buttonVariants } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import type { HomeData } from '../../lib/api/types';
import { phoneDisplay, phoneHref } from '../../lib/shop';
import { HorizontalScroller } from '../catalogue/HorizontalScroller';
import { ProductCard, ProductImagePlaceholder } from '../catalogue/ProductCard';
import { SectionHeader } from '../catalogue/SectionHeader';
import { HomeSearchButton } from '../search/home-search-button';
import { SocialLinks } from '../social-links';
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
 * Sans photo, le dégradé de la marque. Un seul bouton, pleine largeur sur
 * téléphone (44 px au moins) ; son texte et son lien viennent des réglages.
 */
export function Banner({
  photos = [],
  banner,
}: {
  photos?: HeroPhoto[];
  banner: HomeData['banner'];
}) {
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
            'inline-block max-w-full',
            hasPhotos &&
              'rounded-ui bg-brand-navy/80 px-6 py-5 backdrop-blur-sm',
          )}
        >
          <p className="text-sm font-semibold tracking-widest wrap-anywhere">
            {banner.slogan}
          </p>
          <h1
            id="banniere-titre"
            className="mt-2 font-display text-hero font-semibold wrap-anywhere"
          >
            {banner.title}
          </h1>
          <p className="mt-2 text-lg wrap-anywhere">{banner.text}</p>
        </div>
        <div className="mt-6 flex flex-col sm:flex-row sm:justify-center">
          <Link
            prefetch={false}
            href={banner.ctaHref}
            className={buttonVariants({
              variant: 'promo',
              size: 'lg',
              className: 'w-full sm:w-auto',
            })}
          >
            {banner.ctaLabel}
          </Link>
        </div>
      </div>
      {/* Décoratif : le dégradé complet, avec son cyan, n'a pas de texte. */}
      <div aria-hidden="true" className="relative h-1.5 bg-gradient-brand" />
    </section>
  );
}

/** Les trois univers, en grandes cartes. */
function Universes({
  data,
  priorityFirst,
}: {
  data: HomeData['universes'];
  priorityFirst: boolean;
}) {
  if (!data.length) {
    return null;
  }
  return (
    <section aria-label="Nos univers" className="space-y-3">
      <SectionHeader title="Nos univers" />
      <ul className="grid gap-3 md:grid-cols-3 md:gap-5">
        {data.map((universe, index) => (
          <li key={universe.slug}>
            <Link
              prefetch={false}
              href={`/univers/${universe.slug}`}
              className={`${LINK} group relative flex aspect-[16/9] items-end overflow-hidden bg-brand-navy text-white md:aspect-[4/3]`}
            >
              {universe.image?.['800'] && (
                <img
                  src={universe.image['800']}
                  srcSet={`${universe.image['400']} 400w, ${universe.image['800']} 800w`}
                  sizes="(min-width: 768px) 33vw, 100vw"
                  alt=""
                  width={800}
                  height={450}
                  loading={priorityFirst && index === 0 ? 'eager' : 'lazy'}
                  fetchPriority={
                    priorityFirst && index === 0 ? 'high' : undefined
                  }
                  decoding="async"
                  className="absolute inset-0 size-full object-cover transition-transform duration-200 ease-brand group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
              )}
              {/* Panneau opaque : le contraste ne dépend pas de la photo. */}
              <span className="relative m-2 min-h-11 flex-1 rounded-ui bg-brand-navy/85 px-3 py-2">
                <span
                  data-name
                  className="block font-display text-heading font-semibold wrap-anywhere"
                >
                  {universe.name}
                </span>
                <span className="block text-sm">
                  {universe.productCount} produit
                  {universe.productCount > 1 ? 's' : ''}
                </span>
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

/** Les réseaux sociaux : masqués si aucun lien n'est saisi. */
function Social({ data }: { data: HomeData['social'] }) {
  if (!data.facebook && !data.instagram && !data.tiktok) {
    return null;
  }
  return (
    <section aria-label="Réseaux sociaux" className="space-y-3">
      <SectionHeader title="Suivez-nous" />
      <SocialLinks social={data} />
    </section>
  );
}

function Scroller({
  title,
  href,
  products,
}: {
  title: string;
  href?: string;
  products: HomeData['newProducts'];
}) {
  // Une section sans produit n'existe pas.
  if (products.length === 0) {
    return null;
  }
  return (
    <HorizontalScroller title={title} href={href} ariaLabel={title}>
      {products.map((product) => (
        <li key={product.href}>
          <ProductCard product={product} />
        </li>
      ))}
    </HorizontalScroller>
  );
}

/**
 * Toute la page d'accueil, d'après une seule réponse de l'API : bannière,
 * univers, nouveautés, promotions, meilleures ventes, marques, réseaux.
 */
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
      <Banner photos={data.hero} banner={data.banner} />
      {/* Livraison et paiement (et le téléphone) juste sous la bannière. */}
      <Reassurance phone={phone} />
      {/* Avec des photos, la bannière est la première image visible. */}
      <Universes data={data.universes} priorityFirst={!data.hero?.length} />
      <Scroller
        title="Nouveautés"
        href="/recherche?sort=newest"
        products={data.newProducts}
      />
      <Scroller
        title="Promos du moment"
        href="/promos"
        products={data.promotions}
      />
      <Scroller title="Meilleures ventes" products={data.bestsellers} />
      <Brands data={data.brands} />
      <Social data={data.social} />
    </div>
  );
}
