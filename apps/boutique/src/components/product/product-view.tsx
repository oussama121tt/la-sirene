'use client';

import { buttonVariants } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import type { ProductData } from '../../lib/api/types';
import { parseDescription } from '../../lib/description';
import { phoneHref } from '../../lib/shop';
import { useCart } from '../cart-provider';
import {
  AddToCartButton,
  type AddToCartState,
} from '../commande/AddToCartButton';
import { useShop } from '../shop-provider';
import {
  chooseValue,
  choiceAxes,
  fixedAxes,
  defaultVariant,
  isAvailable,
  selectionOf,
  variantBySku,
} from '../../lib/variants';
import { Accordion, type AccordionItem } from '../catalogue/Accordion';
import { Breadcrumb } from '../catalogue/Breadcrumb';
import { ImageGallery } from '../catalogue/ImageGallery';
import { Price } from '../catalogue/Price';
import { SpecsTable } from '../catalogue/SpecsTable';
import { StockStatusLabel } from '../catalogue/StockStatusLabel';
import { VariantSelector } from '../catalogue/VariantSelector';

/** La description : du texte, rendu en éléments React (jamais de HTML). */
export function Description({ text }: { text: string | null }) {
  const blocks = parseDescription(text);
  return (
    <div className="max-w-prose space-y-3">
      {blocks.map((block, index) =>
        block.type === 'list' ? (
          <ul key={index} className="list-disc space-y-1 pl-5">
            {block.items.map((item, position) => (
              <li key={position} className="wrap-anywhere">
                {item}
              </li>
            ))}
          </ul>
        ) : (
          <p key={index} className="wrap-anywhere">
            {block.text}
          </p>
        ),
      )}
    </div>
  );
}

/** Action principale provisoire : commander par téléphone. */
function OrderAction({
  outOfStock,
  sku,
  compact = false,
}: {
  outOfStock: boolean;
  sku: string | null;
  compact?: boolean;
}) {
  const shop = useShop();
  // Sans numéro dans les réglages, il n'y a personne à appeler : rien à montrer.
  if (!shop.phone) return null;
  const label = outOfStock
    ? 'Appelez-nous pour connaître la date de retour'
    : compact
      ? 'Commander'
      : 'Commander par téléphone';
  return (
    <a
      href={phoneHref(shop.phone)}
      className={buttonVariants({
        variant: outOfStock ? 'secondary' : 'primary',
        size: 'lg',
        fullWidth: !compact,
        className: compact ? 'shrink-0 text-base' : 'text-center',
      })}
      aria-label={
        sku && !outOfStock ? `${label} (référence ${sku})` : undefined
      }
    >
      {label}
    </a>
  );
}

/** Ajoute la variante choisie au panier (recalculé par le serveur ensuite). */
function AddToCart({
  variantId,
  outOfStock,
}: {
  variantId: string | null;
  outOfStock: boolean;
}) {
  const { add } = useCart();
  const [state, setState] = useState<AddToCartState>('idle');

  useEffect(() => {
    // Le choix de déclinaison change : on ne garde pas « Ajouté » affiché
    // pour un autre produit.
    setState('idle');
  }, [variantId]);

  if (!variantId) return null;

  return (
    <AddToCartButton
      state={outOfStock ? 'disabled' : state}
      onClick={() => {
        add(variantId);
        setState('added');
        window.setTimeout(() => setState('idle'), 2000);
      }}
    />
  );
}

