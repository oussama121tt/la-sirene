'use client';

import { Button } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import { useState, type FormEvent } from 'react';
import type { AdminInternalNote } from './types';

export interface InternalNotesProps {
  notes: AdminInternalNote[];
  onAdd: (text: string) => Promise<{ ok: true } | { ok: false; message: string }>;
  className?: string;
}

/** Notes internes à une commande : saisie, envoi et historique. */
export function InternalNotes({
  notes,
  onAdd,
  className,
}: InternalNotesProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = text.trim();
    if (value === '' || busy) {
      return;
    }
    setBusy(true);
    setError(null);
    const result = await onAdd(value);
    setBusy(false);
    if (result.ok) {
      setText('');
    } else {
      setError(result.message);
    }
  }

  return (
    <section className={cn('space-y-3', className)}>
      <h2 className="font-display text-heading font-semibold text-brand-navy">
        Notes internes
      </h2>

      <form onSubmit={submit} className="space-y-2">
        <label htmlFor="internal-note" className="sr-only">
          Note interne
        </label>
        <textarea
          id="internal-note"
          name="note"
          rows={2}
          maxLength={200}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="min-h-16 w-full rounded-ui border border-ink/60 bg-white px-3 py-2 text-base text-ink"
        />
        <Button type="submit" fullWidth loading={busy}>
          Ajouter la note
        </Button>
        {error && (
          <p role="alert" className="text-sm font-medium text-brand-orange-dark">
            {error}
          </p>
        )}
      </form>

      {notes.length === 0 ? (
        <p className="text-sm text-stock-order">Aucune note pour le moment.</p>
      ) : (
        <ul className="space-y-2">
          {notes.map((note) => (
            <li
              key={`${note.at}-${note.authorName}-${note.text}`}
              className="rounded-ui border border-line bg-white p-3"
            >
              <p className="text-sm text-ink">{note.text}</p>
              <p className="mt-1 text-xs text-stock-order">
                {note.authorName} · {note.at.slice(0, 10)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
