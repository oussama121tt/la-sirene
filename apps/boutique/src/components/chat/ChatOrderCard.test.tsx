import { cleanup, render, screen } from '@testing-library/react';
import { ChatOrderCard } from './ChatOrderCard';

afterEach(cleanup);

describe('ChatOrderCard', () => {
  it('affiche le numéro, l’état et la date de mise à jour', () => {
    render(
      <ChatOrderCard
        order={{
          number: 'LS-2026-0042',
          status: 'SHIPPED',
          updatedAt: '2026-12-01T09:00:00Z',
        }}
      />,
    );

    expect(screen.getByText('Commande n° LS-2026-0042')).toBeInTheDocument();
    expect(screen.getByText('Expédiée')).toBeInTheDocument();
    expect(screen.getByText('Mise à jour le 1 décembre 2026')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir le suivi' })).toHaveAttribute(
      'href',
      '/compte/commandes/LS-2026-0042',
    );
  });

  it('accepte une adresse de suivi explicite', () => {
    render(
      <ChatOrderCard
        order={{
          number: 'LS-1',
          status: 'DELIVERED',
          updatedAt: '2026-12-01T09:00:00Z',
        }}
        href="/compte/commandes/LS-1"
      />,
    );
    expect(screen.getByRole('link', { name: 'Voir le suivi' })).toHaveAttribute(
      'href',
      '/compte/commandes/LS-1',
    );
  });
});
