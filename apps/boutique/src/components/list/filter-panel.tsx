'use client';

import { Switch } from '@la-sirene/ui/switch';
import { useId, useRef, type ReactNode } from 'react';
import type { AttributeFacet, Facets } from '../../lib/api/types';
import {
  compareDecimals,
  parseRange,
  type ListFilters,
} from '../../lib/list-query';
import { Accordion, type AccordionItem } from '../catalogue/Accordion';
import { CheckList } from './check-list';
import { RangeField } from './range-field';

type Group = 'universe' | 'subfamily' | 'technique' | 'brand';

/** Un interrupteur et son libellé sur une ligne. */
function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <span id={id} className="min-w-0 wrap-anywhere">
        {label}
      </span>
      <Switch
        checked={checked}
        onCheckedChange={onChange}
        aria-labelledby={id}
      />
    </div>
  );
}

/**
 * Les groupes de filtres, dans l'ordre : sous-famille, technique, marque, prix,
 * disponibilité, promo, puis les caractéristiques de la famille. Chaque groupe
 * est ouvert s'il a une valeur active. `onChange` reçoit les nouveaux filtres.
 */
export function FilterPanel({
  filters,
  facets,
  hidden,
  onChange,
}: {
  filters: ListFilters;
  facets: Facets | null;
  /** Groupes que la page impose déjà (marque, promo). */
  hidden: ('brand' | 'promo' | 'universe')[];
  onChange: (next: ListFilters) => void;
}) {
  // Un groupe ouvert le reste : ses cases ne se referment pas sous le doigt.
  const opened = useRef(new Set<string>());
  if (!facets) {
    return null;
  }
  const update = (patch: Partial<ListFilters>) =>
    onChange({ ...filters, ...patch, page: 1 });

  const toggle = (group: Group, value: string) => {
    const current = filters[group];
    update({
      [group]: current.includes(value)
        ? current.filter((entry) => entry !== value)
        : [...current, value],
    });
  };

  const setAttribute = (key: string, values: string[]) => {
    const { [key]: _removed, ...others } = filters.attributes;
    update({
      attributes: values.length ? { ...others, [key]: values } : others,
    });
  };

  const entries = (
    group: Group,
    list: { slug: string; name: string; count: number }[],
  ) =>
    list.map((entry) => ({
      value: entry.slug,
      label: entry.name,
      count: entry.count,
    }));

  const checks = (
    group: Group,
    title: string,
    list: { slug: string; name: string; count: number }[],
  ): AccordionItem[] =>
    list.length || filters[group].length
      ? [
          {
            id: group,
            title,
            defaultOpen: filters[group].length > 0,
            content: (
              <CheckList
                legend={title}
                options={entries(group, list)}
                selected={filters[group]}
                onToggle={(value) => toggle(group, value)}
              />
            ),
          },
        ]
      : [];

  const attributeItem = (facet: AttributeFacet): AccordionItem => {
    const values = filters.attributes[facet.key] ?? [];
    const title = facet.unit ? `${facet.label} (${facet.unit})` : facet.label;
    let content: ReactNode;
    if (facet.type === 'NUMBER') {
      const bounds = {
        min: facet.min == null ? null : String(facet.min),
        max: facet.max == null ? null : String(facet.max),
      };
      const range = parseRange(values[0]);
      content = (
        <RangeField
          legend={facet.label}
          unit={facet.unit}
          bounds={bounds}
          value={{ min: range?.min ?? null, max: range?.max ?? null }}
          onCommit={({ min, max }) => {
            if (min === null && max === null) {
              return setAttribute(facet.key, []);
            }
            // La plage a toujours deux bornes : la manquante vient du catalogue.
            let low = min ?? bounds.min ?? '0';
            let high = max ?? bounds.max ?? low;
            if (compareDecimals(low, high) > 0) {
              if (min === null) low = high;
              else high = low;
            }
            setAttribute(facet.key, [`${low}-${high}`]);
          }}
        />
      );
    } else if (facet.type === 'BOOLEAN') {
      content = (
        <ToggleRow
          label={facet.label}
          checked={values.includes('true')}
          onChange={(checked) =>
            setAttribute(facet.key, checked ? ['true'] : [])
          }
        />
      );
    } else {
      content = (
        <CheckList
          legend={facet.label}
          options={(facet.options ?? []).map(({ value, count }) => ({
            value,
            label: value,
            count,
          }))}
          selected={values}
          onToggle={(value) =>
            setAttribute(
              facet.key,
              values.includes(value)
                ? values.filter((entry) => entry !== value)
                : [...values, value],
            )
          }
        />
      );
    }
    return {
      id: `f-${facet.key}`,
      title,
      content,
      defaultOpen: values.length > 0,
    };
  };

  const hasPrice = facets.priceMin !== null && facets.priceMax !== null;
  const items: AccordionItem[] = [
    ...(hidden.includes('universe')
      ? []
      : checks('universe', 'Univers', facets.universes ?? [])),
    ...checks('subfamily', 'Sous-famille', facets.subfamilies),
    ...checks('technique', 'Technique', facets.techniques),
    ...(hidden.includes('brand')
      ? []
      : checks('brand', 'Marque', facets.brands)),
    ...(hasPrice || filters.priceMin || filters.priceMax
      ? [
          {
            id: 'price',
            title: 'Prix',
            defaultOpen: !!(filters.priceMin || filters.priceMax),
            content: (
              <RangeField
                legend="Prix"
                unit="DT"
                bounds={{ min: facets.priceMin, max: facets.priceMax }}
                value={{ min: filters.priceMin, max: filters.priceMax }}
                onCommit={({ min, max }) =>
                  update({ priceMin: min, priceMax: max })
                }
              />
            ),
          },
        ]
      : []),
    {
      id: 'stock',
      title: 'Disponibilité',
      defaultOpen: filters.inStock,
      content: (
        <ToggleRow
          label="En stock seulement"
          checked={filters.inStock}
          onChange={(inStock) => update({ inStock })}
        />
      ),
    },
    ...(hidden.includes('promo')
      ? []
      : [
          {
            id: 'promo',
            title: 'Promo',
            defaultOpen: filters.promo,
            content: (
              <ToggleRow
                label="En promotion"
                checked={filters.promo}
                onChange={(promo) => update({ promo })}
              />
            ),
          },
        ]),
    ...facets.attributes.map(attributeItem),
  ];

  return (
    <Accordion
      items={items.map((item) => {
        if (item.defaultOpen) opened.current.add(item.id);
        return { ...item, defaultOpen: opened.current.has(item.id) };
      })}
    />
  );
}
