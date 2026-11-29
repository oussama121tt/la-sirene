import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LoadMore } from './LoadMore';

afterEach(cleanup);

describe('LoadMore', () => {
  it('annonce la progression', () => {
    render(
      <LoadMore shown={24} total={120} loading={false} onClick={() => {}} />,
    );
    expect(screen.getByText('24 sur 120 produits')).toBeInTheDocument();
  });

  it('appelle onClick au clic', () => {
    const onClick = vi.fn();
    render(
      <LoadMore shown={24} total={120} loading={false} onClick={onClick} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Afficher plus' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('désactive le bouton pendant le chargement', () => {
    render(<LoadMore shown={24} total={120} loading onClick={() => {}} />);
    const button = screen.getByRole('button', { name: /Chargement/ });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  it('disparaît quand tout est affiché', () => {
    const { container } = render(
      <LoadMore shown={120} total={120} loading={false} onClick={() => {}} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
