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

  it('devient un lien vers la page suivante, sans recharger au clic', () => {
    const onClick = vi.fn();
    render(
      <LoadMore
        shown={24}
        total={120}
        loading={false}
        onClick={onClick}
        href="?page=2"
      />,
    );
    const link = screen.getByRole('link', { name: 'Afficher plus' });
    expect(link).toHaveAttribute('href', '?page=2');
    fireEvent.click(link);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
