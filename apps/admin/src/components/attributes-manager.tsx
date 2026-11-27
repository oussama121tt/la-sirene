'use client';

import { Badge } from '@la-sirene/ui/badge';
import { Button, buttonVariants } from '@la-sirene/ui/button';
import { Sheet } from '@la-sirene/ui/sheet';
import { Skeleton } from '@la-sirene/ui/skeleton';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../lib/api';
import {
  attributesApi,
  TYPE_NAMES,
  type Attribute,
  type AttributeList,
} from '../lib/attributes';
import { errorMessage } from '../lib/error-message';
import { Alert } from './alert';
import { AttributeForm } from './attribute-form';
import { ConfirmDelete } from './confirm-delete';

function message(cause: unknown): string {
  if (cause instanceof ApiError) {
    if (cause.kind === 'forbidden') {
      return 'Vous n’avez pas accès à la gestion du catalogue.';
    }
    if (cause.kind === 'invalid') {
      return cause.message;
    }
  }
  return errorMessage(cause);
}

function Summary({ attribute }: { attribute: Attribute }) {
  return (
    <div className="min-w-0 space-y-1">
      <p className="font-semibold">{attribute.label}</p>
      <p className="text-sm text-stock-order">
        {TYPE_NAMES[attribute.type]}
        {attribute.unit ? ` · ${attribute.unit}` : ''}
      </p>
      <p className="flex flex-wrap gap-1">
        {attribute.level === 'VARIANT' && <Badge>Variante</Badge>}
        {attribute.filterable && <Badge tone="onOrder">Filtrable</Badge>}
        {attribute.required && <Badge tone="incoming">Obligatoire</Badge>}
      </p>
    </div>
  );
}

export function AttributesManager({ categoryId }: { categoryId: string }) {
  const [list, setList] = useState<AttributeList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [edited, setEdited] = useState<Attribute | 'new' | null>(null);
  const [removed, setRemoved] = useState<Attribute | null>(null);
  const busy = useRef(false);

  const load = useCallback(async () => {
    try {
      setList(await attributesApi.list(categoryId));
    } catch (cause) {
      setError(message(cause));
    }
  }, [categoryId]);

  useEffect(() => {
    void load();
  }, [load]);

  const inherited = list?.attributes.filter((a) => a.inherited) ?? [];
  const own = list?.attributes.filter((a) => !a.inherited) ?? [];

  async function move(from: number, to: number) {
    if (busy.current) {
      return;
    }
    busy.current = true;
    setError(null);
    const ids = own.map((attribute) => attribute.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    try {
      await attributesApi.reorder(categoryId, ids);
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
      <Link href="/categories" className={buttonVariants({ variant: 'ghost' })}>
        ← Catégories
      </Link>
      <div>
        <h1 className="text-title font-semibold">Caractéristiques</h1>
        {list && <p className="text-stock-order">{list.category.name}</p>}
      </div>
      <Button fullWidth disabled={!list} onClick={() => setEdited('new')}>
        Nouvelle caractéristique
      </Button>
      {error && <Alert>{error}</Alert>}
      {!list && !error && (
        <div role="status" className="space-y-3">
          <span className="sr-only">Chargement…</span>
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      )}
      {list && list.attributes.length === 0 && (
        <p>Aucune caractéristique pour le moment.</p>
      )}

      <ul className="space-y-2">
        {inherited.map((attribute) => (
          <li
            key={attribute.id}
            aria-label={attribute.label}
            className="rounded-ui border border-dashed border-line bg-surface p-3"
          >
            <Summary attribute={attribute} />
            <p className="mt-1 text-sm italic">
              Héritée de {attribute.inheritedFrom}
            </p>
          </li>
        ))}
        {own.map((attribute, index) => (
          <li
            key={attribute.id}
            aria-label={attribute.label}
            className="rounded-ui border border-line bg-white p-3"
          >
            <div className="flex items-start justify-between gap-2">
              <Summary attribute={attribute} />
              <div className="flex shrink-0 gap-2">
                <Button
                  variant="secondary"
                  className="px-2"
                  aria-label={`Monter ${attribute.label}`}
                  disabled={index === 0}
                  onClick={() => void move(index, index - 1)}
                >
                  <span aria-hidden="true">↑</span>
                </Button>
                <Button
                  variant="secondary"
                  className="px-2"
                  aria-label={`Descendre ${attribute.label}`}
                  disabled={index === own.length - 1}
                  onClick={() => void move(index, index + 1)}
                >
                  <span aria-hidden="true">↓</span>
                </Button>
              </div>
            </div>
            <div className="mt-2 flex justify-end gap-2">
              <Button
                variant="secondary"
                className="px-2"
                aria-label={`Modifier ${attribute.label}`}
                onClick={() => setEdited(attribute)}
              >
                Modifier
              </Button>
              <Button
                variant="destructive"
                className="px-2"
                aria-label={`Supprimer ${attribute.label}`}
                onClick={() => setRemoved(attribute)}
              >
                Supprimer
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <Sheet
        open={edited !== null}
        onClose={() => setEdited(null)}
        title={
          edited === 'new'
            ? 'Nouvelle caractéristique'
            : 'Modifier la caractéristique'
        }
      >
        {edited !== null && (
          <AttributeForm
            categoryId={categoryId}
            attribute={edited === 'new' ? null : edited}
            onSaved={saved}
          />
        )}
      </Sheet>
      <Sheet
        open={removed !== null}
        onClose={() => setRemoved(null)}
        title="Supprimer la caractéristique"
      >
        {removed && (
          <ConfirmDelete
            question={`Supprimer définitivement « ${removed.label} » ?`}
            remove={() => attributesApi.remove(categoryId, removed.id)}
            onCancel={() => setRemoved(null)}
            onDone={saved}
          />
        )}
      </Sheet>
    </div>
  );
}
