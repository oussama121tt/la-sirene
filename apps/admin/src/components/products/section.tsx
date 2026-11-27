'use client';

import { cn } from '@la-sirene/ui/cn';
import type { ReactNode } from 'react';
import type { Section } from '../../lib/product-form';

/** Accordéon sur mobile ; toujours ouverte à partir de 1024 px. */
export function FicheSection({
  id,
  title,
  desktop,
  open,
  onToggle,
  children,
}: {
  id: Section;
  title: string;
  desktop: boolean;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const shown = desktop || open;
  return (
    <section
      id={`section-${id}`}
      tabIndex={-1}
      aria-labelledby={`title-${id}`}
      // La barre d'enregistrement ne cache pas ce vers quoi on défile.
      className="min-w-0 scroll-mt-2 scroll-mb-28 rounded-ui border border-line bg-white"
    >
      <h2 id={`title-${id}`} className="text-heading font-semibold">
        {desktop ? (
          <span className="block px-3 pt-3 text-brand-navy">{title}</span>
        ) : (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={`content-${id}`}
            onClick={onToggle}
            className="flex min-h-12 w-full items-center justify-between gap-3 px-3 text-left text-brand-navy"
          >
            {title}
            <span
              aria-hidden="true"
              className={cn('transition-transform', open && 'rotate-180')}
            >
              ▾
            </span>
          </button>
        )}
      </h2>
      {/* Reste dans la page quand elle est fermée : rien n'est perdu. */}
      <div
        id={`content-${id}`}
        hidden={!shown}
        className={cn('min-w-0 p-3', !desktop && open && 'animate-reveal')}
      >
        {children}
      </div>
    </section>
  );
}
