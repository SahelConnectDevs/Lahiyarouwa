import { createPrivateKey, createPublicKey, generateKeyPairSync, type KeyObject } from 'node:crypto';
import { access, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

import { decryptFile, encryptFile, generateBackupKeys, keyFingerprint } from '../src/services/backup/crypto';
import {
  offsiteConfig,
  putObject,
  readOffsiteStatus,
  sendOffsite,
  signV4,
  type OffsiteConfig,
} from '../src/services/backup/offsite';

// RSA 2048 pour la vitesse des tests ; generateBackupKeys (4096) est testé une fois.
const pair = () => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  return { publicKey, privateKey };
};
const exists = (file: string) =>
  access(file).then(
    () => true,
    () => false,
  );

describe('Sauvegarde hors site', () => {
  let dir: string;
  let keys: { publicKey: KeyObject; privateKey: KeyObject };
  const plain = gzipSync(Buffer.from('{"format":"lahiyarouwa-backup"}\n'.repeat(2000)));

  beforeAll(() => {
    keys = pair();
  });
  beforeEach(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), 'lahiyarouwa-offsite-'));
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  describe('chiffrement', () => {
    it('chiffre puis déchiffre à l’identique ; le fichier chiffré ne contient pas le clair', async () => {
      const src = path.join(dir, 'a.ejson.gz');
      await writeFile(src, plain);
      await encryptFile(src, `${src}.enc`, keys.publicKey);
      const encrypted = await readFile(`${src}.enc`);
      expect(encrypted.subarray(0, 4).toString()).toBe('LHYB');
      expect(encrypted.includes(plain.subarray(0, 64))).toBe(false);

      await decryptFile(`${src}.enc`, path.join(dir, 'b.ejson.gz'), keys.privateKey);
      expect((await readFile(path.join(dir, 'b.ejson.gz'))).equals(plain)).toBe(true);
    });

    it('refuse une autre clé privée, en citant les empreintes', async () => {
      const src = path.join(dir, 'a.ejson.gz');
      await writeFile(src, plain);
      await encryptFile(src, `${src}.enc`, keys.publicKey);
      await expect(decryptFile(`${src}.enc`, path.join(dir, 'b'), pair().privateKey)).rejects.toThrow(
        keyFingerprint(keys.publicKey),
      );
      expect(await exists(path.join(dir, 'b'))).toBe(false);
    });

    it('refuse un fichier modifié (données ou en-tête) et ne laisse aucun fichier', async () => {
      const src = path.join(dir, 'a.ejson.gz');
      await writeFile(src, plain);
      await encryptFile(src, `${src}.enc`, keys.publicKey);
      const original = await readFile(`${src}.enc`);

      for (const offset of [original.length - 100, 4 + 1 + 8 + 2 + 256 + 3]) {
        const altered = Buffer.from(original);
        altered.writeUInt8(altered.readUInt8(offset) ^ 0x01, offset);
        await writeFile(`${src}.enc`, altered);
        await expect(decryptFile(`${src}.enc`, path.join(dir, 'b'), keys.privateKey)).rejects.toThrow(
          /altérée/,
        );
        expect(await readdir(dir)).toEqual(['a.ejson.gz', 'a.ejson.gz.enc']);
      }
    });

    it('refuse un fichier qui n’est pas une sauvegarde chiffrée', async () => {
      await writeFile(path.join(dir, 'x.enc'), plain);
      await expect(
        decryptFile(path.join(dir, 'x.enc'), path.join(dir, 'y'), keys.privateKey),
      ).rejects.toThrow(/pas une sauvegarde chiffrée/);
    });

    it('generateBackupKeys : clé privée protégée par la phrase secrète', () => {
      const { publicKey, privateKey } = generateBackupKeys('phrase secrète de test');
      expect(privateKey).toContain('ENCRYPTED PRIVATE KEY');
      expect(() => createPrivateKey({ key: privateKey, passphrase: 'mauvaise phrase' })).toThrow();
      const key = createPrivateKey({ key: privateKey, passphrase: 'phrase secrète de test' });
      expect(keyFingerprint(key)).toBe(keyFingerprint(createPublicKey(publicKey)));
    }, 60_000);
  });

  describe('signature AWS V4', () => {
    // Exemple « GET Object » de la documentation AWS (Signature Version 4,
    // « Examples: Signature Calculations in AWS Signature Version 4 »).
    it('reproduit l’exemple officiel AWS', () => {
      const authorization = signV4({
        method: 'GET',
        pathname: '/test.txt',
        headers: {
          host: 'examplebucket.s3.amazonaws.com',
          range: 'bytes=0-9',
          'x-amz-content-sha256': 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
          'x-amz-date': '20130524T000000Z',
        },
        payloadHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        region: 'us-east-1',
        accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
        secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      });
      expect(authorization).toBe(
        'AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, ' +
          'SignedHeaders=host;range;x-amz-content-sha256;x-amz-date, ' +
          'Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41',
      );
    });
  });

  describe('configuration', () => {
    const full = {
      BACKUP_S3_BUCKET: 'b',
      BACKUP_S3_ENDPOINT: 'https://s3.example.test/',
      BACKUP_S3_ACCESS_KEY_ID: 'id',
      BACKUP_S3_SECRET_ACCESS_KEY: 'secret',
      BACKUP_PUBLIC_KEY_FILE: '/k.pem',
    };
    it('absente sans bucket, complète sinon', () => {
      expect(offsiteConfig({})).toBeNull();
      expect(offsiteConfig({ ...full, BACKUP_S3_PREFIX: '/vps/' })).toMatchObject({
        endpoint: 'https://s3.example.test',
        region: 'auto',
        prefix: 'vps',
      });
    });
    it('incomplète ou en http : erreur, jamais d’envoi', () => {
      expect(() => offsiteConfig({ ...full, BACKUP_PUBLIC_KEY_FILE: '' })).toThrow('BACKUP_PUBLIC_KEY_FILE');
      expect(() => offsiteConfig({ ...full, BACKUP_S3_ENDPOINT: 'http://s3.example.test' })).toThrow('https');
    });
  });

  describe('envoi', () => {
    const config = (publicKeyFile: string): OffsiteConfig => ({
      endpoint: 'https://s3.example.test',
      region: 'eu-test',
      bucket: 'sauvegardes',
      prefix: 'vps',
      accessKeyId: 'AKIDTEST',
      secretAccessKey: 'secret',
      publicKeyFile,
    });

    it('envoie le fichier chiffré, note le succès et supprime la copie temporaire', async () => {
      const keyFile = path.join(dir, 'pub.pem');
      await writeFile(keyFile, keys.publicKey.export({ type: 'spki', format: 'pem' }));
      const file = path.join(dir, 'lahiyarouwa-20261224-023000.ejson.gz');
      await writeFile(file, plain);
      const put = jest.fn(async () => undefined);

      const sent = await sendOffsite(file, config(keyFile), { put });
      expect(sent.objet).toBe('vps/lahiyarouwa-20261224-023000.ejson.gz.enc');
      const body = (put.mock.calls[0] as unknown[])[2] as Buffer;
      expect(body.subarray(0, 4).toString()).toBe('LHYB');

      // Ce qui est parti se déchiffre en la sauvegarde d'origine.
      await writeFile(path.join(dir, 'recu.enc'), body);
      await decryptFile(path.join(dir, 'recu.enc'), path.join(dir, 'recu.gz'), keys.privateKey);
      expect((await readFile(path.join(dir, 'recu.gz'))).equals(plain)).toBe(true);

      expect(await exists(`${file}.enc`)).toBe(false);
      expect(await readOffsiteStatus(dir)).toMatchObject({
        dernierEnvoi: { objet: sent.objet, octets: body.length, cle: keyFingerprint(keys.publicKey) },
      });
    });

    it('échec : erreur remontée, noté dans hors-site.json, dernier succès gardé', async () => {
      const keyFile = path.join(dir, 'pub.pem');
      await writeFile(keyFile, keys.publicKey.export({ type: 'spki', format: 'pem' }));
      const file = path.join(dir, 'lahiyarouwa-20261224-023000.ejson.gz');
      await writeFile(file, plain);
      await sendOffsite(file, config(keyFile), { put: async () => undefined });

      await expect(
        sendOffsite(file, config(keyFile), {
          put: async () => {
            throw new Error('Stockage hors site : HTTP 403 AccessDenied');
          },
        }),
      ).rejects.toThrow('AccessDenied');
      const status = await readOffsiteStatus(dir);
      expect(status?.dernierEnvoi).toBeDefined();
      expect(status?.dernierEchec?.erreur).toContain('AccessDenied');
      expect(await exists(`${file}.enc`)).toBe(false);
    });

    it('sans clé publique lisible : rien n’est envoyé', async () => {
      const file = path.join(dir, 'lahiyarouwa-20261224-023000.ejson.gz');
      await writeFile(file, plain);
      const put = jest.fn(async () => undefined);
      await expect(sendOffsite(file, config(path.join(dir, 'absente.pem')), { put })).rejects.toThrow();
      expect(put).not.toHaveBeenCalled();
    });

    it('putObject : PUT signé par chemin ; une erreur ne garde que le code S3', async () => {
      const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockResolvedValueOnce(new Response(null, { status: 200 }))
        .mockResolvedValueOnce(
          new Response(
            '<Error><Code>InvalidAccessKeyId</Code><AWSAccessKeyId>AKIDTEST</AWSAccessKeyId></Error>',
            { status: 403 },
          ),
        );
      try {
        const cfg = config('/k.pem');
        await putObject(cfg, 'vps/a.enc', Buffer.from('abc'), new Date('2026-12-24T02:30:00.123Z'));
        const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
        expect(String(url)).toBe('https://s3.example.test/sauvegardes/vps/a.enc');
        expect(init.method).toBe('PUT');
        const headers = init.headers as Record<string, string>;
        expect(headers['x-amz-date']).toBe('20261224T023000Z');
        expect(headers.authorization).toMatch(
          /^AWS4-HMAC-SHA256 Credential=AKIDTEST\/20261224\/eu-test\/s3\/aws4_request, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/,
        );

        const failure = putObject(cfg, 'vps/a.enc', Buffer.from('abc'));
        await expect(failure).rejects.toThrow('Stockage hors site : HTTP 403 InvalidAccessKeyId');
        await failure.catch((error: Error) => expect(error.message).not.toContain('AKIDTEST'));
      } finally {
        fetchMock.mockRestore();
      }
    });
  });
});
