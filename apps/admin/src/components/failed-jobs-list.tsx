'use client';

// Tâches de fond qui ont épuisé leurs essais. Jamais de donnée personnelle
// montrée : seuls le nom de la tâche, le nombre d'essais et le message
// d'erreur (voir l'API) apparaissent.
import { Button } from '@la-sirene/ui/button';
import { Skeleton } from '@la-sirene/ui/skeleton';
import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../lib/error-message';
import {
  failedJobsApi,
  type FailedJob,
  type FailedJobDetail,
} from '../lib/failed-jobs';
import { formatDate } from '../lib/stock';
import { Alert } from './alert';
import { BackLink } from './back-link';

export function FailedJobsList() {
  const [items, setItems] = useState<FailedJob[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<FailedJobDetail | null>(null);
  const [retrying, setRetrying] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await failedJobsApi.list();
      setItems(res.items);
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function open(item: FailedJob) {
    setError(null);
    if (openId === item.id) {
      setOpenId(null);
      setDetail(null);
      return;
    }
    setOpenId(item.id);
    setDetail(null);
    try {
      setDetail(await failedJobsApi.detail(item.id));
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  async function retry(id: string) {
    setError(null);
    setRetrying(id);
    try {
      await failedJobsApi.retry(id);
      setOpenId(null);
      setDetail(null);
      await load();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setRetrying(null);
    }
  }

  return (
    <div className="space-y-3">
      <BackLink fallback="/tableau-de-bord" />
      <h1 className="text-title font-semibold">Tâches en échec</h1>
      {error && <Alert>{error}</Alert>}
      {!items && !error && (
        <div role="status" className="space-y-3">
          <span className="sr-only">Chargement…</span>
          <Skeleton className="h-20" />
        </div>
      )}
      {items?.length === 0 && (
        <p className="text-muted-foreground">
          Aucune tâche en échec pour le moment.
        </p>
      )}
      <ul aria-label="Tâches en échec" className="space-y-2">
        {items?.map((item) => (
          <li key={item.id} className="rounded-lg border p-3">
            <button
              type="button"
              className="flex w-full flex-col gap-1 text-left"
              onClick={() => void open(item)}
              aria-expanded={openId === item.id}
            >
              <span className="font-medium">{item.task ?? 'Tâche inconnue'}</span>
              <span className="text-sm text-muted-foreground">
                {formatDate(item.failedAt)} · {item.attempts ?? 0} essai(s)
              </span>
            </button>
            {openId === item.id && (
              <div className="mt-3 space-y-3 border-t pt-3">
                {!detail && (
                  <div role="status">
                    <span className="sr-only">Chargement…</span>
                    <Skeleton className="h-10" />
                  </div>
                )}
                {detail && (
                  <>
                    <p className="text-sm">{detail.message || 'Aucun message.'}</p>
                    <Button
                      variant="secondary"
                      disabled={retrying === item.id}
                      onClick={() => void retry(item.id)}
                    >
                      {retrying === item.id ? 'Relance…' : 'Relancer'}
                    </Button>
                  </>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
