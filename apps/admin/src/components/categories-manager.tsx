'use client';

import { Button, buttonVariants } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import { Sheet } from '@la-sirene/ui/sheet';
import { Skeleton } from '@la-sirene/ui/skeleton';
import { Switch } from '@la-sirene/ui/switch';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../lib/api';
import {
  categoriesApi,
  TYPE_LABELS,
  TYPES,
  type Category,
  type CategoryType,
} from '../lib/categories';
import { errorMessage } from '../lib/error-message';
import { confirmHide, hiddenByCategory } from '../lib/confirm-hide';
import { mediaUrl } from '../lib/images';
import { Alert } from './alert';
import { OrderControls, OrderHint } from './order-controls';
import { universesApi, type Universe } from '../lib/universes';
import { CategoryForm } from './category-form';
import { DeleteCategory } from './delete-category';

function message(cause: unknown): string {
  if (cause instanceof ApiError) {
    if (cause.kind === 'forbidden') {
      return 'Vous n’avez pas accès à la gestion des catégories.';
    }
    if (cause.kind === 'invalid') {
      return cause.message;
    }
  }
  return errorMessage(cause);
}

// Mémorisé tant que l'application est ouverte.
let lastType: CategoryType = 'TECHNIQUE';

export function CategoriesManager() {
  const [tree, setTree] = useState<Category[] | null>(null);
  const [universes, setUniverses] = useState<Universe[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [type, setType] = useState<CategoryType>(lastType);
  // null : fermé ; 'new' : création ; sinon la catégorie modifiée.
  const [edited, setEdited] = useState<Category | 'new' | null>(null);
  const [removed, setRemoved] = useState<Category | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    lastType = type;
  }, [type]);

  const load = useCallback(async () => {
    try {
      const [categories, list] = await Promise.all([
        categoriesApi.list(),
        // Sans univers, le formulaire garde Pêche : la liste n'est pas bloquante.
        universesApi.list().catch(() => [] as Universe[]),
      ]);
      setTree(categories);
      setUniverses(list);
    } catch (cause) {
      setError(message(cause));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Une action à la fois, puis relecture depuis le serveur. */
  async function run(action: () => Promise<unknown>) {
    if (busy.current) {
      return;
    }
    busy.current = true;
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(message(cause));
    }
    await load();
    busy.current = false;
  }

  function toggle(category: Category, isActive: boolean) {
    if (!isActive && !confirmHide(hiddenByCategory(category), 'catégorie')) {
      return;
    }
    void run(() => categoriesApi.update(category.id, { isActive }));
  }

  function move(siblings: Category[], index: number, step: -1 | 1) {
    const ids = siblings.map((sibling) => sibling.id);
    [ids[index], ids[index + step]] = [ids[index + step], ids[index]];
    void run(() => categoriesApi.reorder(ids));
  }

  const saved = () => {
    setEdited(null);
    setRemoved(null);
    void load();
  };

  const roots = tree?.filter((category) => category.type === type) ?? [];
  // Liste à plat : chaque parent suivi de ses enfants, en retrait.
  const rows = roots.flatMap((root, index) => [
    { category: root, siblings: roots, index, child: false },
    ...root.children.map((child, childIndex) => ({
      category: child,
      siblings: root.children,
      index: childIndex,
      child: true,
    })),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-title font-semibold">Catégories</h1>

      <div role="tablist" aria-label="Type" className="grid grid-cols-2 gap-2">
        {TYPES.map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            id={`tab-${value}`}
            aria-selected={type === value}
            aria-controls="categories-panel"
            tabIndex={type === value ? 0 : -1}
            onClick={() => setType(value)}
            onKeyDown={(event) => {
              if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
                const other = TYPES.find((entry) => entry !== value)!;
                setType(other);
                document.getElementById(`tab-${other}`)?.focus();
              }
            }}
            className={cn(
              'relative min-h-11 rounded-ui border border-line font-semibold',
              type === value ? 'bg-white text-brand-navy' : 'text-stock-order',
            )}
          >
            {TYPE_LABELS[value]}
            {type === value && (
              <span
                aria-hidden="true"
                className="absolute inset-x-4 bottom-0 h-1 rounded-full bg-gradient-brand"
              />
            )}
          </button>
        ))}
      </div>

      <Button fullWidth disabled={!tree} onClick={() => setEdited('new')}>
        Nouvelle catégorie
      </Button>

      {error && <Alert>{error}</Alert>}

      <OrderHint>
        Ordre d’affichage dans la boutique : utilisez les flèches pour monter ou
        descendre un élément.
      </OrderHint>

      <div
        id="categories-panel"
        role="tabpanel"
        aria-labelledby={`tab-${type}`}
      >
        {!tree && !error && (
          <div role="status" className="space-y-3">
            <span className="sr-only">Chargement…</span>
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        )}
        {tree && rows.length === 0 && <p>Aucune catégorie pour le moment.</p>}
        <ul className="space-y-2">
          {rows.map(({ category, siblings, index, child }) => (
            <li
              key={category.id}
              aria-label={category.name}
              className={cn(
                'rounded-ui border border-line bg-white p-3',
                child && 'ml-4 border-l-4 border-l-brand-teal',
              )}
            >
              <div className="flex items-center gap-2">
                {category.imageUrl ? (
                  <img
                    src={mediaUrl(category.imageUrl['400'])}
                    alt=""
                    width={40}
                    height={40}
                    loading="lazy"
                    data-testid="thumbnail"
                    className="size-10 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="size-10 shrink-0 rounded-full border border-line bg-surface"
                  />
                )}
                <p className="mr-auto min-w-0">
                  <span className="block font-semibold">{category.name}</span>
                  <span className="block text-sm text-stock-order">
                    {category.productCount} produit
                    {category.productCount > 1 ? 's' : ''}
                  </span>
                  <span className="block text-sm text-stock-order">
                    {category.publishedProductCount} produit
                    {category.publishedProductCount > 1 ? 's' : ''} publié
                    {category.publishedProductCount > 1 ? 's' : ''} en boutique
                  </span>
                </p>
                <OrderControls
                  name={category.name}
                  position={index + 1}
                  count={siblings.length}
                  onMove={(step) => move(siblings, index, step)}
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="mr-auto flex items-center gap-1">
                  <Switch
                    checked={category.isActive}
                    aria-label={`Catégorie ${category.name} active`}
                    onCheckedChange={(isActive) => toggle(category, isActive)}
                  />
                  <span className="text-sm">
                    {category.isActive ? 'Active' : 'Inactive'}
                  </span>
                </span>
                <div className="ml-auto flex gap-2">
                  <Button
                    variant="secondary"
                    className="px-2"
                    aria-label={`Modifier ${category.name}`}
                    onClick={() => setEdited(category)}
                  >
                    Modifier
                  </Button>
                  <Button
                    variant="destructive"
                    className="px-2"
                    aria-label={`Supprimer ${category.name}`}
                    onClick={() => setRemoved(category)}
                  >
                    Supprimer
                  </Button>
                </div>
              </div>
              {category.type === 'FAMILY' && (
                <Link
                  href={`/categories/${category.id}/caracteristiques`}
                  aria-label={`Caractéristiques de ${category.name}`}
                  className={buttonVariants({
                    variant: 'secondary',
                    fullWidth: true,
                    className: 'mt-2',
                  })}
                >
                  Caractéristiques
                </Link>
              )}
            </li>
          ))}
        </ul>
      </div>

      <Sheet
        open={edited !== null}
        onClose={() => setEdited(null)}
        title={edited === 'new' ? 'Nouvelle catégorie' : 'Modifier'}
      >
        {edited !== null && (
          <CategoryForm
            category={edited === 'new' ? null : edited}
            tree={tree ?? []}
            universes={universes}
            defaultType={type}
            onSaved={saved}
            onPhotoChange={() => void load()}
          />
        )}
      </Sheet>

      <Sheet
        open={removed !== null}
        onClose={() => setRemoved(null)}
        title="Supprimer la catégorie"
      >
        {removed && (
          <DeleteCategory
            category={removed}
            onCancel={() => setRemoved(null)}
            onDone={saved}
          />
        )}
      </Sheet>
    </div>
  );
}
