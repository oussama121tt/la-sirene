import { cleanup, render, screen } from '@testing-library/react';
import { ReviewsSection } from './ReviewsSection';
import { fetchMe } from '../../lib/compte/account-api';
import { fetchMyReview, fetchReviews } from '../../lib/avis/reviews-api';

vi.mock('../../lib/compte/account-api', () => ({ fetchMe: vi.fn() }));
vi.mock('../../lib/avis/reviews-api', () => ({
  fetchReviews: vi.fn(),
  fetchMyReview: vi.fn(),
  createReview: vi.fn(),
  updateReview: vi.fn(),
}));

afterEach(cleanup);

const DISTRIBUTION = { 1: 0, 2: 0, 3: 1, 4: 2, 5: 5 } as const;

beforeEach(() => {
  vi.mocked(fetchReviews).mockResolvedValue({
    ok: true,
    data: {
      items: [
        {
          id: 'r1',
          authorName: 'Amira B.',
          rating: 5,
          title: 'Impeccable',
          body: 'Très satisfaite.',
          createdAt: '2026-12-01T00:00:00.000Z',
          verifiedPurchase: true,
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
    },
  });
});

describe('ReviewsSection', () => {
  it('invite à se connecter si personne n’est connecté', async () => {
    vi.mocked(fetchMe).mockResolvedValue({ ok: false, message: 'Non connecté.' });

    render(
      <ReviewsSection productId="p1" slug="canne-x" average={4.5} count={8} distribution={DISTRIBUTION} />,
    );

    expect(await screen.findByText('Connectez-vous')).toBeInTheDocument();
    expect(screen.getByText('Impeccable')).toBeInTheDocument();
  });

  it('propose de laisser un avis à un client connecté sans avis existant', async () => {
    vi.mocked(fetchMe).mockResolvedValue({
      ok: true,
      data: { fullName: 'Amira', phone: null, email: 'amira@example.com' },
    });
    vi.mocked(fetchMyReview).mockResolvedValue({ ok: true, data: null });

    render(
      <ReviewsSection productId="p1" slug="canne-x" average={4.5} count={8} distribution={DISTRIBUTION} />,
    );

    expect(
      await screen.findByRole('button', { name: 'Publier mon avis' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Votre avis sera publié après vérification.'),
    ).toBeInTheDocument();
  });

  it('affiche l’avis déjà laissé et son statut', async () => {
    vi.mocked(fetchMe).mockResolvedValue({
      ok: true,
      data: { fullName: 'Amira', phone: null, email: 'amira@example.com' },
    });
    vi.mocked(fetchMyReview).mockResolvedValue({
      ok: true,
      data: {
        id: 'mr1',
        productId: 'p1',
        rating: 4,
        title: null,
        body: 'Bon rapport qualité-prix.',
        status: 'PENDING',
        rejectReason: null,
      },
    });

    render(
      <ReviewsSection productId="p1" slug="canne-x" average={4.5} count={8} distribution={DISTRIBUTION} />,
    );

    expect(await screen.findByText('Votre avis')).toBeInTheDocument();
    expect(screen.getByText('En attente de vérification.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Modifier mon avis' })).toBeInTheDocument();
  });
});
