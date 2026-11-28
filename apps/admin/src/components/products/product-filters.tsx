// Filtres de la liste. Les mêmes champs dans le panneau (mobile) et en haut
// de page (ordinateur).
import type { Brand } from '../../lib/brands';
import type { Category } from '../../lib/categories';
import type { Filters } from '../../lib/product-query';
import { STATUS_NAMES } from '../../lib/products';
import { CONTROL } from '../field';

export interface References {
  categories: Category[];
  brands: Brand[];
}

/** « Cannes › Cannes surf », dans l'ordre de l'arbre. */
export function categoryOptions(
  categories: Category[],
  type: Category['type'],
) {
  return categories
    .filter((category) => category.type === type)
    .flatMap((root) => [
      { id: root.id, name: root.name },
      ...root.children.map((child) => ({
        id: child.id,
        name: `${root.name} › ${child.name}`,
      })),
    ]);
}

export function ProductFilters({
  filters,
  onChange,
  references,
}: {
  filters: Filters;
  onChange: (patch: Partial<Filters>) => void;
  /** Absentes tant qu'elles ne sont pas chargées. */
  references: References | null;
}) {
  const select = (
    key: 'status' | 'family' | 'technique' | 'brand',
    label: string,
    options: { id: string; name: string }[],
  ) => (
    <label className="block min-w-0 space-y-1">
      <span className="block font-semibold">{label}</span>
      <select
        className={CONTROL}
        value={filters[key]}
        onChange={(event) => onChange({ [key]: event.target.value })}
      >
        <option value="">Tous</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </label>
  );
  const check = (key: 'lowStock' | 'outOfStock', label: string) => (
    <label className="flex min-h-11 items-center gap-3">
      <input
        type="checkbox"
        className="size-6 shrink-0 accent-brand-navy"
        checked={filters[key]}
        onChange={(event) => onChange({ [key]: event.target.checked })}
      />
      {label}
    </label>
  );

  return (
    <div className="grid gap-3 lg:grid-cols-4">
      {select(
        'status',
        'Statut',
        Object.entries(STATUS_NAMES).map(([id, name]) => ({ id, name })),
      )}
      {references && (
        <>
          {select(
            'family',
            'Famille',
            categoryOptions(references.categories, 'FAMILY'),
          )}
          {select(
            'technique',
            'Technique',
            categoryOptions(references.categories, 'TECHNIQUE'),
          )}
          {select('brand', 'Marque', references.brands)}
        </>
      )}
      <div className="flex flex-wrap gap-x-6 lg:col-span-4">
        {check('lowStock', 'Stock bas')}
        {check('outOfStock', 'Rupture')}
      </div>
    </div>
  );
}
