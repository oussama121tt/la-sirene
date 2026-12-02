import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ChatWelcome } from './ChatWelcome';

afterEach(cleanup);

describe('ChatWelcome', () => {
  it('présente le conseiller et ses quatre questions', () => {
    render(<ChatWelcome onPick={() => undefined} />);

    expect(
      screen.getByText(/Je peux vous aider à choisir une canne/),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(
      screen.getByRole('button', { name: 'Être rappelé' }),
    ).toBeInTheDocument();
  });

  it('transmet la suggestion choisie', () => {
    const onPick = vi.fn();
    render(<ChatWelcome onPick={onPick} />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Quelles turluttes pour le calamar ?',
      }),
    );

    expect(onPick).toHaveBeenCalledWith(
      'Quelles turluttes pour le calamar ?',
    );
  });

  it('accepte des suggestions personnalisées', () => {
    render(<ChatWelcome suggestions={['Une seule']} onPick={() => undefined} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Une seule' })).toBeInTheDocument();
  });
});