export function ProductView({
  product,
  initialSku,
}: {
  product: ProductData;
  initialSku: string | null;
}) {
  const router = useRouter();
  const shop = useShop();
  const [, start] = useTransition();
  const { variants } = product;
  const initial =
    variantBySku(variants, initialSku) ?? defaultVariant(variants);
  const [sku, setSku] = useState(initial?.sku ?? null);
  // Un autre « ?v= » (retour, lien partagé) remplace le choix.
  useEffect(() => setSku(initial?.sku ?? null), [initial?.sku]);

  const variant = variants.find((entry) => entry.sku === sku) ?? null;
  const axes = choiceAxes(product.axes);
  const fixed = fixedAxes(product.axes);
  const selection = variant ? selectionOf(variant, product.axes) : {};

  const choose = (key: string, value: unknown) => {
    const next = chooseValue(variants, selection, key, value);
    if (!next || next.sku === sku) return;
    setSku(next.sku);
    start(() =>
      router.replace(`?v=${encodeURIComponent(next.sku)}`, { scroll: false }),
    );
  };

  // La barre fixe apparaît quand le bouton principal est sorti par le haut
  // (le défilement est écouté : un saut de page ne franchit aucun seuil).
  const action = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const element = action.current;
    if (!element) return;
    let frame = 0;
    const update = () => setStuck(element.getBoundingClientRect().bottom < 0);
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const status = variant?.stockStatus ?? product.stockStatus;
  const outOfStock = status === 'OUT_OF_STOCK';

  // Sans description complète, le résumé en tient lieu.
  const descriptionText = product.description || product.shortDescription;
  const specs = [
    ...product.attributes,
    ...(variant?.attributesFormatted ?? []),
  ];
  const items: AccordionItem[] = [
    ...(parseDescription(descriptionText).length
      ? [
          {
            id: 'description',
            title: 'Description',
            defaultOpen: true,
            content: <Description text={descriptionText} />,
          },
        ]
      : []),
    ...(specs.length
      ? [
          {
            id: 'caracteristiques',
            title: 'Caractéristiques',
            content: <SpecsTable rows={specs} />,
          },
        ]
      : []),
    {
      id: 'livraison',
      title: 'Livraison et paiement',
      content: (
        <div className="max-w-prose space-y-2">
          <p>
            Livraison partout en Tunisie. Vous payez à la réception de votre
            commande.
          </p>
          <Link
            href="/livraison-paiement"
            className="inline-flex min-h-11 items-center font-semibold text-brand-teal"
          >
            Détails de la livraison et du paiement
          </Link>
        </div>
      ),
    },
  ];

  const family = product.family;
  const crumbs = [
    { label: 'Accueil', href: '/' },
    ...(family?.universe
      ? [
          {
            label: family.universe.name,
            href: `/univers/${family.universe.slug}`,
          },
        ]
      : []),
    ...(family?.parents ?? []).map((parent) => ({
      label: parent.name,
      href: `/categorie/${parent.slug}`,
    })),
    ...(family
      ? [{ label: family.name, href: `/categorie/${family.slug}` }]
      : []),
    { label: product.name },
  ];

  return (
    <div className="space-y-6">
      <Breadcrumb items={crumbs} />

      <div className="space-y-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-10 lg:space-y-0">
        <ImageGallery images={product.images} productName={product.name} />

        <div className="min-w-0 space-y-4 lg:sticky lg:top-4">
          <div className="space-y-1">
            {product.brand && (
              <Link
                prefetch={false}
                href={`/marque/${product.brand.slug}`}
                className="inline-flex min-h-11 items-center font-semibold text-brand-teal"
              >
                {product.brand.name}
              </Link>
            )}
            <h1 className="font-display text-title font-semibold wrap-anywhere text-brand-navy">
              {product.name}
            </h1>
            {variant && (
              <p className="text-sm text-stock-order">Réf. {variant.sku}</p>
            )}
          </div>

          <div className="space-y-1">
            {variant ? (
              <Price
                price={variant.price}
                compareAtPrice={variant.compareAtPrice}
                size="lg"
              />
            ) : (
              <p className="flex items-baseline gap-2">
                <span className="text-stock-order">À partir de</span>
                <Price price={product.price} size="lg" />
              </p>
            )}
            <StockStatusLabel status={status} />
          </div>

          {/* Un seul choix possible : la valeur reste visible, sans sélecteur. */}
          {fixed.length > 0 && (
            <ul
              aria-label="Caractéristiques de la déclinaison"
              className="space-y-1"
            >
              {fixed.map((axis) => (
                <li key={axis.key} className="text-sm text-stock-order">
                  {axis.label} :{' '}
                  <strong className="font-semibold text-ink">
                    {axis.options[0].label}
                  </strong>
                </li>
              ))}
            </ul>
          )}

          {axes.map((axis) => {
            const chosen = axis.options.findIndex((option) =>
              Object.is(option.value, selection[axis.key]),
            );
            return (
              <VariantSelector
                key={axis.key}
                label={axis.label}
                value={chosen >= 0 ? String(chosen) : null}
                options={axis.options.map((option, index) => ({
                  id: String(index),
                  label: option.label,
                  stockStatus:
                    chooseValue(variants, selection, axis.key, option.value)
                      ?.stockStatus ?? 'OUT_OF_STOCK',
                  disabled: !isAvailable(
                    variants,
                    selection,
                    axis.key,
                    option.value,
                  ),
                }))}
                onChange={(id) =>
                  choose(axis.key, axis.options[Number(id)]?.value)
                }
              />
            );
          })}

          <div ref={action} className="space-y-2">
            <AddToCart
              variantId={variant?.id ?? null}
              outOfStock={outOfStock}
            />
            <OrderAction outOfStock={outOfStock} sku={variant?.sku ?? null} />
            {shop.phone && variant && !outOfStock && (
              <p className="text-sm text-stock-order">
                Indiquez la référence {variant.sku} lors de votre appel.
              </p>
            )}
          </div>

          <ul className="space-y-1 rounded-ui border border-line bg-surface p-3 text-sm">
            <li>Livraison partout en Tunisie</li>
            <li>Paiement à la livraison</li>
            <li>
              <Link
                href="/livraison-paiement"
                className="inline-flex min-h-11 items-center font-semibold text-brand-teal"
              >
                Livraison et paiement
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <Accordion items={items} />

      {/* Barre fixe : au-dessus de la barre du bas, zone sûre comprise. */}
      <div
        data-testid="barre-fixe"
        inert={!stuck}
        className={cn(
          'fixed inset-x-0 bottom-[calc(var(--bottom-nav-height,4rem)+env(safe-area-inset-bottom))] z-10 flex items-center justify-between gap-3 border-t border-line bg-white py-2 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] transition-[transform,opacity] duration-200 ease-brand motion-reduce:transition-none lg:hidden',
          stuck
            ? 'translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-full opacity-0',
        )}
      >
        <div className="min-w-0">
          {variant && (
            <Price
              price={variant.price}
              compareAtPrice={variant.compareAtPrice}
              hideBadge
              size="md"
            />
          )}
        </div>
        <OrderAction
          outOfStock={outOfStock}
          sku={variant?.sku ?? null}
          compact
        />
      </div>
    </div>
  );
}
