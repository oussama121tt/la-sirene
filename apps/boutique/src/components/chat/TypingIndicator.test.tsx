import { cleanup, render, screen } from '@testing-library/react';
import { TypingIndicator } from './TypingIndicator';

afterEach(cleanup);

describe('TypingIndicator', () => {
  it('annonce que le conseiller écrit', () => {
    render(<TypingIndicator />);
    expect(
      screen.getByRole('status', { name: 'Le conseiller écrit' }),
    ).toBeInTheDocument();
  });
});
