'use client';

// « Corriger le stock » : quantité comptée, ou ajout / retrait.
import { Button } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import { Input } from '@la-sirene/ui/input';
import { Sheet } from '@la-sirene/ui/sheet';
import { useState, type FormEvent } from 'react';
import { ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/error-message';
import { useOperationKey } from '../../lib/operation-key';
import {
  MOTIF_NAMES,
  signed,
  stockApi,
  type AdjustmentInput,
  type Motif,
} from '../../lib/stock';
import { Alert } from '../alert';
import { CONTROL, Field, type Errors } from '../field';

/** Au-delà, une confirmation est demandée. */
const CONFIRM_ABOVE = 10;

export interface AdjustTarget {
  variantId: string;
  name: string;
  stock: number;
}

export function parseQuantity(text: string, signedValue: boolean) {
  const clean = text.trim().replace('−', '-').replace(/^\+/, '');
  const pattern = signedValue ? /^-?\d{1,6}$/ : /^\d{1,6}$/;
  return pattern.test(clean) ? Number(clean) : null;
}

export function AdjustForm({
  target,
  onDone,
}: {
  target: AdjustTarget;
  onDone: (message: string) => void;
}) {
  const [mode, setMode] = useState<'counted' | 'delta'>('counted');
  const [quantity, setQuantity] = useState('');
  const [motif, setMotif] = useState<Motif>('INVENTORY');
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const { keyFor, done } = useOperationKey();

  const value = parseQuantity(quantity, mode === 'delta');
  const after =
    value === null ? null : mode === 'counted' ? value : target.stock + value;
  const delta = after === null ? null : after - target.stock;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setErrors({});
    setError(null);
    if (value === null) {
      setErrors({ quantity: 'Saisissez un nombre entier.' });
      return;
    }
    if (delta !== null && Math.abs(delta) > CONFIRM_ABOVE && !confirming) {
      setConfirming(true);
      return;
    }
    const input: AdjustmentInput = {
      variantId: target.variantId,
      motif,
      note: note.trim() || undefined,
      ...(mode === 'counted' ? { counted: value } : { delta: value }),
    };
    setPending(true);
    try {
      const result = await stockApi.adjust(keyFor(input), input);
      done();
      const [line] = result.lines;
      onDone(
        result.articles === 0
          ? 'Aucun écart : rien à enregistrer.'
          : `Stock corrigé : ${line.stockBefore} → ${line.stockAfter}.`,
      );
    } catch (cause) {
      const api = cause instanceof ApiError ? cause : null;
      setErrors(api?.errors ?? {});
      setError(
        api?.kind === 'network'
          ? 'Connexion coupée. Enregistrez à nouveau sans fermer ni modifier ce panneau : aucun risque de double correction.'
          : api?.errors
            ? 'Corrigez les champs signalés.'
            : api?.kind === 'invalid'
              ? api.message
              : errorMessage(cause),
      );
      setConfirming(false);
      setPending(false);
    }
  }

  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-3">
      <p className="font-semibold">{target.name}</p>
      <div role="radiogroup" aria-label="Mode" className="grid gap-2">
        {(
          [
            ['counted', 'J’ai compté'],
            ['delta', 'Ajouter / retirer'],
          ] as const
        ).map(([key, label]) => (
          <label
            key={key}
            className={cn(
              'flex min-h-11 items-center gap-3 rounded-ui border px-3',
              mode === key ? 'border-brand-navy' : 'border-line',
            )}
          >
            <input
              type="radio"
              name="mode"
              className="size-5 accent-brand-navy"
              checked={mode === key}
              onChange={() => {
                setMode(key);
                setQuantity('');
                setConfirming(false);
              }}
            />
            {label}
          </label>
        ))}
      </div>
      <Field
        id="adjust-quantity"
        name={mode === 'counted' ? 'counted' : 'delta'}
        label={
          mode === 'counted'
            ? 'Quantité comptée'
            : 'Quantité à ajouter (ou −2 pour retirer)'
        }
        errors={{
          ...errors,
          ...(errors.quantity
            ? { counted: errors.quantity, delta: errors.quantity }
            : {}),
        }}
      >
        {(props) => (
          <Input
            {...props}
            value={quantity}
            // Le clavier numérique n'a pas toujours le signe moins.
            inputMode={mode === 'counted' ? 'numeric' : 'text'}
            maxLength={7}
            onChange={(event) => {
              setQuantity(event.target.value);
              setConfirming(false);
            }}
          />
        )}
      </Field>
      <p aria-live="polite" className="text-lg font-semibold">
        {after === null
          ? `Stock actuel : ${target.stock}`
          : delta === 0
            ? `${target.stock} → ${after} (aucun écart)`
            : `${target.stock} → ${after} (${signed(delta!)})`}
      </p>
      <Field name="motif" label="Motif" errors={errors}>
        {(props) => (
          <select
            {...props}
            className={CONTROL}
            value={motif}
            onChange={(event) => setMotif(event.target.value as Motif)}
          >
            {Object.entries(MOTIF_NAMES).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field
        id="adjust-note"
        name="note"
        label={motif === 'OTHER' ? 'Note (obligatoire)' : 'Note (facultative)'}
        errors={errors}
      >
        {(props) => (
          <Input
            {...props}
            value={note}
            maxLength={300}
            onChange={(event) => setNote(event.target.value)}
          />
        )}
      </Field>
      {error && <Alert>{error}</Alert>}
      {confirming && (
        <p role="alert" className="font-semibold text-brand-orange-dark">
          Écart important : {signed(delta!)}. Confirmez pour enregistrer.
        </p>
      )}
      <Button type="submit" size="lg" fullWidth loading={pending}>
        {confirming ? 'Confirmer la correction' : 'Enregistrer la correction'}
      </Button>
    </form>
  );
}

export function AdjustSheet({
  target,
  onClose,
  onDone,
}: {
  target: AdjustTarget | null;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  return (
    <Sheet open={target !== null} onClose={onClose} title="Corriger le stock">
      {target && <AdjustForm target={target} onDone={onDone} />}
    </Sheet>
  );
}
