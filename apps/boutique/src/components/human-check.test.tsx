import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useHumanCheck, type HumanFields } from './human-check';

let read: () => HumanFields;
function Probe() {
  const human = useHumanCheck();
  read = human.read;
  return <form>{human.field}</form>;
}

describe('useHumanCheck', () => {
  it('le champ piège est hors écran, masqué aux lecteurs d’écran et hors tabulation', () => {
    const { container } = render(<Probe />);
    const input = container.querySelector('input[name="website"]') as HTMLInputElement;
    expect(input.tabIndex).toBe(-1);
    expect(input.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(input.value).toBe('');
  });

  it('renvoie le champ piège et le temps passé', () => {
    vi.useFakeTimers();
    render(<Probe />);
    act(() => {
      vi.advanceTimersByTime(4200);
    });
    expect(read()).toEqual({ website: '', filledIn: 4200 });
    const input = document.querySelector('input[name="website"]') as HTMLInputElement;
    input.value = 'http://spam';
    expect(read().website).toBe('http://spam');
    vi.useRealTimers();
    expect(screen).toBeDefined();
  });
});
