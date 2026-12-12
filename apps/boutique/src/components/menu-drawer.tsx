'use client';

import { buttonVariants } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { useState } from 'react';
import type { MenuData, MenuUniverse } from '../lib/menu';
import { phoneHref } from '../lib/shop';
import { useShop } from './shop-provider';
import { CategoryImage } from './category-image';
import { Icon } from './catalogue/icons';

const ROW =
  'flex min-h-11 items-center gap-3 rounded-ui text-base font-semibold text-brand-navy hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-teal';

function Group({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-1">
      <h2 className="font-display text-heading font-semibold text-brand-teal">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Une famille ; ses sous-familles se déplient sous elle. */
function Family({
  family,
  onNavigate,
}: {
  family: MenuUniverse['families'][number];
  onNavigate: () => void;
}) {
  const [open, setOpen] = useState(false);
  const panel = `famille-${family.slug}`;
  return (
    <li>
      <div className="flex items-center">
        <Link
          href={`/categorie/${family.slug}`}
          onClick={onNavigate}
          className={cn(ROW, 'min-w-0 flex-1')}
        >
          <span data-name className="min-w-0 wrap-anywhere">
            {family.name}
          </span>
        </Link>
        {family.children.length > 0 && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panel}
            aria-label={`Sous-familles de ${family.name}`}
            onClick={() => setOpen((value) => !value)}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-ui text-brand-navy hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-teal"
          >
            <span
              aria-hidden="true"
              className={cn(
                'transition-transform duration-150 ease-brand motion-reduce:transition-none',
                open && 'rotate-90',
              )}
            >
              <Icon name="next" />
            </span>
          </button>
        )}
      </div>
      {open && (
        <ul id={panel} className="animate-reveal border-l-2 border-line pl-3">
          {family.children.map((child) => (
            <li key={child.slug}>
              <Link
                href={`/categorie/${child.slug}`}
                onClick={onNavigate}
                className={cn(ROW, 'font-normal')}
              >
                <span data-name className="min-w-0 wrap-anywhere">
                  {child.name}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/**
 * Un univers : son nom mène à sa page ; la flèche déplie ses familles
 * (et, pour Pêche, ses techniques).
 */
function Universe({
  universe,
  onNavigate,
}: {
  universe: MenuUniverse;
  onNavigate: () => void;
}) {
  const [open, setOpen] = useState(false);
  const panel = `univers-${universe.slug}`;
  return (
    <li>
      <div className="flex items-center">
        <Link
          href={`/univers/${universe.slug}`}
          onClick={onNavigate}
          className={cn(ROW, 'min-w-0 flex-1 font-display text-heading')}
        >
          <span data-name className="min-w-0 wrap-anywhere">
            {universe.name}
          </span>
        </Link>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panel}
          aria-label={`Familles de l’univers ${universe.name}`}
          onClick={() => setOpen((value) => !value)}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-ui text-brand-navy hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-teal"
        >
          <span
            aria-hidden="true"
            className={cn(
              'transition-transform duration-150 ease-brand motion-reduce:transition-none',
              open && 'rotate-90',
            )}
          >
            <Icon name="next" />
          </span>
        </button>
      </div>
      {open && (
        <div
          id={panel}
          className="animate-reveal space-y-2 border-l-2 border-line pl-3"
        >
          {universe.families.length > 0 && (
            <ul aria-label={`Familles ${universe.name}`}>
              {universe.families.map((family) => (
                <Family
                  key={family.slug}
                  family={family}
                  onNavigate={onNavigate}
                />
              ))}
            </ul>
          )}
          {universe.techniques.length > 0 && (
            <ul aria-label={`Techniques ${universe.name}`}>
              {universe.techniques.map((technique) => (
                <li key={technique.slug}>
                  <Link
                    href={`/categorie/${technique.slug}`}
                    onClick={onNavigate}
                    className={ROW}
                  >
                    <CategoryImage
                      image={technique.image}
                      name={technique.name}
                      className="size-9 p-[2px]"
                    />
                    <span data-name className="min-w-0 wrap-anywhere">
                      {technique.name}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

/** Le contenu du tiroir : le catalogue, puis les pages d'information. */
export function MenuContent({
  menu,
  onNavigate,
}: {
  menu: MenuData | null;
  onNavigate: () => void;
}) {
  const shop = useShop();
  return (
    <nav aria-label="Menu" className="mt-4 space-y-5">
      {menu && menu.universes.length > 0 && (
        <ul aria-label="Univers" className="space-y-1">
          {menu.universes.map((universe) => (
            <Universe
              key={universe.slug}
              universe={universe}
              onNavigate={onNavigate}
            />
          ))}
        </ul>
      )}
      {/* Sans univers (panne partielle), les techniques et familles à plat. */}
      {menu && menu.universes.length === 0 && menu.techniques.length > 0 && (
        <Group title="Techniques">
          <ul>
            {menu.techniques.map((technique) => (
              <li key={technique.slug}>
                <Link
                  href={`/categorie/${technique.slug}`}
                  onClick={onNavigate}
                  className={ROW}
                >
                  <CategoryImage
                    image={technique.image}
                    name={technique.name}
                    className="size-9 p-[2px]"
                  />
                  <span data-name className="min-w-0 wrap-anywhere">
                    {technique.name}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Group>
      )}
      {menu && menu.universes.length === 0 && menu.families.length > 0 && (
        <Group title="Familles">
          <ul>
            {menu.families.map((family) => (
              <Family
                key={family.slug}
                family={family}
                onNavigate={onNavigate}
              />
            ))}
          </ul>
        </Group>
      )}
      {menu && menu.brands.length > 0 && (
        <Group title="Marques">
          <ul>
            {menu.brands.map((brand) => (
              <li key={brand.slug}>
                <Link
                  href={`/marque/${brand.slug}`}
                  onClick={onNavigate}
                  className={ROW}
                >
                  <span data-name className="min-w-0 wrap-anywhere">
                    {brand.name}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Group>
      )}
      <ul className="space-y-1">
        <li>
          <Link
            href="/promos"
            onClick={onNavigate}
            className={cn(ROW, 'text-brand-orange-dark')}
          >
            Promos
          </Link>
        </li>
      </ul>
      <ul className="space-y-1 border-t border-line pt-3">
        {[
          ['/livraison-paiement', 'Livraison et paiement'],
          ['/contact', 'Contact'],
          ['/a-propos', 'À propos'],
        ].map(([href, label]) => (
          <li key={href}>
            <Link href={href} onClick={onNavigate} className={ROW}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
      {shop.phone && (
        <a
          href={phoneHref(shop.phone)}
          className={buttonVariants({ fullWidth: true, size: 'lg' })}
        >
          Appeler
        </a>
      )}
    </nav>
  );
}
