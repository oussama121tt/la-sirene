import { cleanup, render, screen } from '@testing-library/react';
import { StarRating } from './StarRating';

afterEach(cleanup);

describe('StarRating', () => {
  it('annonce la note aux lecteurs d’écran', () => {
    render(<StarRating value={4.5} />);
    expect(
      screen.getByRole('img', { name: 'Note : 4,5 sur 5' }),
    ).toBeInTheDocument();
  });

  it('affiche cinq étoiles', () => {
    const { container } = render(<StarRating value={3} />);
    expect(container.querySelectorAll('svg')).toHaveLength(5);
  });

  it('rend une demi-étoile par masque', () => {
    const { container } = render(<StarRating value={3.5} />);
    const clipped = container.querySelectorAll('path[class*="clip-path"]');
    expect(clipped).toHaveLength(1);
  });

  it('affiche la valeur quand demandé', () => {
    render(<StarRating value={0} showValue />);
    expect(screen.getByText('0')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Note : 0 sur 5' }),
    ).toBeInTheDocument();
  });

  it('borne une note hors échelle', () => {
    render(<StarRating value={9} />);
    expect(
      screen.getByRole('img', { name: 'Note : 5 sur 5' }),
    ).toBeInTheDocument();
  });
});
