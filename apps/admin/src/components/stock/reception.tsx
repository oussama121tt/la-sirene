'use client';

// Onglet « Réception » : des lignes, puis une validation unique.
import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { Sheet } from '@la-sirene/ui/sheet';
import { useState } from 'react';
import { ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/error-message';
import { priceInput, priceValue } from '../../lib/money';
import { useOperationKey } from '../../lib/operation-key';
import {
  stockApi,
  variantName,
  type ReceptionInput,
  type StockItem,
} from '../../lib/stock';
import { useLeaveGuard } from '../../lib/use-leave-guard';
import { Alert } from '../alert';
import { Scanner } from './scanner';
import { VariantSearch } from './variant-search';

interface Line {
  item: StockItem;
  quantity: string;
  cost: string;
  updateCost: boolean;
}

const MAX = 10_000;
const amount = (line: Line) =>
  /^\d{1,5}$/.test(line.quantity) ? Number(line.quantity) : 0;
const valid = (line: Line) => amount(line) >= 1 && amount(line) <= MAX;

export function Reception({
  admin,
  onReceived,
}: {
  admin: boolean;
  onReceived: () => void;
}) {
  const [lines, setLines] = useState<Line[]>([]);
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [recap, setRecap] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [scanned, setScanned] = useState<string | null>(null);
  const { keyFor, done } = useOperationKey();
  useLeaveGuard(lines.length > 0);

  /** Ajouté, ou quantité augmentée si la variante est déjà là. */
  function add(item: StockItem) {
    setSuccess(null);
    setLines((current) =>
      current.some((line) => line.item.variantId === item.variantId)
        ? current.map((line) =>
            line.item.variantId === item.variantId
              ? { ...line, quantity: String(Math.min(amount(line) + 1, MAX)) }
              : line,
          )
        : [
            ...current,
            {
              item,
              quantity: '1',
              cost: priceInput(item.costPrice),
              updateCost: false,
            },
          ],
    );
  }

  async function scan(code: string) {
    try {
      const item = await stockApi.lookup(code);
      add(item);
      setScanned(`Ajouté : ${variantName(item)}`);
    } catch (cause) {
      setScanned(
        cause instanceof ApiError && cause.status === 404
          ? `Aucun produit avec le code ${code}.`
          : errorMessage(cause),
      );
    }
  }

  const change = (variantId: string, patch: Partial<Line>) =>
    setLines((current) =>
      current.map((line) =>
        line.item.variantId === variantId ? { ...line, ...patch } : line,
      ),
    );

  const articles = lines.reduce((sum, line) => sum + amount(line), 0);
  const ready = lines.length > 0 && lines.every(valid);

  function input(): ReceptionInput {
    return {
      reference: reference.trim() || undefined,
      note: note.trim() || undefined,
      lines: lines.map((line) => {
        const cost = admin ? priceValue(line.cost) : null;
        return {
          variantId: line.item.variantId,
          quantity: amount(line),
          ...(cost ? { costPrice: cost } : {}),
          ...(cost && line.updateCost ? { updateCostPrice: true } : {}),
        };
      }),
    };
  }

  async function validate() {
    const body = input();
    setPending(true);
    setError(null);
    try {
      // La même clé tant que le contenu ne change pas : renvoyer est sans
      // risque après une coupure.
      const result = await stockApi.receive(keyFor(body), body);
      done();
      setLines([]);
      setReference('');
      setNote('');
      setSuccess(
        `Réception enregistrée : ${result.articles} article${result.articles > 1 ? 's' : ''}.`,
      );
      onReceived();
    } catch (cause) {
      const api = cause instanceof ApiError ? cause : null;
      setError(
        api?.kind === 'network'
          ? 'Connexion coupée. Validez à nouveau sans rien changer : aucun risque de double réception. Si vous modifiez les lignes, vérifiez d’abord l’historique.'
          : api?.kind === 'invalid'
            ? (api.errors?.lines ?? api.message)
            : errorMessage(cause),
      );
    }
    setRecap(false);
    setPending(false);
  }

  return (
    <div className="space-y-3">
      {success && <Alert tone="success">{success}</Alert>}
      <VariantSearch
        label="Ajouter un produit (nom, SKU, code-barres)"
        action="Ajouter"
        onPick={add}
      />
      <Scanner onCode={(code) => void scan(code)} feedback={scanned} />

      {lines.length === 0 ? (
        <p>Aucune ligne pour le moment.</p>
      ) : (
        <ul aria-label="Lignes de la réception" className="space-y-2">
          {lines.map((line) => {
            const { item } = line;
            const name = variantName(item);
            const id = `line-${item.variantId}`;
            return (
              <li
                key={item.variantId}
                aria-label={name}
                className="min-w-0 space-y-2 rounded-ui border border-line bg-white p-3"
              >
                <div>
                  <p data-name className="font-semibold">
                    {name}
                  </p>
                  <p className="text-sm text-stock-order">{item.sku}</p>
                  <p>
                    Stock : {item.stock} →{' '}
                    <strong>{item.stock + amount(line)}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    className="size-11 shrink-0 px-0 text-xl"
                    aria-label={`Retirer une unité de ${name}`}
                    disabled={amount(line) <= 1}
                    onClick={() =>
                      change(item.variantId, {
                        quantity: String(amount(line) - 1),
                      })
                    }
                  >
                    −
                  </Button>
                  <Input
                    aria-label={`Quantité de ${name}`}
                    aria-invalid={!valid(line)}
                    className="w-24 text-center"
                    inputMode="numeric"
                    value={line.quantity}
                    maxLength={5}
                    onChange={(event) =>
                      change(item.variantId, { quantity: event.target.value })
                    }
                  />
                  <Button
                    variant="secondary"
                    className="size-11 shrink-0 px-0 text-xl"
                    aria-label={`Ajouter une unité de ${name}`}
                    disabled={amount(line) >= MAX}
                    onClick={() =>
                      change(item.variantId, {
                        quantity: String(amount(line) + 1),
                      })
                    }
                  >
                    +
                  </Button>
                  <Button
                    variant="destructive"
                    className="ml-auto px-2"
                    aria-label={`Retirer ${name} de la réception`}
                    onClick={() =>
                      setLines((current) =>
                        current.filter(
                          (entry) => entry.item.variantId !== item.variantId,
                        ),
                      )
                    }
                  >
                    Retirer
                  </Button>
                </div>
                {!valid(line) && (
                  <p role="alert" className="text-sm text-brand-orange-dark">
                    Saisissez une quantité de 1 à 10 000.
                  </p>
                )}
                {admin && (
                  <div className="space-y-1">
                    <label htmlFor={id} className="block text-sm">
                      Prix d’achat (DT, facultatif)
                    </label>
                    <Input
                      id={id}
                      inputMode="decimal"
                      value={line.cost}
                      maxLength={12}
                      onChange={(event) =>
                        change(item.variantId, { cost: event.target.value })
                      }
                    />
                    <label className="flex min-h-11 items-center gap-3">
                      <input
                        type="checkbox"
                        className="size-6 shrink-0 accent-brand-navy"
                        checked={line.updateCost}
                        onChange={(event) =>
                          change(item.variantId, {
                            updateCost: event.target.checked,
                          })
                        }
                      />
                      Mettre à jour le prix d’achat du produit
                    </label>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="space-y-1">
        <label htmlFor="reception-reference" className="block font-semibold">
          Référence (bon de livraison)
        </label>
        <Input
          id="reception-reference"
          value={reference}
          maxLength={60}
          onChange={(event) => setReference(event.target.value)}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="reception-note" className="block font-semibold">
          Note
        </label>
        <Input
          id="reception-note"
          value={note}
          maxLength={300}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>
      {error && <Alert>{error}</Alert>}
      <Button
        size="lg"
        fullWidth
        disabled={!ready}
        onClick={() => setRecap(true)}
      >
        Valider la réception ({articles} article{articles > 1 ? 's' : ''})
      </Button>

      <Sheet
        open={recap}
        onClose={() => setRecap(false)}
        title="Confirmer la réception"
      >
        <ul className="space-y-1">
          {lines.map((line) => (
            <li key={line.item.variantId}>
              <span data-name>{variantName(line.item)}</span> :{' '}
              <strong>+{amount(line)}</strong>
            </li>
          ))}
        </ul>
        {reference.trim() && <p>Référence : {reference.trim()}</p>}
        <Button
          size="lg"
          fullWidth
          loading={pending}
          onClick={() => void validate()}
        >
          Confirmer ({articles} article{articles > 1 ? 's' : ''})
        </Button>
        <Button variant="secondary" fullWidth onClick={() => setRecap(false)}>
          Annuler
        </Button>
      </Sheet>
    </div>
  );
}
