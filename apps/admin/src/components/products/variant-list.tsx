import { Button } from '@la-sirene/ui/button';
import { Switch } from '@la-sirene/ui/switch';
import type { ReactNode } from 'react';
import { formatPrice } from '../../lib/money';
import type { Variant } from '../../lib/products';
import { VariantStockBadge } from './badges';

export function VariantList({
  variants,
  readOnly,
  draft,
  stockActions,
  onMove,
  onToggle,
  onEdit,
  onCopy,
  onRemove,
}: {
  variants: Variant[];
  readOnly: boolean;
  draft: boolean;
  /** « Corriger » et « Historique », selon le rôle. */
  stockActions: (variant: Variant) => ReactNode;
  onMove: (from: number, to: number) => void;
  onToggle: (variant: Variant, isActive: boolean) => void;
  onEdit: (variant: Variant) => void;
  onCopy: (variant: Variant) => void;
  onRemove: (variant: Variant) => void;
}) {
  return (
    <ul aria-label="Variantes" className="space-y-2">
      {variants.map((variant, index) => {
        const name = variant.label || variant.sku;
        return (
          <li
            key={variant.id}
            aria-label={name}
            className="min-w-0 space-y-2 rounded-ui border border-line p-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold">{name}</p>
                <p className="text-sm text-stock-order">{variant.sku}</p>
                <p>
                  {variant.price ? formatPrice(variant.price) : 'Sans prix'}
                </p>
                <p className="flex flex-wrap items-center gap-2">
                  <span className="text-sm">Stock : {variant.stock}</span>
                  <VariantStockBadge variant={variant} draft={draft} />
                </p>
              </div>
              {!readOnly && (
                <div className="flex shrink-0 gap-2">
                  <Button
                    variant="secondary"
                    className="px-2"
                    aria-label={`Monter la variante ${name}`}
                    disabled={index === 0}
                    onClick={() => onMove(index, index - 1)}
                  >
                    <span aria-hidden="true">↑</span>
                  </Button>
                  <Button
                    variant="secondary"
                    className="px-2"
                    aria-label={`Descendre la variante ${name}`}
                    disabled={index === variants.length - 1}
                    onClick={() => onMove(index, index + 1)}
                  >
                    <span aria-hidden="true">↓</span>
                  </Button>
                </div>
              )}
            </div>
            {readOnly ? (
              <p className="text-sm">
                {variant.isActive ? 'Active' : 'Inactive'}
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-auto flex items-center gap-1">
                  <Switch
                    checked={variant.isActive}
                    aria-label={`Variante ${name} active`}
                    onCheckedChange={(value) => onToggle(variant, value)}
                  />
                  <span className="text-sm">
                    {variant.isActive ? 'Active' : 'Inactive'}
                  </span>
                </span>
                <Button
                  variant="secondary"
                  className="px-2"
                  aria-label={`Modifier la variante ${name}`}
                  onClick={() => onEdit(variant)}
                >
                  Modifier
                </Button>
                <Button
                  variant="secondary"
                  className="px-2"
                  aria-label={`Dupliquer la variante ${name}`}
                  onClick={() => onCopy(variant)}
                >
                  Dupliquer
                </Button>
                <Button
                  variant="destructive"
                  className="px-2"
                  aria-label={`Supprimer la variante ${name}`}
                  onClick={() => onRemove(variant)}
                >
                  Supprimer
                </Button>
              </div>
            )}
            {stockActions(variant)}
          </li>
        );
      })}
    </ul>
  );
}
