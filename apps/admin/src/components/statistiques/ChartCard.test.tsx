import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ChartCard } from './ChartCard';

afterEach(cleanup);

describe('ChartCard', () => {
  it('affiche le titre, le sous-titre et l’action', () => {
    render(
      <ChartCard
        title="Ventes"
        subtitle="30 derniers jours"
        action={<button type="button">Voir les données</button>}
      >
        <p>Graphique</p>
      </ChartCard>,
    );

    expect(
      screen.getByRole('heading', { name: 'Ventes', level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByText('30 derniers jours')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Voir les données' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Graphique')).toBeInTheDocument();
  });

  it('reste utilisable sans sous-titre ni action', () => {
    render(
      <ChartCard title="Stock bas">
        <p>Contenu</p>
      </ChartCard>,
    );
    expect(screen.getByText('Contenu')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
