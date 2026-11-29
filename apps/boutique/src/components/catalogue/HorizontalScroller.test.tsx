import { cleanup, render, screen } from '@testing-library/react';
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
