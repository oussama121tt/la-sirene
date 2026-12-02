'use client';

// Cloche de l'en-tête : nombre de notifications non lues (relu toutes les 60 s
// et après chaque écriture, jamais quand l'onglet est caché) et panneau des
// dernières notifications. Ouvrir le panneau ne marque rien comme lu.
import { Button } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import { Skeleton } from '@la-sirene/ui/skeleton';
import Link from 'next/link';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { DATA_CHANGED } from '../lib/api';
import { errorMessage } from '../lib/error-message';
import { notificationsApi, type Notification } from '../lib/stock';
import { useIsDesktop } from '../lib/use-media';
import { Alert } from './alert';
import { useAdmin } from './auth-gate';
import { NotificationItem } from './notification-item';

const PERIOD_MS = 60_000;
/** Les notifications les plus récentes montrées dans le panneau. */
export const PANEL_SIZE = 5;

export function NotificationPanel({
  panelId,
  onNavigate,
}: {
  panelId: string;
  onNavigate: () => void;
}) {
  const { role } = useAdmin();
  const canMark = role !== 'SUPPORT';
  const [items, setItems] = useState<Notification[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems((await notificationsApi.list(1, PANEL_SIZE)).items);
      setError(null);
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }, []);

  useEffect(() => {
    void load();
    // Une lecture faite ailleurs (page, autre action) remet le panneau à jour.
    window.addEventListener(DATA_CHANGED, load);
    return () => window.removeEventListener(DATA_CHANGED, load);
  }, [load]);

  return (
    <div id={panelId} className="space-y-3 p-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-heading font-semibold text-brand-navy">
          Notifications
        </h2>
        {canMark && (
          <Button
            variant="secondary"
            disabled={!items?.some((item) => !item.read)}
            onClick={() =>
              void notificationsApi
                .readAll()
                .then(load, (cause: unknown) => setError(errorMessage(cause)))
            }
          >
            Tout marquer comme lu
          </Button>
        )}
      </div>
      {error && <Alert>{error}</Alert>}
      {!items && !error && (
        <div role="status" className="space-y-2">
          <span className="sr-only">Chargement…</span>
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      )}
      {items?.length === 0 && <p>Aucune notification</p>}
      {items && items.length > 0 && (
        <ul aria-label="Dernières notifications" className="space-y-2">
          {items.map((item) => (
            <NotificationItem
              key={item.id}
              item={item}
              canMark={canMark}
              compact
              onOpen={(opened) => {
                if (canMark && !opened.read) {
                  void notificationsApi.read(opened.id).catch(() => {});
                }
                onNavigate();
              }}
              onMarkRead={(marked) =>
                void notificationsApi.read(marked.id).then(load, () => {})
              }
            />
          ))}
        </ul>
      )}
      <Link
        href="/notifications"
        onClick={onNavigate}
        className="flex min-h-11 items-center justify-center rounded-ui font-semibold text-brand-teal underline-offset-2 hover:underline"
      >
        Voir toutes les notifications
      </Link>
    </div>
  );
}

export function NotificationBell() {
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const desktop = useIsDesktop();
  const panelId = useId();
  const bell = useRef<HTMLButtonElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let alive = true;
    const refresh = () => {
      if (document.hidden) {
        return;
      }
      notificationsApi.unreadCount().then(
        (result) => {
          if (alive) {
            setCount(result.count);
          }
        },
        // Un échec ponctuel n'a pas à s'afficher.
        () => {},
      );
    };
    refresh();
    const timer = setInterval(refresh, PERIOD_MS);
    window.addEventListener(DATA_CHANGED, refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener(DATA_CHANGED, refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const close = useCallback((giveFocusBack = true) => {
    setOpen(false);
    if (giveFocusBack) {
      bell.current?.focus();
    }
  }, []);

  // Ordinateur : Échap et un clic à l'extérieur ferment le menu.
  useEffect(() => {
    if (!open || !desktop) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) {
        close(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open, desktop, close]);

  // Téléphone : un <dialog> modal, focus piégé, Échap natif.
  useEffect(() => {
    const dialog = sheet.current;
    if (!dialog || desktop) {
      return;
    }
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, desktop]);

  const label = count
    ? `Notifications, ${count} non lue${count > 1 ? 's' : ''}`
    : 'Notifications';

  return (
    <div ref={wrapper} className="relative">
      <button
        ref={bell}
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
        className="relative flex size-11 shrink-0 items-center justify-center rounded-ui focus-visible:outline-white"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-6 fill-none stroke-current stroke-2"
        >
          <path d="M6 16V10a6 6 0 0 1 12 0v6l2 2H4l2-2Zm4 4a2 2 0 0 0 4 0" />
        </svg>
        {count > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-0 right-0 min-w-5 rounded-full bg-brand-orange-dark px-1 text-center text-xs font-bold text-white"
          >
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {open && desktop && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute top-full right-0 z-30 mt-2 max-h-[80dvh] w-[380px] max-w-[calc(100vw-1rem)] overflow-y-auto rounded-ui border border-line bg-white text-ink shadow-lg"
        >
          <NotificationPanel
            panelId={panelId}
            onNavigate={() => close(false)}
          />
        </div>
      )}

      {!desktop && (
        <dialog
          ref={sheet}
          aria-label="Notifications"
          onClose={() => setOpen(false)}
          onClick={(event) => {
            // Un toucher sur le fond ferme le panneau.
            if (event.target === event.currentTarget) {
              close();
            }
          }}
          className={cn(
            'px-safe fixed top-auto bottom-0 mx-auto my-0 max-h-[90dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-ui bg-white pb-[calc(1rem+env(safe-area-inset-bottom))] text-ink backdrop:bg-ink/50 open:animate-slide-up',
          )}
        >
          {open && (
            <>
              <div className="sticky top-0 z-10 flex justify-end bg-white pt-2">
                <Button variant="ghost" onClick={() => close()}>
                  Fermer
                </Button>
              </div>
              <NotificationPanel
                panelId={panelId}
                onNavigate={() => close(false)}
              />
            </>
          )}
        </dialog>
      )}
    </div>
  );
}
