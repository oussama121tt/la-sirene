import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from './cn';

const badgeVariants = cva(
  'inline-flex items-center rounded-ui px-2 py-1 text-sm font-semibold whitespace-nowrap text-white',
  {
    variants: {
      tone: {
        neutral: 'bg-brand-navy',
        available: 'bg-stock-available',
        incoming: 'bg-stock-incoming',
        onOrder: 'bg-stock-order',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
);

export type BadgeProps = ComponentProps<'span'> &
  VariantProps<typeof badgeVariants>;

export function Badge({ tone, className, ...props }: BadgeProps) {
  return (
    <span
      data-badge
      className={cn(badgeVariants({ tone }), className)}
      {...props}
    />
  );
}

/** Mêmes valeurs que l'enum Availability de l'API. */
export type Availability =
  'IN_STOCK' | 'OUT_OF_STOCK' | 'INCOMING' | 'ON_ORDER';

const AVAILABILITY = {
  IN_STOCK: { tone: 'available', label: 'En stock' },
  OUT_OF_STOCK: { tone: 'onOrder', label: 'Rupture' },
  INCOMING: { tone: 'incoming', label: 'En arrivage' },
  ON_ORDER: { tone: 'onOrder', label: 'Sur commande' },
} as const;

export function AvailabilityBadge({
  availability,
  ...props
}: Omit<BadgeProps, 'tone' | 'children'> & { availability: Availability }) {
  const { tone, label } = AVAILABILITY[availability];
  return (
    <Badge tone={tone} {...props}>
      {label}
    </Badge>
  );
}
