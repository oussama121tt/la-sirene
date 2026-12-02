'use client';

import { Button } from '@la-sirene/ui/button';

/** Écran d'erreur d'une page de données : le catalogue ne répond pas. */
export function DataError({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="space-y-4 text-center">
      <h1 className="text-title font-semibold text-brand-navy">
        Le catalogue est momentanément indisponible
      </h1>
      <p className="text-stock-order">Réessayez dans quelques instants.</p>
      <Button onClick={reset}>Réessayer</Button>
    </div>
  );
}
