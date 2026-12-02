'use client';

// « Corriger le stock » : un seul champ, le stock réel (la quantité présente).
// Les arrivages passent par l'onglet « Réception ».
import { Button } from '@la-sirene/ui/button';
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

/** Un entier positif ou nul, sans signe. */
export function parseQuantity(text: string) {
  const clean = text.trim();
  return /^\d{1,6}$/.test(clean) ? Number(clean) : null;
}

export function AdjustForm({
  target,
  onDone,
}: {
  target: AdjustTarget;
  onDone: (message: string) => void;
}) {
  const [quantity, setQuantity] = useState('');
  const [motif, setMotif] = useState<Motif>('INVENTORY');
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const { keyFor, done } = useOperationKey();

  const counted = parseQuantity(quantity);
  const delta = counted === null ? null : counted - target.stock;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setErrors({});
    setError(null);
    if (counted === null) {
      setErrors({ counted: 'Saisissez un nombre entier, 0 ou plus.' });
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
      counted,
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
      <Field
        id="adjust-quantity"
        name="counted"
        label="Stock réel"
        hint="La quantité réellement présente, après comptage."
        errors={errors}
      >
        {(props) => (
          <Input
            {...props}
            value={quantity}
            inputMode="numeric"
            maxLength={6}
            onChange={(event) => {
              setQuantity(event.target.value);
              setConfirming(false);
            }}
          />
        )}
      </Field>
      <p aria-live="polite" className="text-lg font-semibold">
        {counted === null
          ? `Stock actuel : ${target.stock}`
          : delta === 0
            ? `${target.stock} → ${counted} (aucun écart)`
            : `${target.stock} → ${counted} (${signed(delta!)})`}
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
