import '@testing-library/jest-dom/vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { GovernorateTable } from './GovernorateTable';
import type { RankedItem } from './types';

afterEach(cleanup);

const ITEMS: RankedItem[] = [
  { label: 'Tunis', value: '1000.000', quantity: 10 },
  { label: 'Sfax', value: '500.000', quantity: 20 },
  { label: 'Sousse', value: '250.000', quantity: 5 },
];

const labels = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getByRole('rowheader').textContent);

describe('GovernorateTable', () => {
  it('trie par montant décroissant par défaut', () => {
    render(<GovernorateTable items={ITEMS} />);

    expect(labels()).toEqual(['Tunis', 'Sfax', 'Sousse']);
    expect(
      screen.getByRole('columnheader', { name: 'Montant' }),
    ).toHaveAttribute('aria-sort', 'descending');
    expect(
      screen.getByRole('columnheader', { name: 'Commandes' }),
    ).toHaveAttribute('aria-sort', 'none');
  });

  it('trie par nombre de commandes puis inverse le sens', () => {
    render(<GovernorateTable items={ITEMS} />);
    const orders = screen.getByRole('columnheader', { name: 'Commandes' });

    fireEvent.click(within(orders).getByRole('button'));

    expect(labels()).toEqual(['Sfax', 'Tunis', 'Sousse']);
    expect(orders).toHaveAttribute('aria-sort', 'descending');

    fireEvent.click(within(orders).getByRole('button'));
    expect(labels()).toEqual(['Sousse', 'Tunis', 'Sfax']);
    expect(orders).toHaveAttribute('aria-sort', 'ascending');
  });

  it('trace une barre proportionnelle dans chaque ligne', () => {
    const { container } = render(<GovernorateTable items={ITEMS} />);
    const bars = container.querySelectorAll<HTMLElement>('span[style*="width"]');
    expect(bars[0].style.width).toBe('100%');
    expect(bars[1].style.width).toBe('50%');
    expect(bars[2].style.width).toBe('25%');
  });

  it('affiche un état vide', () => {
    render(<GovernorateTable items={[]} />);
    expect(
      screen.getByText('Aucune vente par gouvernorat'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });
});
