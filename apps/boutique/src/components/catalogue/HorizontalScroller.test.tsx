import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { HorizontalScroller } from './HorizontalScroller';

afterEach(cleanup);

describe('HorizontalScroller', () => {
  function setup() {
    render(
      <HorizontalScroller
        title="Nouveautés"
        href="/categories"
        ariaLabel="Nouveautés du catalogue"
      >
        <li>Canne</li>
        <li>Moulinet</li>
      </HorizontalScroller>,
    );
  }

  it('affiche les enfants dans une liste nommée', () => {
    setup();
    const list = screen.getByRole('list', {
      name: 'Nouveautés du catalogue',
    });
    expect(list).toBeInTheDocument();
    expect(list).toHaveAttribute('tabindex', '0');
    expect(screen.getByText('Canne')).toBeInTheDocument();
    expect(screen.getByText('Moulinet')).toBeInTheDocument();
  });

  it('propose les deux flèches, nommées en français', () => {
    setup();
    expect(
      screen.getByRole('button', { name: 'Précédent' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Suivant' }),
    ).toBeInTheDocument();
  });

  it('active les flèches selon la position et défile d’une largeur', () => {
    // jsdom ne met rien en page : on lui donne des dimensions.
    const size = (name: string, value: number) =>
      Object.defineProperty(HTMLElement.prototype, name, {
        configurable: true,
        get: () => value,
      });
    size('clientWidth', 300);
    size('scrollWidth', 900);
    const scrollBy = vi.fn();
    HTMLElement.prototype.scrollBy = scrollBy;

    setup();
    const previous = screen.getByRole('button', { name: 'Précédent' });
    const next = screen.getByRole('button', { name: 'Suivant' });
    expect(previous).toBeDisabled();
    expect(next).toBeEnabled();
    fireEvent.click(next);
    // Aucun « behavior » : le réglage « mouvement réduit » reste maître.
    expect(scrollBy).toHaveBeenCalledWith({ left: 300 });

    delete (HTMLElement.prototype as Partial<HTMLElement>).scrollBy;
    delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
    delete (HTMLElement.prototype as { scrollWidth?: number }).scrollWidth;
  });

  it('affiche le titre et le lien « Voir tout »', () => {
    setup();
    expect(
      screen.getByRole('heading', { name: 'Nouveautés' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Voir tout' }),
    ).toHaveAttribute('href', '/categories');
  });
});
