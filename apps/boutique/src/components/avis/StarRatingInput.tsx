'use client';

import { cn } from '@la-sirene/ui/cn';
import { useId, useRef, useState, type KeyboardEvent } from 'react';

export interface StarRatingInputProps {
  value: number | null;
  onChange: (value: number) => void;
  error?: string;
  label?: string;
  className?: string;
}

const NAVIGATION_KEYS = [
  'ArrowRight',
  'ArrowDown',
  'ArrowLeft',
  'ArrowUp',
  'Home',
  'End',
];

const STAR_PATH =
  'M12 2.5l2.9 6.1 6.6.9-4.8 4.7 1.2 6.6L12 17.6 6.1 20.8l1.2-6.6L2.5 9.5l6.6-.9z';

/** Choix de la note : radios accessibles au clavier, survol en aperçu. */
export function StarRatingInput({
  value,
  onChange,
  error,
  label = 'Votre note',
  className,
}: StarRatingInputProps) {
  const labelId = useId();
  const errorId = useId();
  const [hover, setHover] = useState<number | null>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const preview = hover ?? value ?? 0;

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, number: number) {
    if (!NAVIGATION_KEYS.includes(event.key)) {
      return;
    }
    event.preventDefault();
    let next = number;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      next = number === 5 ? 1 : number + 1;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      next = number === 1 ? 5 : number - 1;
    } else if (event.key === 'Home') {
      next = 1;
    } else {
      next = 5;
    }
    onChange(next);
    buttons.current[next - 1]?.focus();
  }

  return (
    <div className={cn('space-y-1', className)}>
      <p id={labelId} className="text-sm font-semibold text-ink">
        {label}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="flex gap-1"
      >
        {[1, 2, 3, 4, 5].map((number) => {
          const checked = value === number;
          const active = preview >= number;

          return (
            <button
              key={number}
              ref={(node) => {
                buttons.current[number - 1] = node;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={`${number} étoile${number > 1 ? 's' : ''}`}
              tabIndex={
                checked || (value === null && number === 1) ? 0 : -1
              }
              onClick={() => onChange(number)}
              onMouseEnter={() => setHover(number)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(number)}
              onBlur={() => setHover(null)}
              onKeyDown={(event) => onKeyDown(event, number)}
              className="flex size-11 items-center justify-center rounded-ui transition-transform duration-150 ease-brand active:scale-95 focus-visible:ring-2 focus-visible:ring-brand-teal motion-reduce:transition-none"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7">
                <path
                  d={STAR_PATH}
                  className="fill-none stroke-line"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                {active && (
                  <path
                    d={STAR_PATH}
                    className="fill-brand-orange stroke-brand-orange"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                )}
              </svg>
            </button>
          );
        })}
      </div>
      {error && (
        <p id={errorId} className="text-sm font-medium text-brand-orange-dark">
          {error}
        </p>
      )}
    </div>
  );
}
