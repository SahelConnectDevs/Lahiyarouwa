import {
  constants,
  createCipheriv,
  createDecipheriv,
  createHash,
  createPublicKey,
  generateKeyPairSync,
  privateDecrypt,
  publicEncrypt,
  randomBytes,
  type KeyObject,
} from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { open, rename, unlink } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

/**
 * Chiffrement des sauvegardes envoyées hors du VPS.
 *
 * Chiffrement hybride : chaque fichier a sa propre clé AES-256-GCM, aléatoire,
 * elle-même chiffrée avec la clé publique RSA de l'équipe (RSA-OAEP SHA-256).
 * Le VPS ne garde que la clé publique : même un serveur compromis ne peut
 * pas relire les copies hors site. La clé privée reste hors ligne, protégée
 * par une phrase secrète (`npm run backup:keygen`, `npm run backup:decrypt`).
 *
 * Format du fichier `.enc` :
 *   "LHYB" | version (1 octet) | empreinte de la clé publique (8 octets)
 *   | longueur de la clé chiffrée (2 octets) | clé chiffrée | IV (12 octets)
 *   | données chiffrées | tag GCM (16 octets)
 * L'en-tête entier est authentifié (données associées GCM) : on ne peut pas
 * le modifier sans que le déchiffrement échoue.
 */

const MAGIC = Buffer.from('LHYB');
const VERSION = 1;
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const FINGERPRINT_LENGTH = 8;
export const ENCRYPTED_SUFFIX = '.enc';

/** Empreinte courte de la clé publique, pour savoir quelle clé privée utiliser. */
export function keyFingerprint(key: KeyObject): string {
  const publicKey = key.type === 'private' ? createPublicKey(key) : key;
  const der = publicKey.export({ type: 'spki', format: 'der' });
  return createHash('sha256')
    .update(der)
    .digest('hex')
    .slice(0, FINGERPRINT_LENGTH * 2);
}

/** Paire de clés RSA 4096 ; la clé privée est chiffrée par la phrase secrète. */
export function generateBackupKeys(passphrase: string): { publicKey: string; privateKey: string } {
  return generateKeyPairSync('rsa', {
    modulusLength: 4096,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem', cipher: 'aes-256-cbc', passphrase },
  });
}

/** Chiffre `input` vers `output` avec la clé publique (fichier écrit d'un coup, en 600). */
export async function encryptFile(input: string, output: string, publicKey: KeyObject): Promise<void> {
  if (publicKey.asymmetricKeyType !== 'rsa') throw new Error('La clé de sauvegarde doit être une clé RSA.');
  const dataKey = randomBytes(32);
  const iv = randomBytes(IV_LENGTH);
  const wrapped = publicEncrypt(
    { key: publicKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
    dataKey,
  );
  const length = Buffer.alloc(2);
  length.writeUInt16BE(wrapped.length);
  const header = Buffer.concat([
    MAGIC,
    Buffer.from([VERSION]),
    Buffer.from(keyFingerprint(publicKey), 'hex'),
    length,
    wrapped,
    iv,
  ]);

  const cipher = createCipheriv('aes-256-gcm', dataKey, iv);
  cipher.setAAD(header);
  const tmp = `${output}.partial`;
  try {
    const out = createWriteStream(tmp, { mode: 0o600 });
    out.write(header);
    await pipeline(createReadStream(input), cipher, out, { end: false });
    out.end(cipher.getAuthTag());
    await new Promise<void>((resolve, reject) => {
      out.once('finish', resolve);
      out.once('error', reject);
    });
    await rename(tmp, output);
  } catch (error) {
    await unlink(tmp).catch(() => undefined);
    throw error;
  }
}

/** Lit l'en-tête d'un fichier chiffré (sans la clé privée). */
async function readHeader(file: string) {
  const handle = await open(file, 'r');
  try {
    const { size } = await handle.stat();
    const fixed = Buffer.alloc(MAGIC.length + 1 + FINGERPRINT_LENGTH + 2);
    await handle.read(fixed, 0, fixed.length, 0);
    if (!fixed.subarray(0, MAGIC.length).equals(MAGIC)) {
      throw new Error("Ce fichier n'est pas une sauvegarde chiffrée Lahiyarouwa.");
    }
    if (fixed[MAGIC.length] !== VERSION) throw new Error('Version de chiffrement inconnue.');
    const fingerprint = fixed
      .subarray(MAGIC.length + 1, MAGIC.length + 1 + FINGERPRINT_LENGTH)
      .toString('hex');
    const wrappedLength = fixed.readUInt16BE(fixed.length - 2);
    const rest = Buffer.alloc(wrappedLength + IV_LENGTH);
    await handle.read(rest, 0, rest.length, fixed.length);
    const headerLength = fixed.length + rest.length;
    if (size < headerLength + TAG_LENGTH) throw new Error('Sauvegarde chiffrée tronquée.');
    const tag = Buffer.alloc(TAG_LENGTH);
    await handle.read(tag, 0, TAG_LENGTH, size - TAG_LENGTH);
    return {
      header: Buffer.concat([fixed, rest]),
      fingerprint,
      wrapped: rest.subarray(0, wrappedLength),
      iv: rest.subarray(wrappedLength),
      tag,
      dataStart: headerLength,
      dataEnd: size - TAG_LENGTH, // exclusif
    };
  } finally {
    await handle.close();
  }
}

/**
 * Déchiffre `input` vers `output`. Échoue (et ne laisse aucun fichier) si la
 * clé n'est pas la bonne ou si le fichier a été modifié.
 */
export async function decryptFile(input: string, output: string, privateKey: KeyObject): Promise<void> {
  const h = await readHeader(input);
  const expected = keyFingerprint(privateKey);
  if (h.fingerprint !== expected) {
    throw new Error(
      `Cette sauvegarde a été chiffrée avec une autre clé (empreinte ${h.fingerprint}, la vôtre ${expected}).`,
    );
  }
  const dataKey = privateDecrypt(
    { key: privateKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
    h.wrapped,
  );
  const decipher = createDecipheriv('aes-256-gcm', dataKey, h.iv);
  decipher.setAAD(h.header);
  decipher.setAuthTag(h.tag);
  const tmp = `${output}.partial`;
  try {
    const source =
      h.dataEnd > h.dataStart
        ? createReadStream(input, { start: h.dataStart, end: h.dataEnd - 1 })
        : Readable.from([]);
    // decipher.final() (appelé en fin de flux) vérifie le tag : en cas
    // d'altération, pipeline rejette et le fichier temporaire est supprimé.
    await pipeline(source, decipher, createWriteStream(tmp, { mode: 0o600 }));
    await rename(tmp, output);
  } catch (error) {
    await unlink(tmp).catch(() => undefined);
    // Pas d'instanceof : l'erreur peut venir d'un autre « realm » (Jest).
    if (/unable to authenticate/i.test(String((error as { message?: unknown })?.message))) {
      throw new Error('Sauvegarde chiffrée altérée ou corrompue : déchiffrement refusé.', { cause: error });
    }
    throw error;
  }
}
