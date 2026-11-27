import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * Faux tant que React n'a pas pris la main. Les boutons d'envoi restent
 * désactivés jusque-là, pour qu'un formulaire ne parte pas sans JavaScript.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
