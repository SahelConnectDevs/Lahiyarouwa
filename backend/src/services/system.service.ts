import { readFileSync, realpathSync } from 'node:fs';
import { readdir, stat, statfs } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import mongoose from 'mongoose';

import { AuditLog } from '../models/AuditLog';
import { BACKUP_PREFIX, BACKUP_SUFFIX } from '../scripts/backup';
import { offsiteConfig, readOffsiteStatus } from './backup/offsite';
import { addDays } from '../utils/dates';
import { isMailConfigured } from './mail.service';

/** Quota de stockage d'un cluster Atlas M0 (gratuit). */
export const ATLAS_M0_BYTES = 512 * 1024 * 1024;
function packageVersion(): string | null {
  try {
    return (
      (JSON.parse(readFileSync(path.join(process.cwd(), 'package.json'), 'utf8')) as { version?: string })
        .version ?? null
    );
  } catch {
    return null;
  }
}

/** Au-delà, la sauvegarde nocturne est considérée en retard. */
const BACKUP_MAX_AGE_HOURS = 36;

async function database() {
  const db = mongoose.connection.db;
  if (mongoose.connection.readyState !== 1 || !db) return { etat: 'hors ligne' as const };
  const started = Date.now();
  await db.admin().ping();
  const latenceMs = Date.now() - started;
  const stats = (await db.stats()) as {
    dataSize?: number;
    storageSize?: number;
    indexSize?: number;
    collections?: number;
  };
  const tailleOctets = (stats.storageSize ?? 0) + (stats.indexSize ?? 0);
  return {
    etat: 'en ligne' as const,
    latenceMs,
    collections: stats.collections ?? 0,
    tailleOctets,
    /** Part du quota Atlas M0 utilisée (indicatif si le cluster est plus grand). */
    quotaM0Pourcent: Math.round((tailleOctets / ATLAS_M0_BYTES) * 1000) / 10,
  };
}

/** Copie chiffrée hors du VPS : configuration et dernier envoi (aucun secret renvoyé). */
async function offsite(dir: string, now: Date) {
  let configure: boolean;
  try {
    configure = offsiteConfig() !== null;
  } catch (error) {
    return { configure: true as const, erreurConfiguration: (error as Error).message, enRetard: true };
  }
  const state = await readOffsiteStatus(dir);
  const last = state?.dernierEnvoi;
  const ageHeures = last
    ? Math.round(((now.getTime() - new Date(last.date).getTime()) / 3_600_000) * 10) / 10
    : null;
  return {
    configure,
    dernierEnvoi: last ? { ...last, ageHeures } : null,
    dernierEchec: state?.dernierEchec ?? null,
    enRetard: configure && (ageHeures === null || ageHeures > BACKUP_MAX_AGE_HOURS),
  };
}

async function backups(now: Date) {
  const dir = process.env.BACKUP_DIR;
  if (!dir) return { configure: false as const };
  try {
    const files = (await readdir(dir))
      .filter((f) => f.startsWith(BACKUP_PREFIX) && f.endsWith(BACKUP_SUFFIX))
      .sort();
    const last = files.at(-1);
    const info = last ? await stat(path.join(dir, last)) : null;
    const disk = await statfs(dir);
    const ageHeures = info
      ? Math.round(((now.getTime() - info.mtime.getTime()) / 3_600_000) * 10) / 10
      : null;
    return {
      configure: true as const,
      nombre: files.length,
      derniere: info && last ? { fichier: last, date: info.mtime, tailleOctets: info.size, ageHeures } : null,
      enRetard: ageHeures === null || ageHeures > BACKUP_MAX_AGE_HOURS,
      disqueLibreOctets: disk.bavail * disk.bsize,
      disqueTotalOctets: disk.blocks * disk.bsize,
      horsSite: await offsite(dir, now),
    };
  } catch {
    return { configure: true as const, erreur: 'Dossier des sauvegardes illisible.' };
  }
}

/** État du serveur pour l'écran « Système » de l'admin-web (aucune donnée personnelle). */
export async function status(now = new Date()) {
  const since = addDays(now, -1);
  const [db, sauvegardes, echecsConnexion, exports] = await Promise.all([
    database(),
    backups(now),
    AuditLog.countDocuments({ action: 'auth.login.failed', date: { $gte: since } }),
    AuditLog.countDocuments({ action: /^export\./, date: { $gte: since } }),
  ]);
  const memory = process.memoryUsage();
  return {
    date: now,
    version: packageVersion(),
    // `current` est un lien vers la release : son vrai nom date le déploiement.
    release: path.basename(realpathSync(process.cwd())),
    node: process.version,
    environnement: process.env.NODE_ENV ?? 'development',
    demarreIlYaSecondes: Math.round(process.uptime()),
    memoire: {
      processusOctets: memory.rss,
      systemeLibreOctets: os.freemem(),
      systemeTotalOctets: os.totalmem(),
    },
    chargeMoyenne: os.loadavg().map((n) => Math.round(n * 100) / 100),
    base: db,
    sauvegardes,
    mail: { configure: isMailConfigured() },
    dernieres24h: { echecsConnexion, exports },
  };
}
