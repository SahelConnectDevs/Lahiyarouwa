import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { Types } from 'mongoose';

import { env } from '../config/env';
import { Alert } from '../models/Alert';
import type { Langue } from '../models/Conseil';
import type { UserDocument } from '../models/User';
import { VoiceMessage, type VoiceContexte, type VoiceMessageDocument } from '../models/VoiceMessage';
import { AppError } from '../utils/AppError';
import { addDays } from '../utils/dates';

/** Taille maximale d'un message vocal (≈ 2 min en AAC basse qualité). */
export const MAX_VOICE_BYTES = 2 * 1024 * 1024;

/** Lien d'écoute valable 5 minutes. */
const LINK_TTL_SECONDS = 5 * 60;

/** Formats acceptés → extension du fichier, avec la signature des premiers octets. */
const FORMATS: Record<string, { ext: string; matches(head: Buffer): boolean }> = {
  'audio/mp4': { ext: 'm4a', matches: (h) => h.subarray(4, 8).toString('latin1') === 'ftyp' },
  'audio/m4a': { ext: 'm4a', matches: (h) => h.subarray(4, 8).toString('latin1') === 'ftyp' },
  'audio/x-m4a': { ext: 'm4a', matches: (h) => h.subarray(4, 8).toString('latin1') === 'ftyp' },
  'audio/aac': { ext: 'aac', matches: (h) => h[0] === 0xff && (h[1]! & 0xf0) === 0xf0 },
  'audio/mpeg': {
    ext: 'mp3',
    matches: (h) =>
      h.subarray(0, 3).toString('latin1') === 'ID3' || (h[0] === 0xff && (h[1]! & 0xe0) === 0xe0),
  },
  'audio/ogg': { ext: 'ogg', matches: (h) => h.subarray(0, 4).toString('latin1') === 'OggS' },
  'audio/webm': { ext: 'webm', matches: (h) => h.readUInt32BE(0) === 0x1a45dfa3 },
  'audio/wav': { ext: 'wav', matches: (h) => h.subarray(0, 4).toString('latin1') === 'RIFF' },
};
export const VOICE_MIME_TYPES = Object.keys(FORMATS);

/** Dossier des fichiers audio (VOICE_DIR, partagé entre les déploiements sur le VPS). */
export function voiceDir(): string {
  if (process.env.VOICE_DIR) return process.env.VOICE_DIR;
  return env.nodeEnv === 'test'
    ? path.join(tmpdir(), 'lahiyarouwa-vocaux-test')
    : path.join(process.cwd(), 'data', 'vocaux');
}

/**
 * Vérifie un fichier audio reçu : format accepté, taille, et premiers octets
 * conformes au type annoncé. Renvoie le type normalisé et l'extension.
 */
export function checkAudio(
  rawMime: string,
  data: Buffer,
  maxBytes = MAX_VOICE_BYTES,
  tooLong = 'Message vocal trop long (2 minutes au maximum).',
): { mime: string; ext: string } {
  const mime = rawMime.split(';')[0]!.trim().toLowerCase();
  const format = FORMATS[mime];
  if (!format) throw new AppError('Format audio non pris en charge.', 415);
  if (!Buffer.isBuffer(data) || data.length < 16) {
    throw AppError.validation('Données invalides.', { audio: 'Message vocal vide.' });
  }
  if (data.length > maxBytes) throw new AppError(tooLong, 413);
  if (!format.matches(data)) {
    throw AppError.validation('Données invalides.', {
      audio: 'Le fichier ne correspond pas au format annoncé.',
    });
  }
  return { mime, ext: format.ext };
}

export function absolutePath(fichier: string): string {
  const root = path.resolve(voiceDir());
  const full = path.resolve(root, fichier);
  // Défense en profondeur : le chemin stocké reste toujours dans VOICE_DIR.
  if (!full.startsWith(root + path.sep)) throw AppError.notFound('Message vocal introuvable.');
  return full;
}

/**
 * Enregistre un message vocal de l'utilisatrice. Pour un signalement, il est
 * joint à son alerte (une seule fois) ; depuis l'assistant, il est adressé à
 * son agent. Dans les deux cas, le destinataire est son agent actuel.
 */
