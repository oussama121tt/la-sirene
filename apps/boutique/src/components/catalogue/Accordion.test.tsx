import { cleanup, render, screen } from '@testing-library/react';
import { Accordion } from './Accordion';

afterEach(cleanup);

describe('Accordion', () => {
  it('utilise details et summary, sans JavaScript', () => {
    const { container } = render(
      <Accordion
        items={[
          { id: 'un', title: 'Livraison', content: <p>Partout en Tunisie.</p> },
          {
            id: 'deux',
            title: 'Paiement',
            content: <p>À la livraison.</p>,
            defaultOpen: true,
          },
        ]}
      />,
    );

    expect(container.querySelectorAll('details')).toHaveLength(2);
    expect(container.querySelectorAll('summary')).toHaveLength(2);
    expect(screen.getByText('Livraison')).toBeInTheDocument();
    expect(screen.getByText('Partout en Tunisie.')).toBeInTheDocument();
    expect(
      screen.getByText('Paiement').closest('details'),
    ).toHaveAttribute('open');
  });
});
