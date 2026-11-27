'use client';

// Choix des catégories d'un produit. Servira dans le formulaire produit.
import { cn } from '@la-sirene/ui/cn';
import { Input } from '@la-sirene/ui/input';
import { useId, useState } from 'react';
import { TYPE_LABELS, TYPES, type Category } from '../lib/categories';
import { slugify } from '../lib/slugify';

export type PickerCategory = Pick<
  Category,
  'id' | 'type' | 'name' | 'isActive'
> & { children: PickerCategory[] };

/** Au-delà, un champ de recherche apparaît. */
const SEARCH_FROM = 10;

export function CategoryPicker({
  categories,
  value,
  onChange,
}: {
  categories: PickerCategory[];
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const searchId = useId();
  const [search, setSearch] = useState('');
  const total = categories.reduce(
    (count, category) => count + 1 + category.children.length,
    0,
  );
  const query = slugify(search);
  const matches = (category: PickerCategory) =>
    slugify(category.name).includes(query);

  // Un parent trouvé montre ses enfants ; un enfant trouvé montre son parent.
  const visible = categories.flatMap((category) => {
    const children = matches(category)
      ? category.children
      : category.children.filter(matches);
    return matches(category) || children.length
      ? [{ ...category, children }]
      : [];
  });

  function option(category: PickerCategory, child = false) {
    return (
      <label
        key={category.id}
        className={cn('flex min-h-11 items-center gap-3', child && 'pl-8')}
      >
        <input
          type="checkbox"
          className="size-6 shrink-0 accent-brand-navy"
          checked={value.includes(category.id)}
          onChange={(event) =>
            onChange(
              event.target.checked
                ? [...value, category.id]
                : value.filter((id) => id !== category.id),
            )
          }
        />
        <span>
          {category.name}
          {!category.isActive && (
            <span className="text-sm text-stock-order"> (inactive)</span>
          )}
        </span>
      </label>
    );
  }

  return (
    <div className="space-y-3">
      {total > SEARCH_FROM && (
        <div className="space-y-1">
          <label htmlFor={searchId} className="block font-semibold">
            Rechercher une catégorie
          </label>
          <Input
            id={searchId}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      )}
      {TYPES.map((type) => {
        const roots = visible.filter((category) => category.type === type);
        return roots.length ? (
          <fieldset key={type}>
            <legend className="font-display text-lg font-semibold text-brand-navy">
              {TYPE_LABELS[type]}
            </legend>
            {roots.map((root) => (
              <div key={root.id}>
                {option(root)}
                {root.children.map((child) => option(child, true))}
              </div>
            ))}
          </fieldset>
        ) : null;
      })}
      {visible.length === 0 && <p role="status">Aucune catégorie trouvée.</p>}
    </div>
  );
}
