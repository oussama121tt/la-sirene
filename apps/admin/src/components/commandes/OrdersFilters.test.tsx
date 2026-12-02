import '@testing-library/jest-dom/vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { OrdersFilters, type OrdersFilterValue } from './OrdersFilters';

afterEach(cleanup);

const VALUE: OrdersFilterValue = {
  search: '',
  status: 'ALL',
  period: 'all',
  governorate: '',
};

const COUNTS = {
  PENDING: 3,
  CONFIRMED: 2,
  SHIPPED: 1,
};

describe('OrdersFilters', () => {
  it('transmet la recherche et le statut choisi', () => {
    const onChange = vi.fn();
    render(
      <OrdersFilters
        value={VALUE}
        onChange={onChange}
        counts={COUNTS}
        governorates={['Tunis', 'Sfax']}
      />,
    );

    fireEvent.change(screen.getByLabelText('Rechercher'), {
      target: { value: 'LS-42' },
    });
    expect(onChange).toHaveBeenCalledWith({ search: 'LS-42' });

    fireEvent.click(
      screen.getByRole('button', { name: 'Expédiée(1)' }),
    );
    expect(onChange).toHaveBeenCalledWith({ status: 'SHIPPED' });
  });

  it('affiche les compteurs fournis en props', () => {
    render(
      <OrdersFilters
        value={VALUE}
        onChange={() => undefined}
        counts={COUNTS}
        governorates={[]}
      />,
    );

    expect(
      screen.getByRole('button', { name: 'En attente de confirmation(3)' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Toutes(6)' }),
    ).toBeInTheDocument();
  });

  it('ouvre le panneau des filtres sur téléphone', () => {
    render(
      <OrdersFilters
        value={VALUE}
        onChange={() => undefined}
        counts={COUNTS}
        governorates={['Tunis']}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Filtres' }));

    const dialog = screen.getByRole('dialog', {
      name: 'Filtres des commandes',
    });
    expect(within(dialog).getByLabelText('Période')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Gouvernorat')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Fermer' }));
    expect(
      screen.queryByRole('dialog', { name: 'Filtres des commandes' }),
    ).toBeNull();
  });
});
