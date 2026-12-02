import '@testing-library/jest-dom/vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ReviewModerationCard } from './ReviewModerationCard';
import type { ModerationReview } from './types';

afterEach(cleanup);

const REVIEW: ModerationReview = {
  id: 'r1',
  productId: 'p1',
  productName: 'Canne Horizon',
  authorName: 'Amira B.',
  rating: 4,
  title: 'Canne top',
  text: 'Très bonne canne.',
  createdAt: '2026-12-01T09:00:00Z',
  status: 'PENDING',
};

describe('ReviewModerationCard', () => {
  it('montre le produit, la note et le contenu', () => {
    render(
      <ReviewModerationCard
        review={REVIEW}
        onApprove={() => undefined}
        onReject={() => undefined}
      />,
    );

    expect(screen.getByText('Canne Horizon')).toBeInTheDocument();
    expect(screen.getByText(/Amira B/)).toBeInTheDocument();
    expect(screen.getByText('Canne top')).toBeInTheDocument();
    expect(screen.getByText('Très bonne canne.')).toBeInTheDocument();
  });

  it('refuse sans motif', () => {
    const onReject = vi.fn();
    render(
      <ReviewModerationCard
        review={REVIEW}
        onApprove={() => undefined}
        onReject={onReject}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Refuser' }));

    expect(
      screen.getByText('Choisissez un motif de refus.'),
    ).toBeInTheDocument();
    expect(onReject).not.toHaveBeenCalled();
  });

  it('approuve une publication', () => {
    const onApprove = vi.fn();
    render(
      <ReviewModerationCard
        review={REVIEW}
        onApprove={onApprove}
        onReject={() => undefined}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Approuver' }));

    expect(onApprove).toHaveBeenCalledWith('r1');
  });
});
