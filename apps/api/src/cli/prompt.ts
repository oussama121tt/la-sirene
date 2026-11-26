import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

/** Pose une question dans le terminal. « hidden » : rien n'est réaffiché. */
export function ask(
  question: string,
  options: {
    hidden?: boolean;
    input?: NodeJS.ReadableStream;
    output?: NodeJS.WritableStream;
  } = {},
): Promise<string> {
  const { hidden = false, input = process.stdin } = options;
  const output = options.output ?? process.stdout;
  let muted = false;
  const filtered = new Writable({
    write(chunk, _encoding, callback) {
      if (!muted) {
        output.write(chunk);
      }
      callback();
    },
  });
  const rl = createInterface({ input, output: filtered, terminal: true });

  return new Promise((resolve, reject) => {
    rl.on('SIGINT', () => {
      rl.close();
      reject(new Error('Annulé.'));
    });
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) {
        output.write('\n');
      }
      resolve(answer);
    });
    // La question est déjà affichée ; la saisie ne le sera pas.
    muted = hidden;
  });
}
