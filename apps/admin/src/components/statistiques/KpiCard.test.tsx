import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { formatPrice } from '../../lib/money';
import { KpiCard } from './KpiCard';

afterEach(cleanup);

describe('KpiCard', () => {
  it('formate un montant avec la fonction de l’admin', () => {
    render(
      <KpiCard
        kpi={{ label: 'Ventes', value: '108.000', kind: 'money' }}
      />,
    );
    expect(screen.getByText('Ventes')).toBeInTheDocument();
    expect(screen.getByText(formatPrice('108.000'))).toBeInTheDocument();
  });

  it('formate les nombres et les pourcentages', () => {
    const { rerender } = render(
      <KpiCard kpi={{ label: 'Commandes', value: '42', kind: 'count' }} />,
    );
    expect(screen.getByText('42')).toBeInTheDocument();

    rerender(
      <KpiCard kpi={{ label: 'Conversion', value: '12.5', kind: 'percent' }} />,
    );
    expect(screen.getByText('12,5 %')).toBeInTheDocument();
  });

  it('affiche une hausse en vert', () => {
    render(
      <KpiCard
        kpi={{
          label: 'Ventes',
          value: '108.000',
          kind: 'money',
          previous: '100.000',
        }}
      />,
    );
    const variation = screen.getByText('+8 %');
    expect(variation.parentElement).toHaveClass('text-stock-available');
    expect(
      screen.getByText('en hausse de 8 % par rapport à la période précédente'),
    ).toBeInTheDocument();
  });

  it('affiche une baisse en orange foncé', () => {
    render(
      <KpiCard
        kpi={{
          label: 'Ventes',
          value: '96.900',
          kind: 'money',
          previous: '100.000',
        }}
      />,
    );
    const variation = screen.getByText('−3,1 %');
    expect(variation.parentElement).toHaveClass('text-brand-orange-dark');
    expect(
      screen.getByText('en baisse de 3,1 % par rapport à la période précédente'),
    ).toBeInTheDocument();
  });

  it('affiche un signe égal quand rien ne bouge', () => {
    render(
      <KpiCard
        kpi={{
          label: 'Ventes',
          value: '100.000',
          kind: 'money',
          previous: '100.000',
        }}
      />,
    );
    expect(screen.getByText('=')).toBeInTheDocument();
    expect(
      screen.getByText('stable par rapport à la période précédente'),
    ).toBeInTheDocument();
  });

  it('masque la variation sans période précédente', () => {
    const { container } = render(
      <KpiCard kpi={{ label: 'Ventes', value: '100.000', kind: 'money' }} />,
    );
    expect(container.querySelector('.sr-only')).toBeNull();
  });

  it('affiche un squelette pendant le chargement', () => {
    render(
      <KpiCard
        loading
        kpi={{ label: 'Ventes', value: '100.000', kind: 'money' }}
      />,
    );
    expect(screen.getByRole('article')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Chargement…')).toBeInTheDocument();
    expect(screen.queryByText(formatPrice('100.000'))).toBeNull();
  });

  it('affiche l’aide facultative', () => {
    render(
      <KpiCard
        kpi={{
          label: 'Panier moyen',
          value: '85.000',
          kind: 'money',
          hint: 'Hors livraison',
        }}
      />,
    );
    expect(screen.getByText('Hors livraison')).toBeInTheDocument();
  });
});
