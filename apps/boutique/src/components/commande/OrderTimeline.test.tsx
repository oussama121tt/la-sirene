import { cleanup, render, screen } from '@testing-library/react';
import type { OrderStatusEvent } from './types';
import { OrderTimeline } from './OrderTimeline';

afterEach(cleanup);

const EVENTS: OrderStatusEvent[] = [
  { status: 'PENDING', at: '2026-12-01T09:00:00Z' },
  { status: 'CONFIRMED', at: '2026-12-01T10:15:00Z' },
  { status: 'PREPARING', at: '2026-12-02T08:30:00Z' },
];

describe('OrderTimeline', () => {
  it('affiche une commande en préparation', () => {
    render(<OrderTimeline events={EVENTS} current="PREPARING" />);

    expect(
      screen.getByText('En préparation').closest('li'),
    ).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('1 décembre 2026 à 10:00')).toBeInTheDocument();
    expect(screen.getByText('2 décembre 2026 à 09:30')).toBeInTheDocument();
    // Les étapes futures restent visibles, sans date.
    expect(screen.getByText('Expédiée')).toBeInTheDocument();
    expect(screen.getByText('Livrée')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
  });

  it('affiche une commande livrée', () => {
    render(
      <OrderTimeline
        events={[
          ...EVENTS,
          { status: 'SHIPPED', at: '2026-12-03T07:00:00Z' },
          { status: 'DELIVERED', at: '2026-12-04T12:00:00Z' },
        ]}
        current="DELIVERED"
      />,
    );

    expect(screen.getByText('Livrée').closest('li')).toHaveAttribute(
      'aria-current',
      'step',
    );
    expect(
      screen.getByText('4 décembre 2026 à 13:00'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Commande annulée')).toBeNull();
  });

  it('arrête la frise et affiche l’annulation', () => {
    render(
      <OrderTimeline
        events={[
          ...EVENTS,
          {
            status: 'CANCELLED',
            at: '2026-12-02T15:00:00Z',
            note: 'Client injoignable.',
          },
        ]}
        current="CANCELLED"
      />,
    );

    expect(screen.getByText('Commande annulée')).toBeInTheDocument();
    expect(screen.getByText('Client injoignable.')).toBeInTheDocument();
    expect(screen.queryByText('Expédiée')).toBeNull();
    expect(screen.queryByText('Livrée')).toBeNull();
    expect(
      screen.getByText('Commande annulée').closest('li'),
    ).toHaveAttribute('aria-current', 'step');
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
  });

  it('affiche un retour après livraison', () => {
    render(
      <OrderTimeline
        events={[
          ...EVENTS,
          { status: 'DELIVERED', at: '2026-12-04T12:00:00Z' },
          { status: 'RETURNED', at: '2026-12-06T09:00:00Z' },
        ]}
        current="RETURNED"
      />,
    );
    expect(screen.getByText('Commande retournée')).toBeInTheDocument();
    // Les cinq étapes normales, puis la ligne de retour.
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
  });
});
