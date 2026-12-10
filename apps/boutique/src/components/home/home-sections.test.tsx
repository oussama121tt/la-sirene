import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { HomeData } from '../../lib/api/types';
import type { ProductCardData } from '../catalogue/types';
import { HomeSections } from './home-sections';

afterEach(cleanup);

const IMAGE = {
  '400': 'http://api/400.webp',
  '800': 'http://api/800.webp',
  '1600': 'http://api/1600.webp',
};

const card = (name: string, extra: Partial<ProductCardData> = {}) =>
  ({
    href: `/produit/${name.toLowerCase().replaceAll(' ', '-')}`,
    name,
    brand: 'Akami',
    image: null,
    price: '100.000',
    priceMax: null,
    compareAtPrice: null,
    stockStatus: 'IN_STOCK',
    ...extra,
  }) satisfies ProductCardData;

const DATA: HomeData = {
  techniques: [
    { name: 'Spinning', slug: 'spinning', image: IMAGE },
    { name: 'Jigging', slug: 'jigging', image: null },
  ],
  families: [
    { name: 'Cannes', slug: 'cannes', image: IMAGE },
    { name: 'Moulinets', slug: 'moulinets', image: null },
  ],
  brands: [
    { name: 'Akami', slug: 'akami', logo: IMAGE },
    { name: 'DTD', slug: 'dtd', logo: null },
  ],
  newProducts: [card('Canne neuve')],
  promotions: [card('Canne en promo', { compareAtPrice: '150.000' })],
};

const headings = () =>
  screen.getAllByRole('heading').map((heading) => heading.textContent);

describe('page d’accueil', () => {
  it('affiche toutes les sections, dans l’ordre', () => {
    render(<HomeSections data={DATA} />);
    expect(headings()).toEqual([
      'Tout pour la pêche en mer',
      'Nos techniques',
      'Promos du moment',
      'Canne en promo',
      'Nos familles',
      'Nouveautés',
      'Canne neuve',
      'Nos marques',
    ]);
    expect(
      screen.getByRole('button', { name: 'Rechercher' }),
    ).toHaveTextContent('Rechercher une canne, une turlutte…');
  });

  it('masque la section des promos sans aucune promotion', () => {
    render(<HomeSections data={{ ...DATA, promotions: [] }} />);
    expect(screen.queryByText('Promos du moment')).toBeNull();
    expect(screen.queryByRole('list', { name: 'Promos du moment' })).toBeNull();
    // Le reste de la page est intact.
    expect(screen.getByText('Nouveautés')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Voir les promos' }),
    ).toHaveAttribute('href', '/promos');
  });

  it('la bannière est du texte, sans image', () => {
    render(<HomeSections data={DATA} />);
    const banner = screen.getByRole('region', {
      name: 'Tout pour la pêche en mer',
    });
    expect(within(banner).queryByRole('img')).toBeNull();
    expect(banner.querySelector('img')).toBeNull();
    expect(
      within(banner).getByRole('link', { name: 'Nos techniques' }),
    ).toHaveAttribute('href', '#techniques');
  });

  it('seule la première image visible est prioritaire', () => {
    const { container } = render(<HomeSections data={DATA} />);
    const eager = container.querySelectorAll('img[fetchpriority="high"]');
    expect(eager).toHaveLength(1);
    expect(eager[0]).toHaveAttribute('src', IMAGE['400']);
  });

  describe('bannière avec photos', () => {
    const photo = (name: string) => ({
      '400': `http://api/hero/${name}-400.webp`,
      '800': `http://api/hero/${name}-800.webp`,
      '1600': `http://api/hero/${name}-1600.webp`,
    });
    const WITH_HERO: HomeData = {
      ...DATA,
      hero: [photo('a'), photo('b'), photo('c')],
    };
    const bannerImages = (container: HTMLElement) =>
      container.querySelectorAll<HTMLImageElement>(
        'section[aria-labelledby="banniere-titre"] img',
      );

    it('montre les photos, décoratives, derrière le même texte', () => {
      const { container } = render(<HomeSections data={WITH_HERO} />);
      const images = bannerImages(container);
      expect(images).toHaveLength(3);
      for (const image of images) {
        expect(image).toHaveAttribute('alt', '');
        expect(image.getAttribute('srcset')).toContain('1600w');
      }
      const banner = screen.getByRole('region', {
        name: 'Tout pour la pêche en mer',
      });
      expect(within(banner).queryByRole('img')).toBeNull();
      expect(
        within(banner).getByRole('link', { name: 'Voir les promos' }),
      ).toBeInTheDocument();
    });

    it('la première photo est la seule image prioritaire', () => {
      const { container } = render(<HomeSections data={WITH_HERO} />);
      const eager = container.querySelectorAll('img[fetchpriority="high"]');
      expect(eager).toHaveLength(1);
      expect(eager[0]).toHaveAttribute('src', photo('a')['800']);
    });

    it('les photos suivantes s’enchaînent en fondu, chacune à son tour', () => {
      const { container } = render(<HomeSections data={WITH_HERO} />);
      const [first, second, third] = Array.from(bannerImages(container));
      expect(first.className).not.toContain('hero-slide');
      expect(second).toHaveClass('hero-slide-3');
      expect(third).toHaveClass('hero-slide-3');
      expect(second.style.animationDelay).toBe('4.5s');
      expect(third.style.animationDelay).toBe('10.5s');
    });

    it('avec deux photos, le cycle à deux', () => {
      const { container } = render(
        <HomeSections data={{ ...DATA, hero: [photo('a'), photo('b')] }} />,
      );
      expect(bannerImages(container)[1]).toHaveClass('hero-slide-2');
    });
  });

  it('relie techniques, familles, marques et nouveautés', () => {
    render(<HomeSections data={DATA} />);
    const href = (name: string | RegExp) =>
      screen.getByRole('link', { name }).getAttribute('href');
    expect(href('Spinning')).toBe('/categorie/spinning');
    expect(href('Cannes')).toBe('/categorie/cannes');
    expect(href(/^Akami$/)).toBe('/marque/akami');
    expect(
      screen
        .getAllByRole('link', { name: 'Voir tout' })
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/promos', '/categories', '/recherche?sort=newest']);
  });

  it('une marque sans logo montre son initiale', () => {
    render(<HomeSections data={DATA} />);
    expect(screen.getByRole('link', { name: 'DTD' })).toHaveTextContent('D');
    expect(
      screen.getByRole('link', { name: 'DTD' }).querySelector('img'),
    ).toBeNull();
  });

  it('rappelle la réassurance, avec le numéro de la boutique', () => {
    render(<HomeSections data={DATA} phone="+21622345678" />);
    const promise = screen.getByRole('region', { name: 'Nos engagements' });
    expect(promise).toHaveTextContent('Livraison partout en Tunisie');
    expect(promise).toHaveTextContent('Paiement à la livraison');
    expect(
      within(promise).getByRole('link', { name: /Conseils par téléphone/ }),
    ).toHaveAttribute('href', 'tel:+21622345678');
  });

  it('sans numéro dans les réglages, pas de « Conseils par téléphone »', () => {
    render(<HomeSections data={DATA} />);
    expect(
      screen.queryByRole('link', { name: /Conseils par téléphone/ }),
    ).toBeNull();
  });

  it('se passe des sections vides', () => {
    render(
      <HomeSections
        data={{
          techniques: [],
          families: [],
          brands: [],
          newProducts: [],
          promotions: [],
        }}
      />,
    );
    expect(headings()).toEqual(['Tout pour la pêche en mer']);
  });
});
