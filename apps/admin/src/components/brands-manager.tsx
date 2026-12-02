'use client';

import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { Sheet } from '@la-sirene/ui/sheet';
import { Skeleton } from '@la-sirene/ui/skeleton';
import { Switch } from '@la-sirene/ui/switch';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../lib/api';
import { brandsApi, type Brand } from '../lib/brands';
import { confirmHide } from '../lib/confirm-hide';
import { errorMessage } from '../lib/error-message';
import { mediaUrl } from '../lib/images';
import { slugify } from '../lib/slugify';
import { Alert } from './alert';
import { BrandForm } from './brand-form';
import { OrderControls, OrderHint } from './order-controls';
import { ConfirmDelete } from './confirm-delete';

function message(cause: unknown): string {
  if (cause instanceof ApiError) {
    if (cause.kind === 'forbidden') {
      return 'Vous n’avez pas accès à la gestion des marques.';
    }
    if (cause.kind === 'invalid') {
      return cause.message;
    }
  }
  return errorMessage(cause);
}

export function BrandsManager() {
  const [brands, setBrands] = useState<Brand[] | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [edited, setEdited] = useState<Brand | 'new' | null>(null);
  const [removed, setRemoved] = useState<Brand | null>(null);
  const busy = useRef(false);

  const load = useCallback(async () => {
    try {
      setBrands(await brandsApi.list());
    } catch (cause) {
      setError(message(cause));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggle(brand: Brand, isActive: boolean) {
    if (busy.current) {
      return;
    }
    if (!isActive && !confirmHide(brand.publishedProductCount, 'marque')) {
      return;
    }
    busy.current = true;
    setError(null);
    try {
      await brandsApi.update(brand.id, { isActive });
    } catch (cause) {
      setError(message(cause));
    }
    await load();
    busy.current = false;
  }

  /** Le nouvel ordre de toute la liste (jamais d'une liste filtrée). */
  async function move(index: number, step: -1 | 1) {
    if (!brands || busy.current) {
      return;
    }
    busy.current = true;
    setError(null);
    const ids = brands.map((brand) => brand.id);
    [ids[index], ids[index + step]] = [ids[index + step], ids[index]];
    try {
      await brandsApi.reorder(ids);
    } catch (cause) {
      setError(message(cause));
    }
    await load();
    busy.current = false;
  }

  const saved = () => {
    setEdited(null);
    setRemoved(null);
    void load();
  };

  // Recherche sans casse ni accents.
  const query = slugify(search);
  const visible = brands?.filter((brand) =>
    slugify(brand.name).includes(query),
  );

  return (
    <div className="space-y-4">
      <h1 className="text-title font-semibold">Marques</h1>
      <div className="space-y-1">
        <label htmlFor="brand-search" className="block font-semibold">
          Rechercher une marque
        </label>
        <Input
          id="brand-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      <Button fullWidth disabled={!brands} onClick={() => setEdited('new')}>
        Nouvelle marque
      </Button>
      {error && <Alert>{error}</Alert>}
      {!brands && !error && (
        <div role="status" className="space-y-3">
          <span className="sr-only">Chargement…</span>
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      )}
      {visible?.length === 0 && <p role="status">Aucune marque trouvée.</p>}
      {brands && brands.length > 1 && (
        <OrderHint>
          {query
            ? 'Effacez la recherche pour changer l’ordre des marques.'
            : 'Ordre d’affichage dans la boutique : utilisez les flèches pour monter ou descendre un élément.'}
        </OrderHint>
      )}
      <ul className="grid gap-2 md:grid-cols-2">
        {visible?.map((brand) => (
          <li
            key={brand.id}
            aria-label={brand.name}
            className="min-w-0 rounded-ui border border-line bg-white p-3"
          >
            <div className="flex items-center gap-3">
              {brand.logoUrl ? (
                <img
                  src={mediaUrl(brand.logoUrl['400'])}
                  alt=""
                  width={48}
                  height={48}
                  loading="lazy"
                  data-testid="logo"
                  className="size-12 shrink-0 rounded-full border border-line bg-white object-contain p-1"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex size-12 shrink-0 items-center justify-center rounded-full border border-line bg-surface font-display text-lg text-stock-order"
                >
                  {brand.name.charAt(0)}
                </span>
              )}
              <p className="min-w-0">
                <span className="block font-semibold">{brand.name}</span>
                <span className="block text-sm text-stock-order">
                  {brand.productCount} produit
                  {brand.productCount > 1 ? 's' : ''}
                </span>
                <span className="block text-sm text-stock-order">
                  {brand.publishedProductCount} produit
                  {brand.publishedProductCount > 1 ? 's' : ''} publié
                  {brand.publishedProductCount > 1 ? 's' : ''} en boutique
                </span>
              </p>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="mr-auto flex items-center gap-1">
                <Switch
                  checked={brand.isActive}
                  aria-label={`Marque ${brand.name} active`}
                  onCheckedChange={(isActive) => void toggle(brand, isActive)}
                />
                <span className="text-sm">
                  {brand.isActive ? 'Active' : 'Inactive'}
                </span>
              </span>
              {!query && brands && brands.length > 1 && (
                <OrderControls
                  name={brand.name}
                  position={brands.indexOf(brand) + 1}
                  count={brands.length}
                  onMove={(step) => void move(brands.indexOf(brand), step)}
                />
              )}
              <div className="ml-auto flex gap-2">
                <Button
                  variant="secondary"
                  className="px-2"
                  aria-label={`Modifier ${brand.name}`}
                  onClick={() => setEdited(brand)}
                >
                  Modifier
                </Button>
                <Button
                  variant="destructive"
                  className="px-2"
                  aria-label={`Supprimer ${brand.name}`}
                  onClick={() => setRemoved(brand)}
                >
                  Supprimer
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <Sheet
        open={edited !== null}
        onClose={() => setEdited(null)}
        title={edited === 'new' ? 'Nouvelle marque' : 'Modifier la marque'}
      >
        {edited !== null && (
          <BrandForm
            brand={edited === 'new' ? null : edited}
            onSaved={saved}
            onLogoChange={() => void load()}
          />
        )}
      </Sheet>
      <Sheet
        open={removed !== null}
        onClose={() => setRemoved(null)}
        title="Supprimer la marque"
      >
        {removed && (
          <ConfirmDelete
            question={`Supprimer définitivement « ${removed.name} » ?`}
            remove={() => brandsApi.remove(removed.id)}
            deactivate={
              removed.isActive
                ? async () => {
                    // Refus : on referme sans rien changer.
                    if (confirmHide(removed.publishedProductCount, 'marque')) {
                      await brandsApi.update(removed.id, { isActive: false });
                    }
                  }
                : undefined
            }
            onCancel={() => setRemoved(null)}
            onDone={saved}
          />
        )}
      </Sheet>
    </div>
  );
}
