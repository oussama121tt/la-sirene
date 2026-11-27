import type { ReactNode } from 'react';

export const CONTROL =
  'min-h-11 w-full min-w-0 rounded-ui border border-ink/60 bg-white px-3 text-base aria-invalid:border-brand-orange-dark disabled:opacity-60';

export type Errors = Record<string, string>;

export interface ControlProps {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby': string;
}

/** Un champ avec son libellé, son aide et son erreur en dessous. */
export function Field({
  name,
  id = `field-${name}`,
  label,
  errors,
  hint,
  children,
}: {
  name: string;
  id?: string;
  label: string;
  errors: Errors;
  hint?: string;
  children: (props: ControlProps) => ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      {children({
        id,
        'aria-invalid': Boolean(errors[name]),
        'aria-describedby': `${id}-info`,
      })}
      <p id={`${id}-info`} className="text-sm">
        {errors[name] ? (
          <span className="text-brand-orange-dark">{errors[name]}</span>
        ) : (
          <span className="text-stock-order">{hint}</span>
        )}
      </p>
    </div>
  );
}
