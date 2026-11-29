import { cleanup, render, screen } from '@testing-library/react';
import { ProductCard } from './ProductCard';
import type { ProductCardData, ProductImage } from './types';

afterEach(cleanup);

const IMAGE: ProductImage = {
  urls: {
    '400': '/images/400.jpg',
    '800': '/images/800.jpg',
    '1600': '/images/1600.jpg',
  },
  alt: 'Canne Horizon',
  width: 800,
  height: 800,
};

const PRODUCT: ProductCardData = {
  href: '/produits/canne-horizon',
  name: 'Canne Horizon 4,20 m',
  brand: 'Démo Horizon',
  image: IMAGE,
  price: '189.900',
  stockStatus: 'IN_STOCK',
};

describe('ProductCard', () => {
  it('est un seul lien, nommé par le produit', () => {
    render(<ProductCard product={PRODUCT} />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', PRODUCT.href);
    expect(
      screen.getByRole('link', { name: PRODUCT.name }),
    ).toBeInTheDocument();
    expect(screen.getByText('Démo Horizon')).toBeInTheDocument();
  });

  it('affiche le prix barré et un seul badge de remise', () => {
    render(
      <ProductCard product={{ ...PRODUCT, compareAtPrice: '219.000' }} />,
    );
    expect(screen.getByText('219,000 DT').tagName).toBe('S');
    expect(screen.getAllByText('−13 %')).toHaveLength(1);
  });

  it('laisse le prix et le stock lisibles hors du nom du lien', () => {
    render(
      <ProductCard product={{ ...PRODUCT, compareAtPrice: '219.000' }} />,
    );
    const link = screen.getByRole('link', { name: PRODUCT.name });
    expect(link).not.toHaveAttribute('aria-label');
    expect(link.textContent).toBe(PRODUCT.name);
    const spoken = screen.getByText(
      'Prix : 189,900 DT, au lieu de 219,000 DT',
    );
    expect(spoken.closest('[aria-hidden="true"]')).toBeNull();
    expect(
      screen.getByText('En stock').closest('[aria-hidden="true"]'),
    ).toBeNull();
  });

  it('annonce « À partir de » pour des variantes à prix différents', () => {
    render(<ProductCard product={{ ...PRODUCT, priceMax: '249.900' }} />);
    expect(screen.getByText('À partir de')).toBeInTheDocument();
  });

  it('affiche un poisson quand il n’y a pas d’image', () => {
    const { container } = render(
      <ProductCard product={{ ...PRODUCT, image: null }} />,
    );
    expect(screen.queryByRole('img')).toBeNull();
    expect(container.querySelector('svg')).not.toBeNull();
  });

  it('atténue le visuel d’un produit en rupture, sans désactiver la carte', () => {
    render(
      <ProductCard product={{ ...PRODUCT, stockStatus: 'OUT_OF_STOCK' }} />,
    );
    expect(screen.getByRole('img')).toHaveClass('opacity-70');
    expect(screen.getByRole('link')).toHaveAttribute('href', PRODUCT.href);
    expect(screen.getByText('Rupture de stock')).toBeInTheDocument();
  });

  it('charge les trois tailles fournies par l’API', () => {
    render(<ProductCard product={PRODUCT} />);
    const image = screen.getByRole('img');
    expect(image.getAttribute('srcset')).toContain('400w');
    expect(image.getAttribute('srcset')).toContain('1600w');
    expect(image).toHaveAttribute('loading', 'lazy');
    expect(image).toHaveAttribute('decoding', 'async');
    expect(image).toHaveAttribute('width', '800');
  });

  it('charge en priorité les premières cartes', () => {
    render(<ProductCard product={PRODUCT} priority />);
    const image = screen.getByRole('img');
    expect(image).toHaveAttribute('loading', 'eager');
    expect(image).toHaveAttribute('fetchpriority', 'high');
  });
});
