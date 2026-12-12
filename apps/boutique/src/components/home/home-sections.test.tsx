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
  banner: {
    title: 'L’aventure commence ici.',
    slogan: 'PÊCHE • CAMPING • OUTDOOR',
    text: 'Équipez vos passions, vivez vos aventures.',
    ctaLabel: 'Découvrir nos produits',
    ctaHref: '/recherche',
  },
  social: { facebook: null, instagram: null, tiktok: null },
  universes: [
    { name: 'Pêche', slug: 'peche', image: IMAGE, productCount: 12 },
    { name: 'Camping', slug: 'camping', image: null, productCount: 1 },
    { name: 'Plongée', slug: 'plongee', image: IMAGE, productCount: 0 },
  ],
  brands: [
    { name: 'Akami', slug: 'akami', logo: IMAGE },
    { name: 'DTD', slug: 'dtd', logo: null },
  ],
  newProducts: [card('Canne neuve')],
  promotions: [card('Canne en promo', { compareAtPrice: '150.000' })],
  bestsellers: [card('Canne star')],
};

const headings = () =>
  screen.getAllByRole('heading').map((heading) => heading.textContent);

describe('page d’accueil', () => {
  it('affiche toutes les sections, dans l’ordre', () => {
    render(
      <HomeSections
        data={{
          ...DATA,
          social: { ...DATA.social, facebook: 'https://facebook.com/lasirene' },
        }}
      />,
    );
    expect(headings()).toEqual([
      'L’aventure commence ici.',
      'Nos univers',
      'Nouveautés',
      'Canne neuve',
      'Promos du moment',
      'Canne en promo',
      'Meilleures ventes',
      'Canne star',
      'Nos marques',
      'Suivez-nous',
    ]);
    expect(
      screen.getByRole('button', { name: 'Rechercher' }),
    ).toHaveTextContent('Rechercher une canne, une turlutte…');
  });

  it('la bannière a un seul bouton, orange, vers la liste des produits', () => {
    render(<HomeSections data={DATA} />);
    const banner = screen.getByRole('region', {
      name: 'L’aventure commence ici.',
    });
    expect(banner).toHaveTextContent('PÊCHE • CAMPING • OUTDOOR');
    expect(banner).toHaveTextContent(
      'Équipez vos passions, vivez vos aventures.',
    );
    const links = within(banner).getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveTextContent('Découvrir nos produits');
    expect(links[0]).toHaveAttribute('href', '/recherche');
    // Pleine largeur sur téléphone, hauteur tactile.
    expect(links[0].className).toContain('w-full');
    expect(links[0].className).toContain('bg-brand-orange-dark');
  });

  it('les textes de la bannière viennent des réglages', () => {
    render(
      <HomeSections
        data={{
          ...DATA,
          banner: {
            title: 'Soldes d’été',
            slogan: 'JUILLET',
            text: 'Jusqu’à moins 30 %.',
            ctaLabel: 'Voir les promos',
            ctaHref: '/promos',
          },
        }}
      />,
    );
    expect(
      screen.getByRole('link', { name: 'Voir les promos' }),
    ).toHaveAttribute('href', '/promos');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Soldes d’été',
    );
  });

  it('livraison et paiement sont juste sous la bannière', () => {
    render(<HomeSections data={DATA} />);
    const banner = screen.getByRole('region', {
      name: 'L’aventure commence ici.',
    });
    const promise = screen.getByRole('region', { name: 'Nos engagements' });
    expect(
      banner.compareDocumentPosition(promise) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(promise.previousElementSibling).toBe(banner);
    expect(promise).toHaveTextContent('Livraison partout en Tunisie');
    expect(promise).toHaveTextContent('Paiement à la livraison');
  });

  it('masque la section des promos sans aucune promotion', () => {
    render(<HomeSections data={{ ...DATA, promotions: [] }} />);
    expect(screen.queryByText('Promos du moment')).toBeNull();
    expect(screen.queryByRole('list', { name: 'Promos du moment' })).toBeNull();
    // Le reste de la page est intact.
    expect(screen.getByText('Nouveautés')).toBeInTheDocument();
  });

  it('masque les meilleures ventes tant qu’il n’y en a pas', () => {
    render(<HomeSections data={{ ...DATA, bestsellers: [] }} />);
    expect(screen.queryByText('Meilleures ventes')).toBeNull();
  });

  it('masque les réseaux sociaux sans aucun lien', () => {
    render(<HomeSections data={DATA} />);
    expect(screen.queryByText('Suivez-nous')).toBeNull();
    expect(
      screen.queryByRole('list', { name: 'Nos réseaux sociaux' }),
    ).toBeNull();
  });

  it('les réseaux sociaux : liens externes sûrs, un par réseau saisi', () => {
    render(
      <HomeSections
        data={{
          ...DATA,
          social: {
            facebook: 'https://www.facebook.com/lasirene',
            instagram: null,
            tiktok: 'https://www.tiktok.com/@lasirene',
          },
        }}
      />,
    );
    const list = screen.getByRole('list', { name: 'Nos réseaux sociaux' });
    const links = within(list).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      'https://www.facebook.com/lasirene',
      'https://www.tiktok.com/@lasirene',
    ]);
    for (const link of links) {
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      expect(link).toHaveAttribute('target', '_blank');
    }
    expect(links[0]).toHaveAccessibleName('Facebook (nouvel onglet)');
  });

  it('seule la première image visible est prioritaire', () => {
    const { container } = render(<HomeSections data={DATA} />);
    const eager = container.querySelectorAll('img[fetchpriority="high"]');
    expect(eager).toHaveLength(1);
    expect(eager[0]).toHaveAttribute('src', IMAGE['800']);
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
        name: 'L’aventure commence ici.',
      });
      expect(within(banner).queryByRole('img')).toBeNull();
      expect(within(banner).getAllByRole('link')).toHaveLength(1);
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

  it('relie univers, marques et listes', () => {
    render(<HomeSections data={DATA} />);
    const href = (name: string | RegExp) =>
      screen.getByRole('link', { name }).getAttribute('href');
    expect(href(/^Pêche/)).toBe('/univers/peche');
    expect(href(/^Camping/)).toBe('/univers/camping');
    expect(href(/^Plongée/)).toBe('/univers/plongee');
    expect(href(/^Akami$/)).toBe('/marque/akami');
    expect(
      screen
        .getAllByRole('link', { name: 'Voir tout' })
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/recherche?sort=newest', '/promos']);
  });

  it('une marque sans logo montre son initiale', () => {
    render(<HomeSections data={DATA} />);
    expect(screen.getByRole('link', { name: 'DTD' })).toHaveTextContent('D');
    expect(
      screen.getByRole('link', { name: 'DTD' }).querySelector('img'),
    ).toBeNull();
  });

  it('propose le numéro de la boutique dans les engagements', () => {
    render(<HomeSections data={DATA} phone="+21622345678" />);
    const promise = screen.getByRole('region', { name: 'Nos engagements' });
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
          ...DATA,
          universes: [],
          brands: [],
          newProducts: [],
          promotions: [],
          bestsellers: [],
        }}
      />,
    );
    expect(headings()).toEqual(['L’aventure commence ici.']);
  });
});
