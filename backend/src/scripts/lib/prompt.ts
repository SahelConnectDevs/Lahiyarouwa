import { createInterface } from 'node:readline';

// Un seul lecteur pour toute l'entrée redirigée : un readline par question
// consommerait aussi les lignes suivantes.
let lines: AsyncIterator<string> | null = null;
function pipedLines(): AsyncIterator<string> {
  lines ??= createInterface({ input: process.stdin, crlfDelay: Infinity })[Symbol.asyncIterator]();
  return lines;
}

/**
 * Demande un secret sans l'afficher à l'écran (ni dans l'historique du
 * shell). Hors terminal (entrée redirigée), lit simplement une ligne.
 */
export async function askHidden(question: string): Promise<string> {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) {
    const next = await pipedLines().next();
    if (next.done) throw new Error('Entrée terminée : secret attendu.');
    return next.value;
  }
  stdout.write(question);
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding('utf8');
  return new Promise((resolve) => {
    let value = '';
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === '\r' || char === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off('data', onData);
          stdout.write('\n');
          resolve(value);
          return;
        }
        if (char === '\u0003') {
          stdout.write('\n');
          process.exit(130); // Ctrl+C
        }
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
        else value += char;
      }
    };
    stdin.on('data', onData);
  });
}

/** Valeur de `--nom <valeur>` dans les arguments. */
export function readArg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index !== -1 ? process.argv[index + 1] : undefined;
}
