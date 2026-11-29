import { cleanup, render, screen } from '@testing-library/react';
import { Breadcrumb } from './Breadcrumb';

afterEach(cleanup);

describe('Breadcrumb', () => {
  it('relie les étapes sauf la dernière', () => {
    render(
      <Breadcrumb
        items={[
          { label: 'Accueil', href: '/' },
          { label: 'Catégories', href: '/categories' },
          { label: 'Cannes' },
        ]}
      />,
    );

    expect(
      screen.getByRole('navigation', { name: "Fil d'Ariane" }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Accueil' })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.getByRole('link', { name: 'Catégories' })).toHaveAttribute(
      'href',
      '/categories',
    );
    expect(screen.queryByRole('link', { name: 'Cannes' })).toBeNull();
  });

  it('marque la page courante', () => {
    render(
      <Breadcrumb items={[{ label: 'Accueil', href: '/' }, { label: 'Contact' }]} />,
    );
    expect(screen.getByText('Contact')).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});
