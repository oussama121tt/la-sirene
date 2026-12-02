import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdjustForm, parseQuantity } from './adjust-sheet';

const adjust = vi.hoisted(() => vi.fn());
vi.mock('../../lib/stock', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/stock')>()),
  stockApi: { adjust },
}));

const target = { variantId: 'v1', name: 'Canne · 4,20 m', stock: 2 };
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('Corriger le stock', () => {
  beforeEach(() => {
    adjust.mockReset();
    adjust.mockResolvedValue({
      articles: 1,
      lines: [{ variantId: 'v1', stockBefore: 2, stockAfter: 5 }],
    });
  });
  afterEach(cleanup);

  it('n’a plus qu’un champ : le stock réel', () => {
    render(<AdjustForm target={target} onDone={() => {}} />);
    expect(screen.getByLabelText('Stock réel')).toBeTruthy();
    expect(screen.queryByText('J’ai compté')).toBeNull();
    expect(screen.queryByText('Ajouter / retirer')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.getByText('Stock actuel : 2')).toBeTruthy();
  });

  it('montre l’aperçu de l’écart et envoie la quantité comptée', async () => {
    const onDone = vi.fn();
    render(<AdjustForm target={target} onDone={onDone} />);
    type('Stock réel', '5');
    expect(screen.getByText('2 → 5 (+3)')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'Enregistrer la correction' }),
    );
    await vi.waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(adjust.mock.calls[0][1]).toEqual({
      variantId: 'v1',
      motif: 'INVENTORY',
      counted: 5,
      note: undefined,
    });
    expect(onDone).toHaveBeenCalledWith('Stock corrigé : 2 → 5.');
  });

  it('demande une confirmation au-delà de 10 d’écart', async () => {
    render(<AdjustForm target={target} onDone={() => {}} />);
    type('Stock réel', '40');
    const save = screen.getByRole('button', {
      name: 'Enregistrer la correction',
    });
    fireEvent.click(save);
    expect(adjust).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toContain('Écart important');
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmer la correction' }),
    );
    await vi.waitFor(() => expect(adjust).toHaveBeenCalledTimes(1));
    expect(adjust.mock.calls[0][1].counted).toBe(40);
  });

  it('refuse un nombre invalide sans rien envoyer', () => {
    render(<AdjustForm target={target} onDone={() => {}} />);
    type('Stock réel', '-1');
    fireEvent.click(
      screen.getByRole('button', { name: 'Enregistrer la correction' }),
    );
    expect(adjust).not.toHaveBeenCalled();
    expect(screen.getByText(/Saisissez un nombre entier/)).toBeTruthy();
    expect(parseQuantity('0')).toBe(0);
    expect(parseQuantity('1,5')).toBeNull();
  });
});
