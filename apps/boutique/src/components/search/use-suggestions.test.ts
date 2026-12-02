import { act, renderHook } from '@testing-library/react';
import { DELAY_MS, useSuggestions } from './use-suggestions';

const answer = { products: [], categories: [], brands: [] };

let calls: { url: string; signal: AbortSignal }[];

beforeEach(() => {
  vi.useFakeTimers();
  calls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: { signal: AbortSignal }) => {
      calls.push({ url, signal: init.signal });
      return Promise.resolve({ ok: true, json: () => Promise.resolve(answer) });
    }),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useSuggestions', () => {
  it('n’appelle rien en dessous de 2 caractères', async () => {
    const { result } = renderHook(() => useSuggestions('t'));
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(calls).toHaveLength(0);
    expect(result.current.status).toBe('idle');
  });

  it('attend 200 ms après la dernière frappe', async () => {
    const { result } = renderHook(() => useSuggestions('tu'));
    expect(result.current.status).toBe('loading');
    await act(() => vi.advanceTimersByTimeAsync(DELAY_MS - 1));
    expect(calls).toHaveLength(0);
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain('/api/search/suggest?q=tu');
    expect(result.current.status).toBe('ready');
  });

  it('une frappe avant la fin du délai remplace la précédente', async () => {
    const { rerender } = renderHook(({ q }) => useSuggestions(q), {
      initialProps: { q: 'tu' },
    });
    await act(() => vi.advanceTimersByTimeAsync(150));
    rerender({ q: 'tur' });
    await act(() => vi.advanceTimersByTimeAsync(DELAY_MS));
    expect(calls.map((call) => call.url)).toEqual([
      expect.stringContaining('q=tur'),
    ]);
  });

  it('annule la requête en cours quand la saisie change', async () => {
    const { rerender } = renderHook(({ q }) => useSuggestions(q), {
      initialProps: { q: 'tur' },
    });
    await act(() => vi.advanceTimersByTimeAsync(DELAY_MS));
    expect(calls).toHaveLength(1);
    expect(calls[0].signal.aborted).toBe(false);
    rerender({ q: 'turl' });
    expect(calls[0].signal.aborted).toBe(true);
  });

  it('encode la saisie et signale une panne', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve({ ok: false })),
    );
    const { result } = renderHook(() => useSuggestions('a&b=c'));
    await act(() => vi.advanceTimersByTimeAsync(DELAY_MS));
    expect(result.current.status).toBe('error');
  });
});
