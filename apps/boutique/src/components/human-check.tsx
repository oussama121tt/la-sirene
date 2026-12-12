'use client';

// Anti-spam sans service tiers : un champ piège (invisible, hors écran) et le
// temps passé sur le formulaire. L'API refuse un envoi dont le champ est
// rempli ou trop rapide. Même règle pour tous les formulaires publics.
import { useCallback, useEffect, useRef, type ReactNode } from 'react';

export interface HumanFields {
  website: string;
  filledIn: number;
}

export function useHumanCheck(): {
  field: ReactNode;
  read: () => HumanFields;
} {
  const input = useRef<HTMLInputElement>(null);
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  const read = useCallback(
    (): HumanFields => ({
      website: input.current?.value ?? '',
      filledIn: startedAt.current ? Date.now() - startedAt.current : 0,
    }),
    [],
  );

  const field = (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -left-[9999px] size-px overflow-hidden"
    >
      <input
        ref={input}
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        defaultValue=""
      />
    </div>
  );
  return { field, read };
}
