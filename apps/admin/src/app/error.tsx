'use client';

import { Button } from '@la-sirene/ui/button';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-8 text-center">
      <h1 className="text-title font-semibold">Une erreur est survenue</h1>
      <Button onClick={reset}>Réessayer</Button>
    </main>
  );
}
