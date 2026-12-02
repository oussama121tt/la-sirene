'use client';

import { cn } from '@la-sirene/ui/cn';
import { useEffect, useRef, useState } from 'react';

export interface CartBadgeProps {
  count: number;
  /** Texte complet pour les lecteurs d'écran, fourni par le parent. */
  label: string;
  className?: string;
}

/** Pastille orange du panier ; rien à zéro, « 99+ » au-delà de 99. */
export function CartBadge({ count, label, className }: CartBadgeProps) {
  const [pop, setPop] = useState(false);
  const previous = useRef(count);

  useEffect(() => {
    if (previous.current === count) {
      return;
    }
    previous.current = count;
    setPop(true);
    const timer = window.setTimeout(() => setPop(false), 200);
    return () => window.clearTimeout(timer);
  }, [count]);

  if (count <= 0) {
    return null;
  }

  return (
    <span className={cn('inline-flex items-center', className)}>
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-orange-dark px-1 text-xs font-semibold leading-5 text-white transition-transform duration-200 ease-brand motion-reduce:transition-none',
          pop ? 'scale-110' : 'scale-100',
        )}
      >
        {count > 99 ? '99+' : count}
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
