'use client';

import { Button } from '@la-sirene/ui/button';
import { useState } from 'react';
import { ApiError } from '../lib/api';
import { categoriesApi, type Category } from '../lib/categories';
import { errorMessage } from '../lib/error-message';
import { Alert } from './alert';

/** Confirmation, puis proposition de désactiver si l'API refuse (409). */
export function DeleteCategory({
  category,
  onCancel,
  onDone,
}: {
  category: Category;
  onCancel: () => void;
  onDone: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  const [pending, setPending] = useState(false);

  async function run(action: () => Promise<unknown>) {
    setPending(true);
    setError(null);
    try {
      await action();
      onDone();
    } catch (cause) {
      const api = cause instanceof ApiError ? cause : null;
      setRefused(api?.status === 409);
      setError(api?.kind === 'invalid' ? api.message : errorMessage(cause));
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      {error ? (
        <Alert>{error}</Alert>
      ) : (
        <p>Supprimer définitivement « {category.name} » ?</p>
      )}
      {refused && category.isActive && (
        <Button
          fullWidth
          loading={pending}
          onClick={() =>
            run(() => categoriesApi.update(category.id, { isActive: false }))
          }
        >
          Désactiver à la place
        </Button>
      )}
      {!refused && (
        <Button
          variant="destructiveSolid"
          fullWidth
          loading={pending}
          onClick={() => run(() => categoriesApi.remove(category.id))}
        >
          Confirmer la suppression
        </Button>
      )}
      <Button variant="secondary" fullWidth onClick={onCancel}>
        Annuler
      </Button>
    </div>
  );
}
