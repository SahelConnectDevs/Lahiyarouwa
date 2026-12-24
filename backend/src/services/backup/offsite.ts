import { createHash, createHmac, createPublicKey, type KeyObject } from 'node:crypto';
import { readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { ENCRYPTED_SUFFIX, encryptFile, keyFingerprint } from './crypto';

/**
 * Copie chiffrée de chaque sauvegarde vers un stockage objet compatible S3
 * (Backblaze B2, Cloudflare R2, Scaleway, OVHcloud, MinIO, AWS…), hors du
 * VPS. Requête PUT signée en AWS Signature V4, écrite ici avec `crypto` et
 * `fetch` pour ne pas ajouter le SDK AWS aux dépendances.
 *
 * Le fichier n'est **jamais** envoyé en clair : sans clé publique, l'envoi
 * est refusé. La clé d'accès du VPS n'a besoin que du droit d'écriture ; la
 * durée de conservation se règle sur le bucket (règle de cycle de vie).
 */

export interface OffsiteConfig {
  endpoint: string;
  region: string;
  bucket: string;
  prefix: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicKeyFile: string;
}

/** Fichier d'état lu par l'écran « Système » de l'admin. */
export const OFFSITE_STATUS_FILE = 'hors-site.json';

export interface OffsiteStatus {
  /** Dernier envoi réussi. */
  dernierEnvoi?: { date: string; objet: string; octets: number; cle: string };
  /** Dernier échec, effacé au prochain succès. */
  dernierEchec?: { date: string; erreur: string };
}

/**
 * Lit la configuration dans l'environnement. `null` = copie hors site non
 * configurée (BACKUP_S3_BUCKET absent) ; configuration incomplète = erreur.
 */
export function offsiteConfig(env: NodeJS.ProcessEnv = process.env): OffsiteConfig | null {
  if (!env.BACKUP_S3_BUCKET) return null;
  const missing = [
    'BACKUP_S3_ENDPOINT',
    'BACKUP_S3_ACCESS_KEY_ID',
    'BACKUP_S3_SECRET_ACCESS_KEY',
    'BACKUP_PUBLIC_KEY_FILE',
  ].filter((name) => !env[name]);
  if (missing.length) throw new Error(`Copie hors site : variable(s) manquante(s) ${missing.join(', ')}.`);
  const endpoint = env.BACKUP_S3_ENDPOINT!.replace(/\/+$/, '');
  if (!endpoint.startsWith('https://'))
    throw new Error('Copie hors site : BACKUP_S3_ENDPOINT doit être en https://.');
  return {
    endpoint,
    region: env.BACKUP_S3_REGION || 'auto',
    bucket: env.BACKUP_S3_BUCKET,
    prefix: (env.BACKUP_S3_PREFIX ?? '').replace(/^\/+|\/+$/g, ''),
    accessKeyId: env.BACKUP_S3_ACCESS_KEY_ID!,
    secretAccessKey: env.BACKUP_S3_SECRET_ACCESS_KEY!,
    publicKeyFile: env.BACKUP_PUBLIC_KEY_FILE!,
  };
}

const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
const hmac = (key: string | Buffer, data: string) => createHmac('sha256', key).update(data).digest();

/** Encodage d'un segment de chemin selon AWS (RFC 3986, `/` conservé). */
function encodePath(pathname: string): string {
  return pathname
    .split('/')
    .map((segment) =>
      encodeURIComponent(segment).replace(
        /[!'()*]/g,
        (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
      ),
    )
    .join('/');
}

/**
 * En-tête `Authorization` AWS Signature V4 pour S3 (sans paramètres de
 * requête). `headers` doit contenir `host`, `x-amz-date` et
 * `x-amz-content-sha256` ; tous les en-têtes fournis sont signés.
 */
export function signV4(input: {
  method: string;
  pathname: string;
  headers: Record<string, string>;
  payloadHash: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
}): string {
  const entries = Object.entries(input.headers)
    .map(([name, value]) => [name.toLowerCase(), value.trim()] as const)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const amzDate = entries.find(([name]) => name === 'x-amz-date')?.[1];
  if (!amzDate) throw new Error('signV4 : en-tête x-amz-date manquant.');
  const day = amzDate.slice(0, 8);
  const canonicalHeaders = entries.map(([name, value]) => `${name}:${value}\n`).join('');
  const signedHeaders = entries.map(([name]) => name).join(';');
  const canonicalRequest = [
    input.method,
    encodePath(input.pathname),
    '',
    canonicalHeaders,
    signedHeaders,
    input.payloadHash,
  ].join('\n');
  const scope = `${day}/${input.region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonicalRequest)].join('\n');
  const signingKey = hmac(
    hmac(hmac(hmac(`AWS4${input.secretAccessKey}`, day), input.region), 's3'),
    'aws4_request',
  );
  const signature = createHmac('sha256', signingKey).update(stringToSign).digest('hex');
  return `AWS4-HMAC-SHA256 Credential=${input.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
}

/** Dépose `body` sous `key` dans le bucket (adressage par chemin). */
export async function putObject(
  config: OffsiteConfig,
  key: string,
  body: Buffer,
  now = new Date(),
): Promise<void> {
  const url = new URL(`${config.endpoint}/${config.bucket}/${key}`);
  const payloadHash = sha256(body);
  const amzDate = now
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
  const headers: Record<string, string> = {
    host: url.host,
    'content-type': 'application/octet-stream',
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  const authorization = signV4({
    method: 'PUT',
    pathname: url.pathname,
    headers,
    payloadHash,
    region: config.region,
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
  });
  // fetch pose lui-même Host (signé ci-dessus) : ne pas le renvoyer.
  const sent = Object.fromEntries(Object.entries(headers).filter(([name]) => name !== 'host'));
  const response = await fetch(url, {
    method: 'PUT',
    headers: { ...sent, authorization },
    body,
    signal: AbortSignal.timeout(10 * 60_000),
  });
  if (!response.ok) {
    // Seul le code d'erreur S3 est gardé (« AccessDenied », « NoSuchBucket »…) :
    // le reste du XML peut citer l'identifiant de la clé d'accès.
    const code = /<Code>([A-Za-z0-9.]{1,64})<\/Code>/.exec(await response.text().catch(() => ''))?.[1];
    throw new Error(`Stockage hors site : HTTP ${response.status}${code ? ` ${code}` : ''}`);
  }
}

export async function readOffsiteStatus(dir: string): Promise<OffsiteStatus | null> {
  try {
    return JSON.parse(await readFile(path.join(dir, OFFSITE_STATUS_FILE), 'utf8')) as OffsiteStatus;
  } catch {
    return null;
  }
}

async function writeOffsiteStatus(dir: string, status: OffsiteStatus): Promise<void> {
  await writeFile(path.join(dir, OFFSITE_STATUS_FILE), JSON.stringify(status, null, 2), { mode: 0o600 });
}

/**
 * Chiffre la sauvegarde `file` et l'envoie hors site. Le fichier chiffré
 * temporaire est supprimé dans tous les cas ; le résultat (succès ou échec)
 * est noté dans `hors-site.json` à côté des sauvegardes.
 */
export async function sendOffsite(
  file: string,
  config: OffsiteConfig,
  deps: { put?: typeof putObject; now?: () => Date } = {},
): Promise<{ objet: string; octets: number }> {
  const dir = path.dirname(file);
  const now = deps.now ?? (() => new Date());
  const previous = (await readOffsiteStatus(dir)) ?? {};
  const encrypted = `${file}${ENCRYPTED_SUFFIX}`;
  try {
    const publicKey: KeyObject = createPublicKey(await readFile(config.publicKeyFile, 'utf8'));
    await encryptFile(file, encrypted, publicKey);
    const body = await readFile(encrypted);
    const objet = [config.prefix, path.basename(encrypted)].filter(Boolean).join('/');
    await (deps.put ?? putObject)(config, objet, body, now());
    await writeOffsiteStatus(dir, {
      dernierEnvoi: { date: now().toISOString(), objet, octets: body.length, cle: keyFingerprint(publicKey) },
    });
    return { objet, octets: body.length };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await writeOffsiteStatus(dir, {
      ...previous,
      dernierEchec: { date: now().toISOString(), erreur: message },
    });
    throw error;
  } finally {
    await unlink(encrypted).catch(() => undefined);
  }
}
