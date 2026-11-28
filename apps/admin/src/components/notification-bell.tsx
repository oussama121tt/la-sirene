'use client';

// Cloche de l'en-tête : nombre de notifications non lues, relu toutes les
// 60 s et après chaque écriture. Aucune requête quand l'onglet est caché.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { DATA_CHANGED } from '../lib/api';
import { notificationsApi } from '../lib/stock';

const PERIOD_MS = 60_000;

export function NotificationBell() {
  const [count, setCount] = useState(0);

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

  const label = count
    ? `Notifications, ${count} non lue${count > 1 ? 's' : ''}`
    : 'Notifications';

  return (
    <Link
      href="/notifications"
      aria-label={label}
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
    </Link>
  );
}
