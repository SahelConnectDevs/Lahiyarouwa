import type { QueryFilter, Types } from 'mongoose';

import { Notification, type NotificationDocument, type NotificationType } from '../models/Notification';
import { User } from '../models/User';
import { addDays } from '../utils/dates';
import * as rappelService from './rappel.service';
import type { Reminder } from './rappel.service';
import * as zoneService from './zone.service';

export interface NewNotification {
  user: string | Types.ObjectId;
  type: NotificationType;
  titre: string;
  corps: string;
  lien?: { ecran: string; ref?: string };
  /** Clé de dédoublonnage (facultative) : une même clé n'est créée qu'une fois par utilisatrice. */
  cle?: string;
}

/** Crée une notification ; ignorée (sans erreur) si sa clé existe déjà. Renvoie true si créée. */
export async function notify(input: NewNotification): Promise<boolean> {
  try {
    await Notification.create({ ...input, date: new Date() });
    return true;
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return false;
    throw error;
  }
}

/** Notifications de l'utilisatrice, les plus récentes d'abord, et le nombre de non lues. */
export async function list(userId: string, filter: { depuis?: Date; limit?: number } = {}) {
  const query: QueryFilter<NotificationDocument> = { user: userId };
  if (filter.depuis) query.date = { $gt: filter.depuis };
  const [items, nonLues] = await Promise.all([
    Notification.find(query)
      .sort({ date: -1 })
      .limit(filter.limit ?? 50),
    Notification.countDocuments({ user: userId, lu: false }),
  ]);
  return { items, nonLues };
}

/** Marque comme lues les notifications données (ou toutes si `ids` est absent). */
export async function markRead(userId: string, ids?: string[]): Promise<number> {
  const res = await Notification.updateMany(
    { user: userId, lu: false, ...(ids ? { _id: { $in: ids } } : {}) },
    { $set: { lu: true } },
  );
  return res.modifiedCount;
}

// --- Rappels planifiés -----------------------------------------------------

const SCREEN: Record<rappelService.ReminderType, string> = {
  pf: 'planification',
  cpn: 'cpn',
  vaccin: 'enfant',
};

const NIGER_DAY = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Africa/Niamey' });

/** Écart en jours calendaires (heure du Niger) : demain = 1, même si l'échéance est à minuit. */
function calendarDaysBetween(from: Date, to: Date): number {
  return Math.round((Date.parse(NIGER_DAY.format(to)) - Date.parse(NIGER_DAY.format(from))) / 86_400_000);
}

/** Étape d'un rappel : la veille, le jour même, ou en retard (une seule fois par échéance). */
function stage(reminder: Reminder, now: Date): 'veille' | 'jour' | 'retard' | null {
  if (reminder.enRetard) return 'retard';
  const days = calendarDaysBetween(now, reminder.date);
  if (days <= 0) return 'jour';
  if (days === 1) return 'veille';
  return null;
}

function reminderText(reminder: Reminder, step: 'veille' | 'jour' | 'retard') {
  const when = { veille: 'demain', jour: 'aujourd’hui', retard: 'en retard' }[step];
  const titre =
    step === 'retard'
      ? 'Rendez-vous en retard'
      : reminder.type === 'cpn'
        ? `Consultation prénatale ${when}`
        : reminder.type === 'vaccin'
          ? `Vaccin prévu ${when}`
          : `Planification familiale : ${when}`;
  const corps =
    step === 'retard'
      ? `${reminder.titre} : pensez à aller au centre de santé dès que possible.`
      : `${reminder.titre}.`;
  return { titre, corps };
}

/**
 * Crée les notifications de rappel du jour pour toutes les utilisatrices
 * qui les acceptent : la veille, le jour J, et une fois en cas de retard.
 * Idempotent (clés de dédoublonnage) : peut tourner plusieurs fois par jour.
 */
