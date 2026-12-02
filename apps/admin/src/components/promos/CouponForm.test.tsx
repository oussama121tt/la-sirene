import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CouponForm } from './CouponForm';
import type { CouponFormValues } from './CouponForm';

afterEach(cleanup);

describe('CouponForm', () => {
  it('refuse un code vide', async () => {
    const onSave = vi.fn();
    render(<CouponForm onSave={onSave} />);

    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le code' }));

    expect(await screen.findByText('Le code est requis.')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('refuse un pourcentage hors bornes', async () => {
    const onSave = vi.fn();
    render(<CouponForm onSave={onSave} />);

    fireEvent.change(screen.getByLabelText('Code'), { target: { value: 'SAINT15' } });
    fireEvent.change(screen.getByLabelText('Valeur'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le code' }));

    expect(await screen.findByText('Le pourcentage doit être compris entre 1 et 100.')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('enregistre un code valide', async () => {
    const onSave = vi.fn(async (_values: CouponFormValues) => ({ ok: true as const }));
    render(<CouponForm onSave={onSave} />);

    fireEvent.change(screen.getByLabelText('Code'), { target: { value: 'saint15' } });
    fireEvent.change(screen.getByLabelText('Valeur'), { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le code' }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'SAINT15',
        kind: 'PERCENT',
        value: '15',
      }),
    );
  });
});
