'use client';

// Choix des catégories d'un produit : une seule famille (boutons radio), ou
// des techniques (cases à cocher).
import { cn } from '@la-sirene/ui/cn';
import { Input } from '@la-sirene/ui/input';
import { useId, useState } from 'react';
import type { Category } from '../lib/categories';
import { slugify } from '../lib/slugify';

export type PickerCategory = Pick<
  Category,
  'id' | 'type' | 'name' | 'isActive'
> & { children: PickerCategory[] };

/** Au-delà, un champ de recherche apparaît. */
const SEARCH_FROM = 10;

const MODES = {
  family: { type: 'FAMILY', legend: 'Famille', input: 'radio' },
  techniques: { type: 'TECHNIQUE', legend: 'Techniques', input: 'checkbox' },
} as const;

export function CategoryPicker({
  mode,
  categories,
  value,
  onChange,
}: {
  mode: keyof typeof MODES;
  categories: PickerCategory[];
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const id = useId();
  const [search, setSearch] = useState('');
  const { type, legend, input } = MODES[mode];
  const roots = categories.filter((category) => category.type === type);
  const total = roots.reduce(
    (count, category) => count + 1 + category.children.length,
    0,
  );
  const query = slugify(search);
  const matches = (category: PickerCategory) =>
    slugify(category.name).includes(query);

  // Un parent trouvé montre ses enfants ; un enfant trouvé montre son parent.
  const visible = roots.flatMap((category) => {
    const children = matches(category)
      ? category.children
      : category.children.filter(matches);
    return matches(category) || children.length
      ? [{ ...category, children }]
      : [];
  });

  const choose = (categoryId: string, checked: boolean) =>
    onChange(
      mode === 'family'
        ? [categoryId]
        : checked
          ? [...value, categoryId]
          : value.filter((entry) => entry !== categoryId),
    );

  function option(category: PickerCategory, child = false) {
    return (
      <label
        key={category.id}
        className={cn('flex min-h-11 items-center gap-3', child && 'pl-8')}
      >
        <input
          type={input}
          name={`${id}-${mode}`}
          className="size-6 shrink-0 accent-brand-navy"
          checked={value.includes(category.id)}
          onChange={(event) => choose(category.id, event.target.checked)}
        />
        {/* Nom saisi : s'il n'a pas d'espace, il peut se couper. */}
        <span data-name className="min-w-0 wrap-anywhere">
          {category.name}
          {!category.isActive && (
            <span className="text-sm text-stock-order"> (inactive)</span>
          )}
        </span>
      </label>
    );
  }

  return (
    <div className="space-y-2">
      {total > SEARCH_FROM && (
        <div className="space-y-1">
          <label htmlFor={id} className="block text-sm">
            Rechercher ({legend.toLowerCase()})
          </label>
          <Input
            id={id}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      )}
      <fieldset className="min-w-0">
        <legend className="font-display text-lg font-semibold text-brand-navy">
          {legend}
        </legend>
        {visible.map((root) => (
          <div key={root.id}>
            {option(root)}
            {root.children.map((child) => option(child, true))}
          </div>
        ))}
      </fieldset>
      {visible.length === 0 && <p role="status">Aucune catégorie trouvée.</p>}
    </div>
  );
}