export async function generateReminderNotifications(
  now = new Date(),
): Promise<{ utilisatrices: number; creees: number }> {
  const users = await User.find(
    { role: 'user', isActive: true, notificationsActives: { $ne: false } },
    '_id',
  );
  let creees = 0;
  for (const user of users) {
    const reminders = await rappelService.upcoming(user._id.toString(), 1, now);
    // Vaccins en retard d'un même enfant : une seule notification groupée.
    const lateVaccines = new Map<string, Reminder[]>();
    for (const r of reminders) {
      if (r.type === 'vaccin' && r.enRetard) lateVaccines.set(r.ref, [...(lateVaccines.get(r.ref) ?? []), r]);
    }
    for (const [childId, late] of lateVaccines) {
      const prenom = late[0]!.titre.split(' — ').at(-1) ?? 'votre enfant';
      const created = await notify({
        user: user._id,
        type: 'rappel',
        titre: 'Vaccins en retard',
        corps:
          late.length === 1
            ? `${late[0]!.titre} : pensez à aller au centre de santé.`
            : `${late.length} vaccins en retard pour ${prenom} : pensez à aller au centre de santé.`,
        lien: { ecran: 'enfant', ref: childId },
        cle: `rappel:vaccin-retard:${childId}:${late[0]!.date.toISOString().slice(0, 10)}`,
      });
      if (created) creees += 1;
    }
    // Vaccins prévus le même jour pour un même enfant : une notification.
    const dueVaccines = new Map<string, { step: 'veille' | 'jour'; items: Reminder[] }>();
    for (const r of reminders) {
      if (r.type !== 'vaccin' || r.enRetard) continue;
      const step = stage(r, now);
      if (step !== 'veille' && step !== 'jour') continue;
      const key = `${r.ref}:${step}:${r.date.toISOString().slice(0, 10)}`;
      dueVaccines.set(key, { step, items: [...(dueVaccines.get(key)?.items ?? []), r] });
    }
    for (const [key, { step, items }] of dueVaccines) {
      const prenom = items[0]!.titre.split(' — ').at(-1) ?? 'votre enfant';
      const noms = items.map((r) => r.titre.split(' — ')[0]).join(', ');
      const created = await notify({
        user: user._id,
        type: 'rappel',
        titre: `${items.length > 1 ? 'Vaccins prévus' : 'Vaccin prévu'} ${step === 'veille' ? 'demain' : 'aujourd’hui'}`,
        corps: `${prenom} : ${noms}.`,
        lien: { ecran: 'enfant', ref: items[0]!.ref },
        cle: `rappel:vaccin:${key}`,
      });
      if (created) creees += 1;
    }
    for (const reminder of reminders) {
      if (reminder.type === 'vaccin') continue;
      const step = stage(reminder, now);
      if (!step) continue;
      const day = reminder.date.toISOString().slice(0, 10);
      const created = await notify({
        user: user._id,
        type: 'rappel',
        ...reminderText(reminder, step),
        lien: { ecran: SCREEN[reminder.type], ref: reminder.ref },
        cle: `rappel:${reminder.type}:${reminder.ref}:${reminder.titre}:${day}:${step}`,
      });
      if (created) creees += 1;
    }
  }
  return { utilisatrices: users.length, creees };
}

// --- Messages de l'équipe ----------------------------------------------------

export interface BroadcastInput {
  titre: string;
  corps: string;
  /** Destinataires : toutes les bénéficiaires, celles d'une zone, ou celles d'un agent. */
  zone?: string;
  relais?: string;
}

/** Envoie un message aux bénéficiaires ciblées ; renvoie le nombre de destinataires. */
export async function broadcast(input: BroadcastInput): Promise<{ destinataires: number }> {
  const zones = input.zone ? await zoneService.withDescendants(input.zone) : null;
  const users = await User.find(
    {
      role: 'user',
      isActive: true,
      ...(zones ? { zone: { $in: zones } } : {}),
      ...(input.relais ? { relais: input.relais } : {}),
    },
    '_id',
  );
  if (users.length) {
    const date = new Date();
    await Notification.insertMany(
      users.map((u) => ({ user: u._id, type: 'message', titre: input.titre, corps: input.corps, date })),
    );
  }
  return { destinataires: users.length };
}

/** Messages envoyés récemment (regroupés), pour l'historique de l'admin. */
export async function broadcastHistory(limit = 30) {
  return Notification.aggregate<{
    _id: { titre: string; date: Date };
    corps: string;
    destinataires: number;
    lus: number;
  }>([
    { $match: { type: 'message', date: { $gte: addDays(new Date(), -90) } } },
    {
      $group: {
        _id: { titre: '$titre', date: '$date' },
        corps: { $first: '$corps' },
        destinataires: { $sum: 1 },
        lus: { $sum: { $cond: ['$lu', 1, 0] } },
      },
    },
    { $sort: { '_id.date': -1 } },
    { $limit: limit },
  ]);
}
