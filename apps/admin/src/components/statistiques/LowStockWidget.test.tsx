import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { LowStockWidget, type LowStockItem } from './LowStockWidget';

afterEach(cleanup);

const ITEMS: LowStockItem[] = [
  {
    id: 'v1',
    name: 'Canne Horizon',
    variantLabel: '4,20 m',
    stock: 2,
    href: '/stock/variantes/v1',
  },
  {
    id: 'v2',
    name: 'Moulinet 6000',
    variantLabel: null,
    stock: 0,
    href: '/stock/variantes/v2',
  },
];

describe('LowStockWidget', () => {
  it('affiche le nom, la variante, le stock et le badge', () => {
    render(<LowStockWidget items={ITEMS} />);

    expect(screen.getByText('Canne Horizon')).toBeInTheDocument();
    expect(screen.getByText('4,20 m')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('Stock bas')).toBeInTheDocument();
    expect(screen.getByText('Rupture')).toBeInTheDocument();
  });

  it('relie chaque ligne à l’ajustement de stock', () => {
    render(<LowStockWidget items={ITEMS} />);
    const links = screen.getAllByRole('link', { name: 'Ajuster' });
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute('href', '/stock/variantes/v1');
  });

  it('limite la liste à cinq lignes', () => {
    const many = Array.from({ length: 7 }, (_, index) => ({
      id: `v${index}`,
      name: `Variante ${index + 1}`,
      stock: 1,
      href: `/stock/${index}`,
    }));
    render(<LowStockWidget items={many} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
  });

  it('propose le lien vers tout le stock', () => {
    render(<LowStockWidget items={ITEMS} allHref="/stock?filtre=bas" />);
    expect(
      screen.getByRole('link', { name: 'Voir tout le stock' }),
    ).toHaveAttribute('href', '/stock?filtre=bas');
  });

  it('affiche un état vide', () => {
    render(<LowStockWidget items={[]} />);
    expect(
      screen.getByText('Aucun stock bas pour le moment'),
    ).toBeInTheDocument();
  });
});