export async function saveVoice(
  user: UserDocument,
  input: {
    contexte: VoiceContexte;
    alerteId?: string;
    langue?: Langue;
    duree?: number;
    mime: string;
    data: Buffer;
  },
): Promise<VoiceMessageDocument> {
  const { mime, ext } = checkAudio(input.mime, input.data);

  let alertId: string | undefined;
  if (input.contexte === 'alerte') {
    const alert = await Alert.findOne({ _id: input.alerteId, user: user._id });
    if (!alert) throw AppError.notFound('Alerte introuvable.');
    if (alert.vocal) throw AppError.conflict('Un message vocal est déjà joint à cette alerte.');
    alertId = alert._id.toString();
  }

  const doc = new VoiceMessage({
    user: user._id,
    relais: user.relais,
    contexte: input.contexte,
    alerte: alertId,
    langue: input.langue,
    duree: input.duree ? Math.min(180, Math.max(1, Math.round(input.duree))) : undefined,
    mime,
    taille: input.data.length,
  });
  const month = new Date().toISOString().slice(0, 7);
  doc.fichier = `${month}/${doc._id.toString()}.${ext}`;
  const full = absolutePath(doc.fichier);
  await mkdir(path.dirname(full), { recursive: true, mode: 0o700 });
  await writeFile(full, input.data, { mode: 0o600 });
  try {
    await doc.save();
    if (alertId) await Alert.updateOne({ _id: alertId }, { $set: { vocal: doc._id } });
  } catch (error) {
    await unlink(full).catch(() => undefined);
    throw error;
  }
  return doc;
}

function signature(id: string, exp: number): string {
  return createHmac('sha256', env.jwtSecret).update(`vocal:${id}:${exp}`).digest('base64url');
}

/**
 * Lien d'écoute temporaire. Un agent n'écoute que les messages qui lui sont
 * adressés ; l'équipe (admin) écoute ceux joints aux alertes, qu'elle suit
 * déjà, et ceux des femmes sans agent. La première écoute par l'agent est notée.
 */
export async function listenLink(viewer: UserDocument, id: string) {
  const doc = await VoiceMessage.findById(id);
  const allowed =
    doc &&
    ((viewer.role === 'relais' && String(doc.relais) === viewer._id.toString()) ||
      (viewer.role === 'admin' && (doc.contexte === 'alerte' || !doc.relais)));
  if (!doc || !allowed) throw AppError.notFound('Message vocal introuvable.');
  if (!doc.ecouteLe && (viewer.role === 'relais' || !doc.relais)) {
    doc.ecouteLe = new Date();
    doc.ecoutePar = viewer._id;
    await doc.save();
  }
  const exp = Math.floor(Date.now() / 1000) + LINK_TTL_SECONDS;
  return { url: `/api/vocaux/${id}/audio?exp=${exp}&sig=${signature(id, exp)}`, expiresIn: LINK_TTL_SECONDS };
}

/** Fichier à envoyer pour un lien d'écoute valide (sinon 404, sans dire pourquoi). */
export async function openAudio(
  id: string,
  exp: number,
  sig: string,
): Promise<{ path: string; mime: string }> {
  const expected = Buffer.from(signature(id, exp));
  const given = Buffer.from(sig);
  const valid =
    Number.isFinite(exp) &&
    exp > Date.now() / 1000 &&
    expected.length === given.length &&
    timingSafeEqual(expected, given);
  const doc = valid ? await VoiceMessage.findById(id).select('+fichier') : null;
  if (!doc) throw AppError.notFound('Message vocal introuvable.');
  return { path: absolutePath(doc.fichier), mime: doc.mime };
}

const listPopulate = [
  { path: 'user', select: 'name phone secteur' },
  { path: 'alerte', select: 'signe statut createdAt' },
  { path: 'ecoutePar', select: 'name' },
];

/** Messages adressés à un agent (ses bénéficiaires), les plus récents d'abord. */
export async function listForRelais(relaisId: string) {
  return VoiceMessage.find({ relais: relaisId }).sort({ date: -1 }).limit(200).populate(listPopulate);
}

/** Admin : messages de l'assistant envoyés par des femmes sans agent (l'équipe les rappelle). */
export async function listWithoutAgent() {
  return VoiceMessage.find({ relais: { $exists: false }, contexte: 'assistant' })
    .sort({ date: -1 })
    .limit(200)
    .populate(listPopulate);
}

type StoredFile = { _id: Types.ObjectId; fichier: string };

async function removeFiles(docs: StoredFile[]): Promise<void> {
  await Promise.all(docs.map((d) => unlink(absolutePath(d.fichier)).catch(() => undefined)));
}

/** Suppression de compte : messages et fichiers audio. */
export async function deleteForUser(userId: Types.ObjectId | string): Promise<void> {
  const docs = await VoiceMessage.find({ user: userId }).select('+fichier').lean<StoredFile[]>();
  await removeFiles(docs);
  await VoiceMessage.deleteMany({ user: userId });
}

/** Effacement automatique après un an (lancé par la tâche quotidienne des notifications). */
export async function purgeOld(days = 365, now = new Date()): Promise<number> {
  const docs = await VoiceMessage.find({ date: { $lt: addDays(now, -days) } })
    .select('+fichier')
    .lean<StoredFile[]>();
  await removeFiles(docs);
  await VoiceMessage.deleteMany({ _id: { $in: docs.map((d) => d._id) } });
  await Alert.updateMany({ vocal: { $in: docs.map((d) => d._id) } }, { $unset: { vocal: '' } });
  return docs.length;
}
