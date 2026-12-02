'use client';

import { useState } from 'react';

export interface CheckOption {
  value: string;
  label: string;
  count: number;
}

const VISIBLE = 6;

/**
 * Cases à cocher avec le nombre de produits. Les choix à zéro sont masqués
 * sauf s'ils sont cochés ; au-delà de six, « Voir plus ».
 */
export function CheckList({
  legend,
  options,
  selected,
  onToggle,
}: {
  legend: string;
  options: CheckOption[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  // Un choix coché reste affiché même s'il n'a plus de produit.
  const known = new Set(options.map((option) => option.value));
  const all = [
    ...options.filter(
      (option) => option.count > 0 || selected.includes(option.value),
    ),
    ...selected
      .filter((value) => !known.has(value))
      .map((value) => ({ value, label: value, count: 0 })),
  ];
  const visible = expanded
    ? all
    : all.filter(
        (option, index) => index < VISIBLE || selected.includes(option.value),
      );
  const hidden = all.length - visible.length;

  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{legend}</legend>
      <ul>
        {visible.map((option) => (
          <li key={option.value}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={selected.includes(option.value)}
                onChange={() => onToggle(option.value)}
                className="size-5 shrink-0 accent-brand-navy"
              />
              <span className="min-w-0 wrap-anywhere">
                {option.label}{' '}
                <span className="text-stock-order">({option.count})</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {(hidden > 0 || expanded) && all.length > VISIBLE && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          className="min-h-11 font-semibold text-brand-teal focus-visible:ring-2 focus-visible:ring-brand-teal"
        >
          {expanded ? 'Voir moins' : `Voir plus (${hidden})`}
        </button>
      )}
    </fieldset>
  );
}
