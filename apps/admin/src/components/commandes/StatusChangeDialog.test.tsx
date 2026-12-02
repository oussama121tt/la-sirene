import '@testing-library/jest-dom/vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { StatusChangeDialog } from './StatusChangeDialog';

afterEach(cleanup);

const BASE = {
  open: true,
  orderNumber: 'LS-2026-0042',
  to: 'CANCELLED' as const,
  onCancel: () => undefined,
  onConfirm: () => undefined,
};

describe('StatusChangeDialog', () => {
  it('demande un motif avant de conférer un retour', () => {
    render(<StatusChangeDialog {...BASE} />);

    expect(
      screen.getByText('Confirmer le changement'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Commande LS-2026-0042 : passer à « Annulée » ?'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    expect(screen.getByText('Choisissez un motif.')).toBeInTheDocument();
  });

  it('accepte un motif sans précision supplémentaire', () => {
    const onConfirm = vi.fn();
    render(
      <StatusChangeDialog
        open
        orderNumber="LS-2026-0042"
        to="CANCELLED"
        onCancel={() => undefined}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.change(screen.getByLabelText('Motif'), {
      target: { value: 'out_of_stock' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer' }));

    expect(onConfirm).toHaveBeenCalledWith({
      reason: 'out_of_stock',
      restock: true,
    });
  });

  it('exige la précision pour le motif « Autre »', () => {
    const onConfirm = vi.fn();
    render(
      <StatusChangeDialog
        open
        orderNumber="LS-2026-0042"
        to="RETURNED"
        onCancel={() => undefined}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.change(screen.getByLabelText('Motif'), {
      target: { value: 'other' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer' }));

    expect(
      screen.getByText('Précisez le motif.'),
    ).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('confirme sans motif quand l’action n’est pas destructrice', () => {
    const onConfirm = vi.fn();
    render(
      <StatusChangeDialog
        open
        orderNumber="LS-2026-0042"
        to="CONFIRMED"
        onCancel={() => undefined}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.queryByLabelText('Motif')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer' }));

    expect(onConfirm).toHaveBeenCalledWith({});
  });

  it('ferme sans confirmer', () => {
    const onCancel = vi.fn();
    render(
      <StatusChangeDialog
        open
        orderNumber="LS-2026-0042"
        to="CONFIRMED"
        onCancel={onCancel}
        onConfirm={() => undefined}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
