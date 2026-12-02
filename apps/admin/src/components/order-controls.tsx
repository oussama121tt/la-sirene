'use client';

import { Button } from '@la-sirene/ui/button';

/**
 * Position visible (1, 2, 3…) et flèches pour monter ou descendre un élément,
 * nommées par l'élément : « Monter Egging », « Descendre Egging ».
 */
export function OrderControls({
  name,
  position,
  count,
  onMove,
}: {
  name: string;
  /** À partir de 1. */
  position: number;
  count: number;
  onMove: (step: -1 | 1) => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <span
        role="img"
        aria-label={`Position ${position} sur ${count}`}
        title={`Position ${position} sur ${count}`}
        className="min-w-6 text-center text-sm font-semibold text-stock-order"
      >
        {position}
      </span>
      <Button
        variant="secondary"
        className="px-2"
        aria-label={`Monter ${name}`}
        title={`Monter ${name}`}
        disabled={position === 1}
        onClick={() => onMove(-1)}
      >
        <span aria-hidden="true">↑</span>
      </Button>
      <Button
        variant="secondary"
        className="px-2"
        aria-label={`Descendre ${name}`}
        title={`Descendre ${name}`}
        disabled={position === count}
        onClick={() => onMove(1)}
      >
        <span aria-hidden="true">↓</span>
      </Button>
    </div>
  );
}

/** La phrase au-dessus d'une liste que l'on peut réordonner. */
export function OrderHint({ children }: { children: string }) {
  return <p className="text-sm text-stock-order">{children}</p>;
}
