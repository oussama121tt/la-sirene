import { AvailabilityBadge, Badge } from '@la-sirene/ui/badge';
import {
  STATUS_NAMES,
  type ProductStatus,
  type StockStatus,
  type Variant,
} from '../../lib/products';

const STATUS_STYLES: Record<ProductStatus, string> = {
  DRAFT: 'border border-brand-navy bg-white text-brand-navy',
  ACTIVE: 'bg-brand-navy',
  ARCHIVED: 'bg-stock-order',
};

export function StatusBadge({ status }: { status: ProductStatus }) {
  return (
    <Badge className={STATUS_STYLES[status]}>{STATUS_NAMES[status]}</Badge>
  );
}

const STOCK = {
  OK: { tone: 'available', label: 'En stock' },
  LOW: { tone: 'incoming', label: 'Stock bas' },
  OUT: { tone: 'onOrder', label: 'Rupture' },
} as const;

export function StockBadge({ status }: { status: StockStatus | null }) {
  return status ? (
    <Badge tone={STOCK[status].tone}>{STOCK[status].label}</Badge>
  ) : null;
}

/** Sans stock : ce qu'on annonce ; sinon le niveau du stock. */
export function VariantStockBadge({
  variant,
  draft,
}: {
  variant: Variant;
  /** Un brouillon sans prix n'a pas de badge. */
  draft: boolean;
}) {
  if (draft && variant.price === null) {
    return null;
  }
  if (variant.stock === 0) {
    return <AvailabilityBadge availability={variant.availabilityStatus} />;
  }
  return (
    <StockBadge
      status={variant.stock <= variant.lowStockThreshold ? 'LOW' : 'OK'}
    />
  );
}
