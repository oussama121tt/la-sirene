import { cleanup, render, screen } from '@testing-library/react';
import { ReviewSummary } from './ReviewSummary';

afterEach(cleanup);

describe('ReviewSummary', () => {
  it('affiche la moyenne, le nombre d’avis et la répartition', () => {
    render(
      <ReviewSummary
        average={4.6}
        count={12}
        distribution={{ 1: 0, 2: 1, 3: 1, 4: 2, 5: 8 }}
      />,
    );

    expect(screen.getByText('4,6')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Note : 4,6 sur 5' }),
    ).toBeInTheDocument();
    expect(screen.getByText('12 avis')).toBeInTheDocument();
    expect(screen.getByText('5 étoiles : 8 avis')).toBeInTheDocument();
    expect(screen.getByText('1 étoiles : 0 avis')).toBeInTheDocument();
  });

  it('calcule des largeurs en pourcentage entier', () => {
    const { container } = render(
      <ReviewSummary
        average={4}
        count={3}
        distribution={{ 1: 0, 2: 0, 3: 0, 4: 0, 5: 3 }}
      />,
    );
    const bars = container.querySelectorAll<HTMLElement>(
      'span[style*="width"]',
    );
    expect(bars).toHaveLength(5);
    expect(bars[0].style.width).toBe('100%');
    expect(bars[1].style.width).toBe('0%');
  });

  it('invite à donner le premier avis quand il n’y en a aucun', () => {
    render(
      <ReviewSummary
        average={0}
        count={0}
        distribution={{ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }}
      />,
    );
    expect(
      screen.getByText(
        'Aucun avis pour le moment. Soyez le premier à donner votre avis.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('0 avis')).toBeNull();
  });
});
