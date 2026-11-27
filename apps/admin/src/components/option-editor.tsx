'use client';

import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { useState } from 'react';
import { Field, type Errors } from './field';

export interface DraftOption {
  /** Présent pour une option déjà enregistrée. */
  id?: string;
  label: string;
}

/** Options d'une liste : étiquettes à ajouter, renommer, ordonner, retirer. */
export function OptionEditor({
  options,
  onChange,
  errors,
}: {
  options: DraftOption[];
  onChange: (options: DraftOption[]) => void;
  errors: Errors;
}) {
  const [draft, setDraft] = useState('');

  function add() {
    const label = draft.trim();
    if (label) {
      onChange([...options, { label }]);
      setDraft('');
    }
  }

  function move(from: number, to: number) {
    const next = [...options];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  }

  return (
    <fieldset className="space-y-2">
      <legend className="font-semibold">Options</legend>
      <ul className="space-y-2">
        {options.map((option, index) => (
          <li
            // L'ordre change : la clé suit l'option, pas sa place.
            key={option.id ?? `new-${option.label}`}
            aria-label={`Option ${option.label}`}
            className="flex items-center gap-1"
          >
            <Input
              aria-label={`Nom de l’option ${index + 1}`}
              className="min-w-0 flex-1 rounded-full"
              value={option.label}
              maxLength={60}
              onChange={(event) =>
                onChange(
                  options.map((entry, i) =>
                    i === index
                      ? { ...entry, label: event.target.value }
                      : entry,
                  ),
                )
              }
            />
            <Button
              variant="ghost"
              className="px-0"
              aria-label={`Monter l’option ${option.label}`}
              disabled={index === 0}
              onClick={() => move(index, index - 1)}
            >
              <span aria-hidden="true">↑</span>
            </Button>
            <Button
              variant="ghost"
              className="px-0"
              aria-label={`Descendre l’option ${option.label}`}
              disabled={index === options.length - 1}
              onClick={() => move(index, index + 1)}
            >
              <span aria-hidden="true">↓</span>
            </Button>
            <Button
              variant="destructive"
              // Zone touchable de 44 px, jamais comprimée.
              className="size-11 shrink-0 px-0 text-2xl"
              aria-label={`Retirer l’option ${option.label}`}
              onClick={() => onChange(options.filter((_, i) => i !== index))}
            >
              <span aria-hidden="true">×</span>
            </Button>
          </li>
        ))}
      </ul>
      <Field name="options" label="Nouvelle option" errors={errors}>
        {(props) => (
          <div className="flex gap-2">
            <Input
              {...props}
              value={draft}
              maxLength={60}
              enterKeyHint="done"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                // Entrée ajoute l'option, sans envoyer le formulaire.
                if (event.key === 'Enter') {
                  event.preventDefault();
                  add();
                }
              }}
            />
            <Button variant="secondary" className="shrink-0" onClick={add}>
              Ajouter
            </Button>
          </div>
        )}
      </Field>
    </fieldset>
  );
}
