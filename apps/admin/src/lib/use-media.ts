import { useSyncExternalStore } from 'react';

/** Vrai à partir de 1024 px (le « lg » de Tailwind). */
export function useIsDesktop(): boolean {
  const query = '(min-width: 1024px)';
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia?.(query);
      media?.addEventListener('change', notify);
      return () => media?.removeEventListener('change', notify);
    },
    () => window.matchMedia?.(query).matches ?? false,
    () => false,
  );
}
