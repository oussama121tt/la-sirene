import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QuickReplies } from './QuickReplies';

afterEach(cleanup);

describe('QuickReplies', () => {
  it('affiche les suggestions et transmet celle choisie', () => {
    const onPick = vi.fn();
    render(
      <QuickReplies
        suggestions={['Quelle canne ?', 'Être rappelé']}
        onPick={onPick}
      />,
    );

    expect(
      screen.getByRole('list', { name: 'Questions suggérées' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Être rappelé' }));

    expect(onPick).toHaveBeenCalledWith('Être rappelé');
  });

  it('ne rend rien sans suggestion', () => {
    const { container } = render(
      <QuickReplies suggestions={[]} onPick={() => undefined} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
