'use client';

import { Button } from '@la-sirene/ui/button';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="space-y-4 text-center">
      <h1 className="text-title font-semibold">Une erreur est survenue</h1>
      <Button onClick={reset}>Réessayer</Button>
    </div>
  );
}
