import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import type { AttributeDefinition } from '../lib/attributes';
import { AttributeFields, type AttributeValues } from './attribute-fields';

const define = (
  key: string,
  label: string,
  type: AttributeDefinition['type'],
  extra: Partial<AttributeDefinition> = {},
): AttributeDefinition => ({
  key,
  label,
  type,
  unit: null,
  required: false,
  options: [],
  decimals: 0,
  ...extra,
});

const options = [
  { id: 'carbone', label: 'Carbone' },
  { id: 'composite', label: 'Composite' },
];

const definitions = [
  define('longueur', 'Longueur', 'NUMBER', {
    unit: 'm',
    decimals: 2,
    required: true,
  }),
  define('elements', 'Éléments', 'NUMBER'),
  define('couleur', 'Couleur', 'TEXT'),
  define('materiau', 'Matériau', 'SELECT', { options }),
  define('usages', 'Usages', 'MULTISELECT', { options }),
  define('etanche', 'Étanche', 'BOOLEAN'),
];

describe('AttributeFields', () => {
  const onChange = vi.fn();

  afterEach(cleanup);
  beforeEach(() => onChange.mockClear());

  function Controlled({ errors }: { errors?: Record<string, string> }) {
    const [values, setValues] = useState<AttributeValues>({});
    return (
      <AttributeFields
        definitions={definitions}
        values={values}
        errors={errors}
        onChange={(next) => {
          onChange(next);
          setValues(next);
        }}
      />
    );
  }

  const field = (name: RegExp | string) =>
    screen.getByLabelText<HTMLInputElement>(name);
  const last = () => onChange.mock.lastCall![0];

  it('nombre : unité, clavier numérique et virgule conservée', () => {
    render(<Controlled />);
    const length = field('Longueur *');
    expect(length.getAttribute('inputmode')).toBe('decimal');
    expect(length.getAttribute('type')).not.toBe('number');
    expect(length.parentElement?.textContent).toBe('m');
    expect(field('Éléments').getAttribute('inputmode')).toBe('numeric');

    fireEvent.change(length, { target: { value: '4,20' } });
    expect(last()).toEqual({ longueur: '4,20' });
    expect(length.value).toBe('4,20');
  });

  it('texte, liste, cases et interrupteur', () => {
    render(<Controlled />);
    fireEvent.change(field('Couleur'), { target: { value: 'Bleu' } });
    fireEvent.change(field('Matériau'), { target: { value: 'composite' } });

    const group = screen.getByRole('group', { name: 'Usages' });
    const boxes = group.querySelectorAll('input[type="checkbox"]');
    fireEvent.click(boxes[0]);
    fireEvent.click(boxes[1]);
    fireEvent.click(boxes[0]);

    fireEvent.click(screen.getByRole('switch', { name: 'Étanche' }));

    expect(last()).toEqual({
      couleur: 'Bleu',
      materiau: 'composite',
      usages: ['composite'],
      etanche: true,
    });
    expect(screen.getByText('Étanche : oui')).toBeDefined();
  });

  it('affiche chaque erreur sous son champ', () => {
    render(
      <Controlled
        errors={{
          longueur: 'Au plus 10.',
          materiau: 'Option inconnue.',
          usages: 'Champ obligatoire.',
          etanche: 'Répondez par oui ou non.',
        }}
      />,
    );
    for (const [name, message] of [
      ['Longueur *', 'Au plus 10.'],
      ['Matériau', 'Option inconnue.'],
    ]) {
      const control = field(name);
      expect(control.getAttribute('aria-invalid')).toBe('true');
      const described = control.getAttribute('aria-describedby')!;
      expect(document.getElementById(described)?.textContent).toBe(message);
    }
    expect(screen.getByText('Champ obligatoire.')).toBeDefined();
    expect(screen.getByText('Répondez par oui ou non.')).toBeDefined();
    expect(field('Couleur').getAttribute('aria-invalid')).toBe('false');
  });

  it('ne mélange pas deux jeux de champs sur la même page', () => {
    render(
      <>
        <Controlled />
        <Controlled />
      </>,
    );
    const ids = screen.getAllByLabelText('Couleur').map((input) => input.id);
    expect(new Set(ids).size).toBe(2);
  });
});
