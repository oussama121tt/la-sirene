import '@testing-library/jest-dom/vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { OrderDetailHeader } from './OrderDetailHeader';

afterEach(cleanup);

const BASE = {
  number: 'LS-2026-0042',
  createdAt: '2026-12-02T09:00:00Z',
  paymentStatus: 'UNPAID' as const,
};

describe('OrderDetailHeader', () => {
  it('affiche le numéro, la date et les pastilles', () => {
    render(
      <OrderDetailHeader
        {...BASE}
        status="PENDING"
        onAction={() => undefined}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Commande LS-2026-0042' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Créée le 2 décembre 2026 à 10:00'),
    ).toBeInTheDocument();
    expect(screen.getByText('En attente de confirmation')).toBeInTheDocument();
    expect(screen.getByText('Non payée')).toBeInTheDocument();
  });

  it('propose les actions autorisées, la principale en plein', () => {
    const onAction = vi.fn();
    render(
      <OrderDetailHeader
        {...BASE}
        status="PENDING"
        onAction={onAction}
      />,
    );

    const confirm = screen.getByRole('button', { name: 'Confirmer' });
    const cancel = screen.getByRole('button', { name: 'Annuler' });
    expect(confirm).toHaveClass('bg-brand-navy');
    expect(cancel).toHaveClass('border-brand-orange-dark');

    fireEvent.click(confirm);
    expect(onAction).toHaveBeenCalledWith('CONFIRMED');
    fireEvent.click(cancel);
    expect(onAction).toHaveBeenLastCalledWith('CANCELLED');
  });

  it('n’affiche plus d’action après un retour', () => {
    render(
      <OrderDetailHeader
        {...BASE}
        status="RETURNED"
        onAction={() => undefined}
      />,
    );

    expect(screen.queryByRole('button')).toBeNull();
  });
});
