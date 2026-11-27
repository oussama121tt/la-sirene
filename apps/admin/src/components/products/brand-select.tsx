'use client';

// Marque : liste avec recherche, chargée seulement quand on l'ouvre.
import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { Sheet } from '@la-sirene/ui/sheet';
import { useState } from 'react';
import { brandsApi, type Brand } from '../../lib/brands';
import { errorMessage } from '../../lib/error-message';
import { slugify } from '../../lib/slugify';
import { Alert } from '../alert';
import { Field, type Errors } from '../field';

export function BrandSelect({
  name,
  onChange,
  errors,
  disabled,
}: {
  /** Nom de la marque choisie, vide sans marque. */
  name: string;
  onChange: (brand: { id: string; name: string } | null) => void;
  errors: Errors;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [brands, setBrands] = useState<Brand[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  function show() {
    setOpen(true);
    setSearch('');
    setError(null);
    brandsApi.list().then(setBrands, (cause: unknown) => {
      setError(errorMessage(cause));
    });
  }

  function choose(brand: { id: string; name: string } | null) {
    onChange(brand);
    setOpen(false);
  }

  const query = slugify(search);
  const visible = brands?.filter((brand) =>
    slugify(brand.name).includes(query),
  );

  return (
    <>
      <Field name="brandId" label="Marque" errors={errors}>
        {(props) => (
          <button
            {...props}
            type="button"
            disabled={disabled}
            aria-haspopup="dialog"
            onClick={show}
            className="flex min-h-11 w-full min-w-0 items-center justify-between gap-2 rounded-ui border border-ink/60 bg-white px-3 text-left disabled:opacity-60"
          >
            <span className="min-w-0">{name || 'Sans marque'}</span>
            <span aria-hidden="true">▾</span>
          </button>
        )}
      </Field>
      <Sheet open={open} onClose={() => setOpen(false)} title="Marque">
        <div className="space-y-1">
          <label htmlFor="brand-choice-search" className="block font-semibold">
            Rechercher une marque
          </label>
          <Input
            id="brand-choice-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        {error && <Alert>{error}</Alert>}
        {!brands && !error && <p role="status">Chargement…</p>}
        <ul className="space-y-1">
          <li>
            <Button variant="ghost" fullWidth onClick={() => choose(null)}>
              Sans marque
            </Button>
          </li>
          {visible?.map((brand) => (
            <li key={brand.id}>
              <Button
                variant="secondary"
                fullWidth
                onClick={() => choose(brand)}
              >
                {brand.name}
              </Button>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}
