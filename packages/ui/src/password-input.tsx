'use client';

import { useState, type ComponentProps } from 'react';
import { cn } from './cn';
import { Input } from './input';

export type PasswordInputProps = Omit<
  ComponentProps<'input'>,
  'type' | 'id'
> & {
  id: string;
  label: string;
};

// Les deux icônes sont superposées : seule leur opacité change.
const ICON =
  'absolute size-6 fill-none stroke-current stroke-2 transition-opacity duration-150 motion-reduce:transition-none';

export function PasswordInput({
  id,
  label,
  className,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const labelId = `${id}-label`;

  return (
    <div className="space-y-1">
      <label id={labelId} htmlFor={id} className="block font-semibold">
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? 'text' : 'password'}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          // Marge à droite : le texte ne passe pas sous l'icône.
          className={cn('pr-12', className)}
          {...props}
        />
        <button
          type="button"
          // Libellé fixe : c'est aria-pressed qui indique l'état.
          aria-label="Afficher le mot de passe"
          aria-pressed={visible}
          aria-controls={id}
          // Distingue les champs quand une page en a plusieurs.
          aria-describedby={labelId}
          onClick={() => setVisible((value) => !value)}
          className="absolute top-1/2 right-0 flex size-11 -translate-y-1/2 items-center justify-center rounded-ui text-brand-navy focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-brand-teal"
        >
          {/* Œil : mot de passe masqué. */}
          <svg
            aria-hidden="true"
            data-icon="eye"
            viewBox="0 0 24 24"
            className={cn(ICON, visible ? 'opacity-0' : 'opacity-100')}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          {/* Œil barré : mot de passe visible. */}
          <svg
            aria-hidden="true"
            data-icon="eye-off"
            viewBox="0 0 24 24"
            className={cn(ICON, visible ? 'opacity-100' : 'opacity-0')}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10.6 5.1A10.9 10.9 0 0 1 12 5c6.4 0 10 7 10 7a18 18 0 0 1-3 3.9M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c2 0 3.8-.7 5.3-1.7M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" />
          </svg>
        </button>
      </div>
    </div>
  );
}
