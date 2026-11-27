import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { CategoryPicker, type PickerCategory } from './category-picker';

const make = (
  id: string,
  type: PickerCategory['type'],
  name: string,
  children: PickerCategory[] = [],
): PickerCategory => ({ id, type, name, isActive: true, children });

const tree = [
  make('surf', 'TECHNIQUE', 'Surfcasting'),
  make('peche', 'TECHNIQUE', 'Pêche en bateau', [
    make('traine', 'TECHNIQUE', 'Traîne'),
  ]),
  make('cannes', 'FAMILY', 'Cannes'),
];

describe('CategoryPicker', () => {
  afterEach(cleanup);

  const onChange = vi.fn();

  function Controlled({
    categories = tree,
    initial = [] as string[],
  }: {
    categories?: PickerCategory[];
    initial?: string[];
  }) {
    const [value, setValue] = useState(initial);
    return (
      <CategoryPicker
        categories={categories}
        value={value}
        onChange={(ids) => {
          onChange(ids);
          setValue(ids);
        }}
      />
    );
  }

  const box = (name: string) =>
    screen.getByRole<HTMLInputElement>('checkbox', { name });

  beforeEach(() => onChange.mockClear());

  it('coche et décoche, et renvoie les identifiants', () => {
    render(<Controlled />);

    fireEvent.click(box('Surfcasting'));
    expect(onChange).toHaveBeenLastCalledWith(['surf']);
    fireEvent.click(box('Traîne'));
    fireEvent.click(box('Cannes'));
    expect(onChange).toHaveBeenLastCalledWith(['surf', 'traine', 'cannes']);

    fireEvent.click(box('Surfcasting'));
    expect(onChange).toHaveBeenLastCalledWith(['traine', 'cannes']);
    expect(box('Surfcasting').checked).toBe(false);
  });

  it('groupe en Techniques et Familles, et coche la sélection reçue', () => {
    render(<Controlled initial={['cannes']} />);

    expect(screen.getByRole('group', { name: 'Techniques' })).toBeDefined();
    expect(screen.getByRole('group', { name: 'Familles' })).toBeDefined();
    expect(box('Cannes').checked).toBe(true);
    // Peu de catégories : pas de recherche.
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('cherche sans accents dans une longue liste, sans perdre la sélection', () => {
    const long = [
      ...tree,
      ...Array.from({ length: 10 }, (_, i) =>
        make(`f${i}`, 'FAMILY', `Famille ${i}`),
      ),
    ];
    render(<Controlled categories={long} initial={['cannes']} />);

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'traine' },
    });
    expect(
      screen.getAllByRole('checkbox').map((c) => c.parentElement?.textContent),
    ).toEqual(['Pêche en bateau', 'Traîne']);
    fireEvent.click(box('Traîne'));
    expect(onChange).toHaveBeenLastCalledWith(['cannes', 'traine']);

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'zzz' },
    });
    expect(screen.getByRole('status').textContent).toBe(
      'Aucune catégorie trouvée.',
    );
  });
});
