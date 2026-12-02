import { cleanup, render, screen } from '@testing-library/react';
import { LoginRequired } from './LoginRequired';

afterEach(cleanup);

describe('LoginRequired', () => {
  it('propose la connexion en conservant la page demandée', () => {
    render(<LoginRequired nextHref="/compte/commandes?page=2" />);

    expect(
      screen.getByRole('heading', {
        name: 'Connectez-vous pour voir vos commandes',
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute(
      'href',
      '/connexion?suite=%2Fcompte%2Fcommandes%3Fpage%3D2',
    );
  });
});
