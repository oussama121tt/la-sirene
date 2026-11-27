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
    mode = 'techniques',
    categories = tree,
    initial = [] as string[],
  }: {
    mode?: 'family' | 'techniques';
    categories?: PickerCategory[];
    initial?: string[];
  }) {
    const [value, setValue] = useState(initial);
    return (
      <CategoryPicker
        mode={mode}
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
  const radio = (name: string) =>
    screen.getByRole<HTMLInputElement>('radio', { name });

  beforeEach(() => onChange.mockClear());

  it('mode techniques : cases à cocher, plusieurs choix', () => {
    render(<Controlled initial={['surf']} />);

    expect(screen.getByRole('group', { name: 'Techniques' })).toBeDefined();
    // Les familles n'y figurent pas.
    expect(screen.queryByText('Cannes')).toBeNull();
    expect(box('Surfcasting').checked).toBe(true);
    fireEvent.click(box('Traîne'));
    expect(onChange).toHaveBeenLastCalledWith(['surf', 'traine']);
    fireEvent.click(box('Surfcasting'));
    expect(onChange).toHaveBeenLastCalledWith(['traine']);
    // Peu de catégories : pas de recherche.
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('mode famille : boutons radio, un seul choix, sous-familles comprises', () => {
    const families = [
      make('cannes', 'FAMILY', 'Cannes', [
        make('csurf', 'FAMILY', 'Cannes surf'),
      ]),
      make('moulinets', 'FAMILY', 'Moulinets'),
      ...tree,
    ];
    render(
      <Controlled
        mode="family"
        categories={families}
        initial={['moulinets']}
      />,
    );

    expect(screen.getByRole('group', { name: 'Famille' })).toBeDefined();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByText('Surfcasting')).toBeNull();
    expect(radio('Moulinets').checked).toBe(true);

    fireEvent.click(radio('Cannes surf'));
    expect(onChange).toHaveBeenLastCalledWith(['csurf']);
    expect(radio('Moulinets').checked).toBe(false);
  });

  it('cherche sans accents dans une longue liste, sans perdre la sélection', () => {
    const long = [
      ...tree,
      ...Array.from({ length: 10 }, (_, i) =>
        make(`t${i}`, 'TECHNIQUE', `Technique ${i}`),
      ),
    ];
    render(<Controlled categories={long} initial={['surf']} />);

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'traine' },
    });
    expect(
      screen.getAllByRole('checkbox').map((c) => c.parentElement?.textContent),
    ).toEqual(['Pêche en bateau', 'Traîne']);
    fireEvent.click(box('Traîne'));
    expect(onChange).toHaveBeenLastCalledWith(['surf', 'traine']);

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'zzz' },
    });
    expect(screen.getByRole('status').textContent).toBe(
      'Aucune catégorie trouvée.',
    );
  });
});
