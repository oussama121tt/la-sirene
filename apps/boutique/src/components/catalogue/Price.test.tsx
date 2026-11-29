import { cleanup, render, screen } from '@testing-library/react';
import { Price } from './Price';

afterEach(cleanup);

describe('Price', () => {
  it('affiche un prix simple', () => {
    render(<Price price="189.900" />);
    expect(screen.getByText('189,900 DT')).toBeInTheDocument();
  });

  it('annonce « À partir de » quand les prix diffèrent', () => {
    render(<Price price="189.900" priceMax="249.900" />);
    expect(screen.getByText('À partir de')).toBeInTheDocument();
    expect(screen.getByText('189,900 DT')).toBeInTheDocument();
  });

  it('ne l’annonce pas quand le prix maximum est identique', () => {
    render(<Price price="189.900" priceMax="189.900" />);
    expect(screen.queryByText('À partir de')).toBeNull();
  });

  it('barre l’ancien prix et affiche le badge de remise', () => {
    render(<Price price="189.900" compareAtPrice="219.000" />);
    const previous = screen.getByText('219,000 DT');
    expect(previous.tagName).toBe('S');
    expect(screen.getByText('−13 %')).toBeInTheDocument();
  });

  it('n’affiche pas de badge sans remise', () => {
    render(<Price price="189.900" compareAtPrice="190.000" />);
    expect(screen.queryByText(/−/)).toBeNull();
  });

  it('traite un prix barré vide comme absent', () => {
    const { container } = render(
      <Price price="189.900" priceMax="" compareAtPrice="" />,
    );
    expect(container.querySelector('s')).toBeNull();
    expect(screen.getByText('Prix : 189,900 DT')).toBeInTheDocument();
  });

  it('épelle le prix pour les lecteurs d’écran', () => {
    render(<Price price="189.900" compareAtPrice="219.000" />);
    expect(
      screen.getByText('Prix : 189,900 DT, au lieu de 219,000 DT'),
    ).toBeInTheDocument();
  });
});
