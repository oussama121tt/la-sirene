// Prix, référence et seuil d'une variante : fiche (produit sans déclinaison)
// et panneau d'une variante.
import { Input } from '@la-sirene/ui/input';
import { margin } from '../../lib/money';
import type { VariantForm } from '../../lib/product-form';
import { AVAILABILITY_NAMES, type Availability } from '../../lib/products';
import { CONTROL, Field, type Errors } from '../field';

export function PriceFields({
  idPrefix,
  value,
  onChange,
  errors,
  admin,
  /** Stock actuel, ou null à la création d'une variante. */
  stock,
}: {
  idPrefix: string;
  value: VariantForm;
  onChange: (value: VariantForm) => void;
  errors: Errors;
  admin: boolean;
  stock: number | null;
}) {
  const set = (patch: Partial<VariantForm>) => onChange({ ...value, ...patch });

  const text = (
    name: keyof Omit<VariantForm, 'attributes' | 'availability'>,
    label: string,
    inputMode?: 'decimal' | 'numeric',
    hint?: string,
  ) => (
    <Field
      id={`${idPrefix}-${name}`}
      name={name}
      label={label}
      errors={errors}
      hint={hint}
    >
      {(props) => (
        <Input
          {...props}
          value={value[name]}
          inputMode={inputMode}
          maxLength={40}
          autoCapitalize={name === 'sku' ? 'characters' : undefined}
          spellCheck={false}
          onChange={(event) => set({ [name]: event.target.value })}
        />
      )}
    </Field>
  );
  const gain = admin ? margin(value.price, value.costPrice) : null;

  return (
    <div className="space-y-1">
      {text('price', 'Prix de vente (DT)', 'decimal')}
      {text(
        'compareAtPrice',
        'Prix barré (DT, facultatif)',
        'decimal',
        'Ancien prix, plus élevé que le prix de vente.',
      )}
      {admin && text('costPrice', 'Prix d’achat (DT, facultatif)', 'decimal')}
      {gain && <p className="pb-2 font-semibold">{gain}</p>}
      {text(
        'sku',
        'SKU',
        undefined,
        stock === null ? 'Vide : proposé automatiquement.' : undefined,
      )}
      {text('ean', 'Code-barres EAN (facultatif)', 'numeric')}
      {text('lowStockThreshold', 'Seuil d’alerte', 'numeric')}
      {(stock === null || stock === 0) && (
        <Field
          id={`${idPrefix}-availability`}
          name="availability"
          label="Disponibilité (stock à 0)"
          errors={errors}
        >
          {(props) => (
            <select
              {...props}
              className={CONTROL}
              value={value.availability}
              onChange={(event) =>
                set({ availability: event.target.value as Availability })
              }
            >
              {Object.entries(AVAILABILITY_NAMES).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
      {stock === null ? (
        text('initialStock', 'Stock initial', 'numeric')
      ) : (
        <div className="space-y-1">
          <p>
            <span className="font-semibold">Stock actuel : </span>
            {stock}
          </p>
          <p className="text-sm text-stock-order">
            Le stock se gère dans {/* Lien inactif jusqu'à l'écran de stock. */}
            <a aria-disabled="true" className="underline">
              Stock
            </a>
            .
          </p>
        </div>
      )}
    </div>
  );
}
