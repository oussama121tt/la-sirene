// Corrections de l'étape 6 : décimales et badge.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import type { AttributeDefinition } from '../../lib/attributes';
import { uuid } from '../../lib/operation-key';
import { formatNumber, toFields } from '../../lib/product-form';
import type { Variant } from '../../lib/products';
import { AttributeFields, type AttributeValues } from '../attribute-fields';
import { StockBadge, VariantStockBadge } from './badges';

const length: AttributeDefinition = {
  key: 'longueur',
  label: 'Longueur',
  type: 'NUMBER',
  unit: 'm',
  required: false,
  options: [],
  decimals: 2,
};

describe('nombres avec les décimales de la caractéristique', () => {
  afterEach(cleanup);

  it('complète les zéros, sans rien arrondir', () => {
    expect(formatNumber('4.2', 2)).toBe('4,20');
    expect(formatNumber('4,2000', 2)).toBe('4,20');
    expect(formatNumber('4', 2)).toBe('4,00');
    expect(formatNumber('200', 0)).toBe('200');
    // Trop précis ou invalide : laissé tel quel, l'API le refusera.
    expect(formatNumber('4,205', 2)).toBe('4,205');
    expect(formatNumber('abc', 2)).toBe('abc');
    expect(formatNumber('', 2)).toBe('');
  });

  it('s’applique aux valeurs reçues', () => {
    expect(toFields([length], { longueur: 4.2 })).toEqual({
      longueur: '4,20',
    });
  });

  it('s’applique en quittant le champ', () => {
    function Controlled() {
      const [values, setValues] = useState<AttributeValues>({});
      return (
        <AttributeFields
          definitions={[length]}
          values={values}
          onChange={setValues}
        />
      );
    }
    render(<Controlled />);
    const field = screen.getByRole<HTMLInputElement>('textbox');

    fireEvent.change(field, { target: { value: '4,2' } });
    expect(field.value).toBe('4,2');
    fireEvent.blur(field);
    expect(field.value).toBe('4,20');
  });
});

describe('badge de stock', () => {
  afterEach(cleanup);

  const variant = (price: string | null) =>
    ({
      price,
      stock: 0,
      lowStockThreshold: 3,
      availabilityStatus: 'OUT_OF_STOCK',
    }) as Variant;

  it('rien pour un brouillon sans prix', () => {
    const { container } = render(
      <>
        <VariantStockBadge variant={variant(null)} draft />
        <StockBadge status={null} />
      </>,
    );
    expect(container.textContent).toBe('');
  });

  it('affiché dès qu’il y a un prix, ou hors brouillon', () => {
    render(
      <>
        <VariantStockBadge variant={variant('5.000')} draft />
        <VariantStockBadge variant={variant(null)} draft={false} />
      </>,
    );
    expect(screen.getAllByText('Rupture')).toHaveLength(2);
  });
});

describe('clé d’envoi', () => {
  it('reste un UUID sans randomUUID (HTTP sur téléphone)', () => {
    const original = crypto.randomUUID;
    Object.assign(crypto, { randomUUID: undefined });
    try {
      expect(uuid()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    } finally {
      Object.assign(crypto, { randomUUID: original });
    }
  });
});
