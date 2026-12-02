import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { OrderTimeline } from './OrderTimeline';
import type { AdminOrderEvent } from './types';

afterEach(cleanup);

const EVENTS: AdminOrderEvent[] = [
  {
    status: 'PENDING',
    at: '2026-12-01T08:30:00Z',
    authorName: 'Moussa B.',
  },
  {
    status: 'SHIPPED',
    at: '2026-12-02T09:00:00Z',
    authorName: 'Laure F.',
    note: 'Colissimo, suivi activé.',
  },
];

describe('OrderTimeline', () => {
  it('montre les événements du plus ancien au plus récent', () => {
    render(<OrderTimeline events={EVENTS} />);

    expect(screen.getAllByText('Expédiée')).toHaveLength(1);
    expect(
      screen.getByText('Colissimo, suivi activé.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Par Laure F.')).toBeInTheDocument();
  });

  it('affiche un état vide', () => {
    render(<OrderTimeline events={[]} />);
    expect(
      screen.getByText('Aucun événement pour cette commande.'),
    ).toBeInTheDocument();
  });
});
