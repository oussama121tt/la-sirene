'use client';

// Page « Stock » : trois onglets, gardés en mémoire une fois ouverts (une
// réception en cours n'est pas perdue en consultant l'historique).
import { cn } from '@la-sirene/ui/cn';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAdmin } from '../auth-gate';
import { History, type HistoryTarget } from './history';
import { Reception } from './reception';
import { StockState } from './stock-state';

const TABS = {
  etat: 'État du stock',
  reception: 'Réception',
  historique: 'Historique',
} as const;

type Tab = keyof typeof TABS;

export function StockScreen() {
  const { role } = useAdmin();
  const canOperate = role !== 'SUPPORT';
  const admin = role === 'ADMIN';
  const params = useSearchParams();
  const tabs = (Object.keys(TABS) as Tab[]).filter(
    (tab) => canOperate || tab !== 'reception',
  );
  const requested = params.get('onglet') as Tab;
  const [tab, setTab] = useState<Tab>(
    tabs.includes(requested) ? requested : 'etat',
  );
  const [visited, setVisited] = useState<Tab[]>([tab]);
  const [version, setVersion] = useState(0);
  const variantId = params.get('variante');
  // « variante » désigne l'historique d'une variante (onglet Historique) ou,
  // pour une alerte, la variante à corriger (onglet État du stock).
  const history = requested === 'historique';
  const initial: HistoryTarget | null =
    variantId && history
      ? { variantId, name: params.get('nom') ?? 'Variante choisie' }
      : null;

  // Un lien d'alerte (/stock?variante=…) ramène à l'état du stock, même si
  // l'écran était déjà ouvert sur un autre onglet.
  useEffect(() => {
    if (variantId && !history) {
      setTab('etat');
      setVisited((list) => (list.includes('etat') ? list : [...list, 'etat']));
    }
  }, [variantId, history]);

  function open(next: Tab) {
    setTab(next);
    setVisited((list) => (list.includes(next) ? list : [...list, next]));
    window.history.replaceState(null, '', `/stock?onglet=${next}`);
  }

  return (
    <div data-wide className="space-y-3">
      <h1 className="text-title font-semibold">Stock</h1>
      <div role="tablist" aria-label="Stock" className="flex flex-wrap gap-2">
        {tabs.map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            id={`tab-${value}`}
            aria-selected={tab === value}
            aria-controls={`panel-${value}`}
            tabIndex={tab === value ? 0 : -1}
            onClick={() => open(value)}
            onKeyDown={(event) => {
              const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
              if (step) {
                const next =
                  tabs[
                    (tabs.indexOf(value) + step + tabs.length) % tabs.length
                  ];
                open(next);
                document.getElementById(`tab-${next}`)?.focus();
              }
            }}
            className={cn(
              'relative min-h-11 flex-auto rounded-ui border border-line px-3 font-semibold',
              tab === value ? 'bg-white text-brand-navy' : 'text-stock-order',
            )}
          >
            {TABS[value]}
            {tab === value && (
              <span
                aria-hidden="true"
                className="absolute inset-x-4 bottom-0 h-1 rounded-full bg-gradient-brand"
              />
            )}
          </button>
        ))}
      </div>
      {tabs.map((value) => (
        <div
          key={value}
          role="tabpanel"
          id={`panel-${value}`}
          aria-labelledby={`tab-${value}`}
          hidden={tab !== value}
        >
          {visited.includes(value) &&
            (value === 'etat' ? (
              <StockState
                canOperate={canOperate}
                admin={admin}
                version={version}
                focusId={history ? null : variantId}
              />
            ) : value === 'reception' ? (
              <Reception
                admin={admin}
                onReceived={() => setVersion((count) => count + 1)}
              />
            ) : (
              <History initial={initial} version={version} />
            ))}
        </div>
      ))}
    </div>
  );
}
