/* eslint-disable no-console -- script en ligne de commande */
import { createPrivateKey } from 'node:crypto';
import { access, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { generateBackupKeys, keyFingerprint } from '../services/backup/crypto';
import { askHidden, readArg } from './lib/prompt';

/**
 * Crée la paire de clés des sauvegardes hors site, **sur un PC de l'équipe**
 * (jamais sur le VPS) :
 *   npm run backup:keygen -- [--dossier <dossier>]
 *
 * - la clé publique part sur le VPS (shared/backup-public.pem) ;
 * - la clé privée, chiffrée par la phrase secrète, reste hors ligne (clé USB
 *   dans un coffre, gestionnaire de mots de passe), en deux exemplaires.
 * Sans elle et sa phrase secrète, les copies hors site sont illisibles.
 */
const PUBLIC_NAME = 'lahiyarouwa-sauvegarde-publique.pem';
const PRIVATE_NAME = 'lahiyarouwa-sauvegarde-privee.pem';

async function exists(file: string): Promise<boolean> {
  return access(file).then(
    () => true,
    () => false,
  );
}

async function main(): Promise<void> {
  const dir = path.resolve(readArg('dossier') ?? '.');
  const publicFile = path.join(dir, PUBLIC_NAME);
  const privateFile = path.join(dir, PRIVATE_NAME);
  for (const file of [publicFile, privateFile]) {
    if (await exists(file)) throw new Error(`${file} existe déjà : rien n'a été écrasé.`);
  }

  const passphrase = await askHidden('Phrase secrète de la clé privée (16 caractères minimum) : ');
  if (passphrase.length < 16) throw new Error('Phrase secrète trop courte (16 caractères minimum).');
  if ((await askHidden('Répétez la phrase secrète : ')) !== passphrase) {
    throw new Error('Les deux phrases secrètes ne sont pas identiques.');
  }

  console.log('Création de la paire de clés RSA 4096 (quelques secondes)…');
  const { publicKey, privateKey } = generateBackupKeys(passphrase);
  await writeFile(privateFile, privateKey, { mode: 0o600, flag: 'wx' });
  await writeFile(publicFile, publicKey, { mode: 0o644, flag: 'wx' });
  const fingerprint = keyFingerprint(createPrivateKey({ key: privateKey, passphrase }));

  console.log(`\nEmpreinte de la clé : ${fingerprint}`);
  console.log(`Clé publique : ${publicFile}`);
  console.log('  → à copier sur le VPS : /var/www/api.lahiyarouwadayaro.com/shared/backup-public.pem');
  console.log(`Clé privée   : ${privateFile}`);
  console.log('  → à garder HORS LIGNE en deux exemplaires, avec la phrase secrète notée à part.');
  console.log('    Ne jamais l’envoyer sur le VPS, par e-mail ni dans le dépôt.');
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
