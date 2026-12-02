import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FeedbackButtons } from './FeedbackButtons';

afterEach(cleanup);

describe('FeedbackButtons', () => {
  it('marque le choix courant', () => {
    render(<FeedbackButtons value="up" onFeedback={() => undefined} />);
    expect(screen.getByRole('button', { name: 'Utile' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Pas utile' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('transmet le retour choisi', () => {
    const onFeedback = vi.fn();
    render(<FeedbackButtons value={null} onFeedback={onFeedback} />);

    fireEvent.click(screen.getByRole('button', { name: 'Pas utile' }));

    expect(onFeedback).toHaveBeenCalledWith('down');
  });
});
