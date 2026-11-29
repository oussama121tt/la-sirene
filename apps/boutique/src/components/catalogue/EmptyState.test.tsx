import { cleanup, render, screen } from '@testing-library/react';
import { EmptyState } from './EmptyState';

afterEach(cleanup);

describe('EmptyState', () => {
  it('affiche un titre, un texte et un lien de retour', () => {
    render(
      <EmptyState
        title="Aucun produit"
        description="Retirez un filtre pour voir plus de résultats."
        action={{ label: 'Voir les catégories', href: '/categories' }}
      />,
    );
    expect(
      screen.getByRole('heading', { name: 'Aucun produit' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Retirez un filtre pour voir plus de résultats.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Voir les catégories' }),
    ).toHaveAttribute('href', '/categories');
  });
});
