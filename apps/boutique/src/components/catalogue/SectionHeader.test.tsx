import { cleanup, render, screen } from '@testing-library/react';
import { SectionHeader } from './SectionHeader';

afterEach(cleanup);

describe('SectionHeader', () => {
  it('affiche un titre de section', () => {
    render(<SectionHeader title="Nouveautés" />);
    expect(
      screen.getByRole('heading', { level: 2, name: 'Nouveautés' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('ajoute le lien « Voir tout »', () => {
    render(<SectionHeader title="Promotions" href="/categories" />);
    expect(
      screen.getByRole('link', { name: 'Voir tout' }),
    ).toHaveAttribute('href', '/categories');
  });

  it('accepte un niveau de titre différent', () => {
    render(<SectionHeader title="Détail" as="h3" />);
    expect(
      screen.getByRole('heading', { level: 3, name: 'Détail' }),
    ).toBeInTheDocument();
  });
});
