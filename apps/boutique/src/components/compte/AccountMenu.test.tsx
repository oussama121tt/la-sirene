import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AccountMenu } from './AccountMenu';
import type { CustomerProfile } from './types';

afterEach(cleanup);

const PROFILE: CustomerProfile = {
  fullName: 'Amira Ben Salah',
  phone: '22345678',
  email: 'amira@example.tn',
};

describe('AccountMenu', () => {
  it('salue par le prénom et masque le téléphone', () => {
    render(<AccountMenu profile={PROFILE} onLogout={vi.fn()} />);
    expect(
      screen.getByRole('heading', { name: 'Bonjour Amira' }),
    ).toBeInTheDocument();
    expect(screen.getByText('+216 •• ••• 678')).toBeInTheDocument();
  });

  it('reste sobre quand le nom est absent', () => {
    render(
      <AccountMenu profile={{ ...PROFILE, fullName: '' }} onLogout={vi.fn()} />,
    );
    expect(
      screen.getByRole('heading', { name: 'Bonjour' }),
    ).toBeInTheDocument();
  });

  it('affiche l’e-mail quand le téléphone est absent', () => {
    render(
      <AccountMenu profile={{ ...PROFILE, phone: null }} onLogout={vi.fn()} />,
    );
    expect(screen.getByText('amira@example.tn')).toBeInTheDocument();
  });

  it('liste les liens de l’espace client', () => {
    render(<AccountMenu profile={PROFILE} onLogout={vi.fn()} />);
    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Mes commandes',
      'Mes adresses',
      'Mes envies',
      'Mes informations',
      'Livraison et paiement',
      'Contact',
      'Données personnelles',
    ]);
    expect(links[0]).toHaveAttribute('href', '/compte/commandes');
  });

  it('marque la page active', () => {
    render(
      <AccountMenu
        profile={PROFILE}
        activeHref="/compte/adresses"
        onLogout={vi.fn()}
      />,
    );
    expect(
      screen.getByRole('link', { name: 'Mes adresses' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      screen.getByRole('link', { name: 'Mes commandes' }),
    ).not.toHaveAttribute('aria-current');
  });

  it('déconnecte sur demande', () => {
    const onLogout = vi.fn();
    render(<AccountMenu profile={PROFILE} onLogout={onLogout} />);
    fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});
