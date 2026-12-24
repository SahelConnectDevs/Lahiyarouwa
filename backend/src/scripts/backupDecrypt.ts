/* eslint-disable no-console -- script en ligne de commande */
import { createPrivateKey } from 'node:crypto';
import { readFile } from 'node:fs/promises';

import { decryptFile, ENCRYPTED_SUFFIX } from '../services/backup/crypto';
import { askHidden, readArg } from './lib/prompt';
import { inspectBackup } from './restore';

/**
 * Déchiffre une copie hors site, **sur un PC de l'équipe** :
 *   npm run backup:decrypt -- <fichier.ejson.gz.enc> --cle <privee.pem> [--sortie <fichier>]
 * puis affiche son contenu (nombre de documents par collection). Le fichier
 * obtenu se restaure avec `npm run restore -- <fichier> --confirm`.
 * Il contient des données de santé : le supprimer dès qu'il ne sert plus.
 */
async function main(): Promise<void> {
  const [input] = process.argv
    .slice(2)
    .filter((arg, i, all) => !arg.startsWith('--') && !all[i - 1]?.startsWith('--'));
  const keyFile = readArg('cle');
  if (!input || !keyFile) {
    throw new Error(
      'Usage : npm run backup:decrypt -- <fichier.enc> --cle <privee.pem> [--sortie <fichier>]',
    );
  }
  const output =
    readArg('sortie') ??
    (input.endsWith(ENCRYPTED_SUFFIX) ? input.slice(0, -ENCRYPTED_SUFFIX.length) : `${input}.dechiffre`);

  const passphrase = await askHidden('Phrase secrète de la clé privée : ');
  let privateKey;
  try {
    privateKey = createPrivateKey({ key: await readFile(keyFile, 'utf8'), passphrase });
  } catch {
    throw new Error('Clé privée illisible : phrase secrète incorrecte ou fichier invalide.');
  }
  await decryptFile(input, output, privateKey);
  console.log(`Déchiffré : ${output}`);
  console.log('Contenu :', await inspectBackup(output));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
