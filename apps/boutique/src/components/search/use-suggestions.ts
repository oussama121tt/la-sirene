'use client';

import { useEffect, useState } from 'react';
import type { SuggestData } from '../../lib/api/types';
import { withSameOriginMedia } from '../../lib/media';

/** Deux caractères au minimum, 200 ms après la dernière frappe. */
export const MIN_CHARS = 2;
export const DELAY_MS = 200;

export type SuggestState =
  | { status: 'idle'; data: null }
  | { status: 'loading'; data: SuggestData | null }
  | { status: 'ready'; data: SuggestData }
  | { status: 'error'; data: null };

/**
 * Les suggestions d'une saisie. La requête précédente est annulée à chaque
 * frappe (AbortController) : seule la dernière réponse compte.
 */
export function useSuggestions(query: string): SuggestState {
  const [state, setState] = useState<SuggestState>({
    status: 'idle',
    data: null,
  });

  useEffect(() => {
    const text = query.trim();
    if (text.length < MIN_CHARS) {
      setState({ status: 'idle', data: null });
      return;
    }
    const controller = new AbortController();
    setState((current) => ({ status: 'loading', data: current.data }));
    const timer = setTimeout(async () => {
      try {
        // Relayé par next.config.ts : jamais directement vers l'API (étape 4.8).
        const response = await fetch(
          `/api/search/suggest?q=${encodeURIComponent(text)}`,
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error('suggestions indisponibles');
        const data = withSameOriginMedia(
          (await response.json()) as SuggestData,
        );
        if (!controller.signal.aborted) setState({ status: 'ready', data });
      } catch {
        if (!controller.signal.aborted)
          setState({ status: 'error', data: null });
      }
    }, DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return state;
}
