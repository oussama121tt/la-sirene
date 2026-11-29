'use client';

import { useState } from 'react';
import { FilterChip } from '../../components/catalogue/FilterChip';
import { LoadMore } from '../../components/catalogue/LoadMore';
import {
  VariantSelector,
  type VariantOption,
} from '../../components/catalogue/VariantSelector';

const LENGTHS: VariantOption[] = [
  { id: '3-60', label: '3,60 m', stockStatus: 'IN_STOCK' },
  { id: '4-20', label: '4,20 m', stockStatus: 'LOW_STOCK' },
  { id: '4-50', label: '4,50 m', stockStatus: 'OUT_OF_STOCK' },
];

const FILTERS = ['Cannes', 'Moulinets', 'Moins de 200 DT'];

export function VariantDemo() {
  const [value, setValue] = useState<string | null>('4-20');

  return (
    <VariantSelector
      label="Longueur"
      options={LENGTHS}
      value={value}
      onChange={setValue}
    />
  );
}

export function LoadMoreDemo() {
  const total = 120;
  const [shown, setShown] = useState(24);

  return (
    <LoadMore
      shown={shown}
      total={total}
      loading={false}
      onClick={() => setShown((current) => Math.min(total, current + 24))}
    />
  );
}

export function FilterChipDemo() {
  const [filters, setFilters] = useState(FILTERS);

  if (filters.length === 0) {
    return (
      <p className="text-sm text-stock-order">Aucun filtre actif.</p>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {filters.map((filter) => (
        <FilterChip
          key={filter}
          label={filter}
          onRemove={() =>
            setFilters((current) =>
              current.filter((item) => item !== filter),
            )
          }
        />
      ))}
    </div>
  );
}
