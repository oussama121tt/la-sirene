import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OrderControls } from './order-controls';

afterEach(cleanup);

describe('OrderControls', () => {
  it('nomme les flèches par l’élément et montre sa position', () => {
    const onMove = vi.fn();
    render(
      <OrderControls name="Egging" position={2} count={4} onMove={onMove} />,
    );
    expect(
      screen.getByRole('img', { name: 'Position 2 sur 4' }).textContent,
    ).toBe('2');
    const up = screen.getByRole('button', { name: 'Monter Egging' });
    const down = screen.getByRole('button', { name: 'Descendre Egging' });
    expect(up.getAttribute('title')).toBe('Monter Egging');
    expect(down.getAttribute('title')).toBe('Descendre Egging');
    fireEvent.click(up);
    fireEvent.click(down);
    expect(onMove.mock.calls).toEqual([[-1], [1]]);
  });

  it('désactive la flèche inutile aux extrémités', () => {
    const { rerender } = render(
      <OrderControls name="A" position={1} count={3} onMove={() => {}} />,
    );
    expect(
      (screen.getByRole('button', { name: 'Monter A' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    rerender(
      <OrderControls name="A" position={3} count={3} onMove={() => {}} />,
    );
    expect(
      (screen.getByRole('button', { name: 'Descendre A' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
});
