import { cleanup, render, screen } from '@testing-library/react';
import type { OrderSummary } from './types';
import { OrderSummaryCard } from './OrderSummaryCard';

afterEach(cleanup);

const ORDER: OrderSummary = {
  href: '/compte/commandes/CMD-2026-0042',
  number: 'CMD-2026-0042',
  createdAt: '2026-12-02T09:00:00Z',
  status: 'SHIPPED',
  itemCount: 3,
  total: '236.700',
};

describe('OrderSummaryCard', () => {
  it('n’a qu’un seul lien, vers le suivi', () => {
    render(<OrderSummaryCard order={ORDER} />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', ORDER.href);
    expect(
      screen.getByRole('link', { name: 'Commande n° CMD-2026-0042' }),
    ).toBeInTheDocument();
  });

  it('affiche la date, le statut, le nombre d’articles et le total', () => {
    render(<OrderSummaryCard order={ORDER} />);
    expect(screen.getByText('2 décembre 2026')).toBeInTheDocument();
    expect(screen.getByText('Expédiée')).toBeInTheDocument();
    expect(screen.getByText('3 articles')).toBeInTheDocument();
    expect(screen.getByText('236,700 DT')).toBeInTheDocument();
  });

  it('accorde le nombre d’articles au singulier', () => {
    render(<OrderSummaryCard order={{ ...ORDER, itemCount: 1 }} />);
    expect(screen.getByText('1 article')).toBeInTheDocument();
  });
});
