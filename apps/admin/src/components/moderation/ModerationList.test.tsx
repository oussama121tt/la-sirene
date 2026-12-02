'use client';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ModerationList } from './ModerationList';
import type { ModerationReview } from './types';

afterEach(cleanup);

const REVIEWS: ModerationReview[] = [
  {
    id: 'r1',
    productId: 'p1',
    productName: 'Canne Horizon',
    authorName: 'Amira B.',
    rating: 4,
    title: 'Canne top',
    text: 'Très bonne canne.',
    createdAt: '2026-12-01T09:00:00Z',
    status: 'PENDING',
  },
];

describe('ModerationList', () => {
  it('liste les avis à modérer', () => {
    render(
      <ModerationList
        reviews={REVIEWS}
        onApprove={() => undefined}
        onReject={() => undefined}
      />,
    );

    expect(screen.getByText('Canne Horizon')).toBeInTheDocument();
    expect(screen.getByText(/Amira B/)).toBeInTheDocument();
  });

  it('affiche un état vide', () => {
    render(
      <ModerationList
        reviews={[]}
        onApprove={() => undefined}
        onReject={() => undefined}
      />,
    );
    expect(
      screen.getByText('Aucun avis à modérer pour le moment.'),
    ).toBeInTheDocument();
  });
});
