import { cleanup, render, screen } from '@testing-library/react';
import { SpecsTable } from './SpecsTable';

afterEach(cleanup);

describe('SpecsTable', () => {
  it('affiche les caractéristiques en liste de définitions', () => {
    render(
      <SpecsTable
        rows={[
          { label: 'Longueur', value: '4,20 m' },
          { label: 'Puissance', value: '80–120 g' },
        ]}
      />,
    );
    expect(screen.getByText('Longueur')).toBeInTheDocument();
    expect(screen.getByText('4,20 m')).toBeInTheDocument();
  });

  it('n’affiche rien sans ligne', () => {
    const { container } = render(<SpecsTable rows={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
