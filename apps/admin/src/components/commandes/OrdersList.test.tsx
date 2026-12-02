import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { OrdersList } from './OrdersList';
import type { AdminOrderListItem } from './types';

afterEach(cleanup);

const ORDERS: AdminOrderListItem[] = [
  {
    id: 'o1',
    number: 'LS-2026-0001',
    createdAt: '2026-12-02T09:00:00Z',
    customerName: 'Amira Ben Salah',
    phone: '22345678',
    governorate: 'Tunis',
    itemCount: 2,
    total: '12500.000',
    status: 'PENDING',
    paymentStatus: 'UNPAID',
  },
  {
    id: 'o2',
    number: 'LS-2026-0002',
    createdAt: '2026-12-01T09:00:00Z',
    customerName: 'Karim Trabelsi',
    phone: '98765432',
    governorate: 'Sfax',
    itemCount: 1,
    total: '8900.000',
    status: 'SHIPPED',
    paymentStatus: 'PAID',
  },
];

describe('OrdersList', () => {
  it('affiche les commandes en cartes et en tableau', () => {
    render(<OrdersList orders={ORDERS} />);

    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getAllByText('LS-2026-0001')).toHaveLength(2);
    expect(screen.getAllByText(/12 500,000 DT/)).toHaveLength(2);
    expect(screen.getAllByText('Amira Ben Salah')).toHaveLength(2);
  });

  it('ne pose qu’un lien par ligne', () => {
    render(<OrdersList orders={ORDERS} />);

    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('link')).toHaveLength(2);

    const cards = document.querySelector('ul');
    expect(cards).not.toBeNull();
    expect(within(cards as HTMLElement).getAllByRole('link')).toHaveLength(2);
  });

  it('construit l’adresse de chaque commande', () => {
    render(
      <OrdersList
        orders={ORDERS}
        hrefFor={(order) => `/commandes/${order.id}/detail`}
      />,
    );

    expect(
      screen.getAllByRole('link', { name: /Commande LS-2026-0001/ })[0],
    ).toHaveAttribute('href', '/commandes/o1/detail');
  });

  it('affiche un état vide', () => {
    render(<OrdersList orders={[]} />);
    expect(
      screen.getByText('Aucune commande ne correspond à ces filtres'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });
});
