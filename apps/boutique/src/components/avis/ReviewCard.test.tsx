import { cleanup, render, screen } from '@testing-library/react';
import type { Review } from './types';
import { ReviewCard } from './ReviewCard';

afterEach(cleanup);

const REVIEW: Review = {
  id: 'avis-1',
  authorName: 'Amira B.',
  rating: 4,
  title: 'Très bon rapport qualité-prix',
  body: 'Canne légère et solide.\nLivraison rapide.',
  createdAt: '2026-12-02T09:00:00Z',
  verifiedPurchase: true,
};

describe('ReviewCard', () => {
  it('affiche l’auteur, la date, la note et le titre', () => {
    render(<ReviewCard review={REVIEW} />);

    expect(screen.getByText('Amira B.')).toBeInTheDocument();
    expect(screen.getByText('2 décembre 2026')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Note : 4 sur 5' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: 'Très bon rapport qualité-prix',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Achat vérifié')).toBeInTheDocument();
  });

  it('conserve les retours à la ligne', () => {
    render(<ReviewCard review={REVIEW} />);
    const body = screen.getByText(/Canne légère et solide/);
    expect(body).toHaveClass('whitespace-pre-line');
    expect(body.textContent).toBe(
      'Canne légère et solide.\nLivraison rapide.',
    );
  });

  it('affiche le HTML éventuel comme du texte', () => {
    const { container } = render(
      <ReviewCard
        review={{
          ...REVIEW,
          title: null,
          body: 'Très bon produit.\n<b>Solide</b> et léger.',
          verifiedPurchase: false,
        }}
      />,
    );

    expect(container.querySelector('b')).toBeNull();
    expect(screen.getByText(/<b>Solide<\/b> et léger/)).toBeInTheDocument();
    expect(screen.queryByText('Achat vérifié')).toBeNull();
  });

  it('masque le titre absent', () => {
    render(<ReviewCard review={{ ...REVIEW, title: null }} />);
    expect(screen.queryByRole('heading')).toBeNull();
  });
});
