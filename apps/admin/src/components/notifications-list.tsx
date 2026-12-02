'use client';

import { Button } from '@la-sirene/ui/button';
import { Skeleton } from '@la-sirene/ui/skeleton';
import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../lib/error-message';
import { notificationsApi, type Notification } from '../lib/stock';
import { Alert } from './alert';
import { useAdmin } from './auth-gate';
import { BackLink } from './back-link';
import { NotificationItem } from './notification-item';

export function NotificationsList() {
  const { role } = useAdmin();
  // SUPPORT consulte : « lu » vaut pour toute l'équipe.
  const canMark = role !== 'SUPPORT';
  const [items, setItems] = useState<Notification[] | null>(null);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const results = await Promise.all(
        Array.from({ length: pages }, (_, i) => notificationsApi.list(i + 1)),
      );
      setItems(results.flatMap((result) => result.items));
      setTotal(results[0].total);
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }, [pages]);

  useEffect(() => {
    void load();
  }, [load]);

  async function mark(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(errorMessage(cause));
    }
    await load();
  }

  return (
    <div className="space-y-3">
      <BackLink fallback="/tableau-de-bord" />
      <h1 className="text-title font-semibold">Notifications</h1>
      {canMark && (
        <Button
          variant="secondary"
          fullWidth
          disabled={!items?.some((item) => !item.read)}
          onClick={() => void mark(() => notificationsApi.readAll())}
        >
          Tout marquer comme lu
        </Button>
      )}
      {error && <Alert>{error}</Alert>}
      {!items && !error && (
        <div role="status" className="space-y-3">
          <span className="sr-only">Chargement…</span>
          <Skeleton className="h-20" />
        </div>
      )}
      {items?.length === 0 && <p>Aucune notification.</p>}
      <ul aria-label="Notifications" className="space-y-2">
        {items?.map((item) => (
          <NotificationItem
            key={item.id}
            item={item}
            canMark={canMark}
            onOpen={(opened) => {
              // Un clic sur une action vaut lecture ; la navigation n'attend pas.
              if (canMark && !opened.read) {
                void notificationsApi.read(opened.id).catch(() => {});
              }
            }}
            onMarkRead={(marked) =>
              void mark(() => notificationsApi.read(marked.id))
            }
          />
        ))}
      </ul>
      {items && items.length < total && (
        <Button
          variant="secondary"
          fullWidth
          onClick={() => setPages((count) => count + 1)}
        >
          Afficher plus
        </Button>
      )}
    </div>
  );
}
