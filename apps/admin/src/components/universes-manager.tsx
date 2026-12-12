'use client';

import { Button } from '@la-sirene/ui/button';
import { Sheet } from '@la-sirene/ui/sheet';
import { Skeleton } from '@la-sirene/ui/skeleton';
import { Switch } from '@la-sirene/ui/switch';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../lib/api';
import { errorMessage } from '../lib/error-message';
import { mediaUrl } from '../lib/images';
import { universesApi, type Universe } from '../lib/universes';
import { Alert } from './alert';
import { ConfirmDelete } from './confirm-delete';
import { OrderControls, OrderHint } from './order-controls';
import { UniverseForm } from './universe-form';

function message(cause: unknown): string {
  if (cause instanceof ApiError) {
    if (cause.kind === 'forbidden') {
      return 'Vous n’avez pas accès à la gestion des univers.';
    }
    if (cause.kind === 'invalid') return cause.message;
  }
  return errorMessage(cause);
}

export function UniversesManager() {
  const [universes, setUniverses] = useState<Universe[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [edited, setEdited] = useState<Universe | 'new' | null>(null);
  const [removed, setRemoved] = useState<Universe | null>(null);
  const busy = useRef(false);

  const load = useCallback(async () => {
    try {
      setUniverses(await universesApi.list());
    } catch (cause) {
      setError(message(cause));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggle(universe: Universe, isActive: boolean) {
    if (busy.current) return;
    if (
      !isActive &&
      !window.confirm(
        `Masquer l’univers « ${universe.name} » masque aussi ses ${universe.categoryCount} catégorie(s) et leurs produits en boutique. Continuer ?`,
      )
    ) {
      return;
    }
    busy.current = true;
    setError(null);
    try {
      await universesApi.update(universe.id, { isActive });
    } catch (cause) {
      setError(message(cause));
    }
    await load();
    busy.current = false;
  }

  async function move(index: number, step: -1 | 1) {
    if (!universes || busy.current) return;
    busy.current = true;
    setError(null);
    const ids = universes.map((universe) => universe.id);
    [ids[index], ids[index + step]] = [ids[index + step], ids[index]];
    try {
      await universesApi.reorder(ids);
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

  return (
    <div className="space-y-4">
      <h1 className="text-title font-semibold">Univers</h1>
      <p className="text-sm text-stock-order">
        Les grandes parties de la boutique (Pêche, Camping, Plongée). Chaque
        famille appartient à un univers, choisi dans le formulaire de la
        famille.
      </p>
      <Button fullWidth disabled={!universes} onClick={() => setEdited('new')}>
        Nouvel univers
      </Button>
      {error && <Alert>{error}</Alert>}
      {!universes && !error && (
        <div role="status" className="space-y-3">
          <span className="sr-only">Chargement…</span>
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      )}
      {universes && universes.length > 1 && (
        <OrderHint>
          Ordre d’affichage dans la boutique : utilisez les flèches pour monter
          ou descendre un élément.
        </OrderHint>
      )}
      <ul className="grid gap-2 md:grid-cols-2">
        {universes?.map((universe, index) => (
          <li
            key={universe.id}
            aria-label={universe.name}
            className="min-w-0 rounded-ui border border-line bg-white p-3"
          >
            <div className="flex items-center gap-3">
              {universe.imageUrl ? (
                <img
                  src={mediaUrl(universe.imageUrl['400'])}
                  alt=""
                  width={64}
                  height={48}
                  loading="lazy"
                  className="h-12 w-16 shrink-0 rounded-ui border border-line object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex h-12 w-16 shrink-0 items-center justify-center rounded-ui border border-line bg-surface font-display text-lg text-stock-order"
                >
                  {universe.name.charAt(0)}
                </span>
              )}
              <p className="min-w-0">
                <span className="block font-semibold wrap-anywhere">
                  {universe.name}
                </span>
                <span className="block text-sm text-stock-order">
                  {universe.categoryCount} catégorie
                  {universe.categoryCount > 1 ? 's' : ''}
                </span>
              </p>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="mr-auto flex items-center gap-1">
                <Switch
                  checked={universe.isActive}
                  disabled={universe.isDefault}
                  aria-label={`Univers ${universe.name} actif`}
                  onCheckedChange={(isActive) => void toggle(universe, isActive)}
                />
                <span className="text-sm">
                  {universe.isActive ? 'Actif' : 'Inactif'}
                </span>
              </span>
              {universes.length > 1 && (
                <OrderControls
                  name={universe.name}
                  position={index + 1}
                  count={universes.length}
                  onMove={(step) => void move(index, step)}
                />
              )}
              <div className="ml-auto flex gap-2">
                <Button
                  variant="secondary"
                  className="px-2"
                  aria-label={`Modifier ${universe.name}`}
                  onClick={() => setEdited(universe)}
                >
                  Modifier
                </Button>
                {!universe.isDefault && (
                  <Button
                    variant="destructive"
                    className="px-2"
                    aria-label={`Supprimer ${universe.name}`}
                    onClick={() => setRemoved(universe)}
                  >
                    Supprimer
                  </Button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>

      <Sheet
        open={edited !== null}
        onClose={() => setEdited(null)}
        title={edited === 'new' ? 'Nouvel univers' : 'Modifier l’univers'}
      >
        {edited !== null && (
          <UniverseForm
            universe={edited === 'new' ? null : edited}
            onSaved={saved}
            onImageChange={() => void load()}
          />
        )}
      </Sheet>
      <Sheet
        open={removed !== null}
        onClose={() => setRemoved(null)}
        title="Supprimer l’univers"
      >
        {removed && (
          <ConfirmDelete
            question={`Supprimer définitivement « ${removed.name} » ?`}
            remove={() => universesApi.remove(removed.id)}
            deactivate={
              removed.isActive
                ? () => universesApi.update(removed.id, { isActive: false })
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
