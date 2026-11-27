'use client';

// Panneau d'une variante : création, modification ou copie.
import { Button } from '@la-sirene/ui/button';
import { useState, type FormEvent } from 'react';
import { ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/error-message';
import {
  newVariant,
  variantForm,
  variantPatch,
  type VariantForm,
} from '../../lib/product-form';
import { productsApi, type Product, type Variant } from '../../lib/products';
import { Alert } from '../alert';
import { AttributeFields } from '../attribute-fields';
import type { Errors } from '../field';
import { PriceFields } from './price-fields';

export interface VariantEdit {
  /** Absent : nouvelle variante. */
  variant?: Variant;
  /** Variante dont on reprend les valeurs. */
  source?: Variant;
}

function initial(edit: VariantEdit, product: Product): VariantForm {
  const definitions = product.definitions.variant;
  if (edit.variant) {
    return variantForm(edit.variant, definitions);
  }
  const form = variantForm(edit.source ?? null, definitions);
  // Une copie reçoit ses propres références.
  return { ...form, sku: '', ean: '' };
}

export function VariantPanel({
  product,
  edit,
  admin,
  onSaved,
  onStale,
}: {
  product: Product;
  edit: VariantEdit;
  admin: boolean;
  onSaved: (product: Product) => void;
  onStale: () => void;
}) {
  const [form, setForm] = useState(() => initial(edit, product));
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [pending, setPending] = useState(false);
  const definitions = product.definitions.variant;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setErrors({});
    setError(null);
    try {
      const next = edit.variant
        ? await productsApi.updateVariant(
            product.id,
            edit.variant.id,
            product.updatedAt,
            variantPatch(edit.variant, definitions, form, admin),
          )
        : await productsApi.addVariant(
            product.id,
            product.updatedAt,
            newVariant(form, admin),
          );
      onSaved(next);
    } catch (cause) {
      const api = cause instanceof ApiError ? cause : null;
      setErrors(api?.errors ?? {});
      setStale(api?.code === 'STALE');
      setError(
        api?.errors?.variants ??
          (api?.details
            ? `${api.message} ${api.details.map((d) => d.message).join(' ')}`
            : api?.errors
              ? 'Corrigez les champs signalés.'
              : api?.kind === 'invalid'
                ? api.message
                : errorMessage(cause)),
      );
      setPending(false);
    }
  }

  // « attributes.longueur » → « longueur ».
  const attributeErrors = Object.fromEntries(
    Object.entries(errors)
      .filter(([key]) => key.startsWith('attributes.'))
      .map(([key, value]) => [key.slice('attributes.'.length), value]),
  );

  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-2">
      <AttributeFields
        idPrefix="variant-attr"
        definitions={definitions}
        values={form.attributes}
        errors={attributeErrors}
        onChange={(attributes) => setForm({ ...form, attributes })}
      />
      <PriceFields
        idPrefix="variant"
        value={form}
        onChange={setForm}
        errors={errors}
        admin={admin}
        stock={edit.variant ? edit.variant.stock : null}
      />
      {error && <Alert>{error}</Alert>}
      {stale && (
        <Button variant="secondary" fullWidth onClick={onStale}>
          Recharger
        </Button>
      )}
      <Button type="submit" size="lg" fullWidth loading={pending}>
        Enregistrer la variante
      </Button>
    </form>
  );
}
