import { PassThrough } from 'node:stream';
import { ask } from './prompt.js';

describe('ask', () => {
  function terminal() {
    const input = new PassThrough();
    const output = new PassThrough();
    let shown = '';
    output.on('data', (chunk) => (shown += String(chunk)));
    return { input, output, shown: () => shown };
  }

  it('ne réaffiche jamais une saisie masquée', async () => {
    const { input, output, shown } = terminal();
    const answer = ask('Mot de passe : ', { hidden: true, input, output });
    input.write('Secret2026\r');

    expect(await answer).toBe('Secret2026');
    expect(shown()).toContain('Mot de passe : ');
    expect(shown()).not.toContain('Secret');
  });

  it('affiche une saisie normale', async () => {
    const { input, output, shown } = terminal();
    const answer = ask('Nom : ', { input, output });
    input.write('Sami\r');

    expect(await answer).toBe('Sami');
    expect(shown()).toContain('Sami');
  });
});
