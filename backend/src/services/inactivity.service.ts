import { User } from '../models/User';
import { inactivityMail } from '../templates/inactivityMail';
import { addDays } from '../utils/dates';
import * as auditService from './audit.service';
import { sendMail } from './mail.service';
import { notify } from './notification.service';
import { deleteUserAndData } from './userData.service';

/**
 * Comptes inactifs — promesse de la politique de confidentialité (§ 8) :
 * « après 3 ans sans aucune connexion, nous vous prévenons puis supprimons le
 * compte et ses données si vous ne vous reconnectez pas ».
 *
 * Seulement les bénéficiaires (rôle `user`) : les comptes d'agent et d'admin
 * sont gérés par l'équipe. La dernière activité est la dernière connexion, ou
 * la création du compte si elle ne s'est jamais connectée (inscrite par un agent).
 * Toute connexion efface l'avertissement (auth.service, completeLogin).
 */
export const INACTIVITY_YEARS = 3;
/** Délai entre l'avertissement et la suppression. */
export const INACTIVITY_NOTICE_DAYS = 30;

function threshold(now: Date): Date {
  const date = new Date(now);
  date.setUTCFullYear(date.getUTCFullYear() - INACTIVITY_YEARS);
  return date;
}

const inactiveSince = (date: Date) => ({
  role: 'user' as const,
  $expr: { $lt: [{ $ifNull: ['$lastLoginAt', '$createdAt'] }, date] },
});

export interface InactivityResult {
  avertis: number;
  supprimes: number;
}

export async function processInactiveAccounts(now = new Date()): Promise<InactivityResult> {
  const limit = threshold(now);

  // 1. Suppression : prévenues il y a au moins 30 jours, toujours sans connexion.
  const toDelete = await User.find({
    ...inactiveSince(limit),
    inactiviteAvertieLe: { $lte: addDays(now, -INACTIVITY_NOTICE_DAYS) },
  }).select('_id');
  for (const user of toDelete) {
    await deleteUserAndData(user._id);
    await auditService.record({
      action: 'compte.suppression_inactivite',
      cible: { type: 'user', id: user.id },
    });
  }

  // 2. Avertissement : notification dans l'app, e-mail si elle en a un, et son agent.
  const toWarn = await User.find({ ...inactiveSince(limit), inactiviteAvertieLe: { $exists: false } });
  const deleteAfter = addDays(now, INACTIVITY_NOTICE_DAYS);
  for (const user of toWarn) {
    user.inactiviteAvertieLe = now;
    await user.save();
    await notify({
      user: user._id,
      type: 'message',
      titre: 'Votre compte va être supprimé',
      corps: `Sans connexion depuis ${INACTIVITY_YEARS} ans, votre compte et vos données seront effacés dans ${INACTIVITY_NOTICE_DAYS} jours. Connectez-vous pour les garder.`,
      cle: `inactivite:${now.toISOString().slice(0, 10)}`,
    });
    if (user.relais) {
      await notify({
        user: user.relais,
        type: 'message',
        titre: 'Compte d’une bénéficiaire bientôt supprimé',
        corps: `${user.name} ne s'est pas connectée depuis ${INACTIVITY_YEARS} ans : son compte sera supprimé dans ${INACTIVITY_NOTICE_DAYS} jours si elle ne se reconnecte pas.`,
        cle: `inactivite:${user.id}:${now.toISOString().slice(0, 10)}`,
      });
    }
    if (user.email) {
      try {
        await sendMail(
          inactivityMail({ to: user.email, name: user.name, years: INACTIVITY_YEARS, deleteAfter }),
        );
      } catch {
        // Déjà signalé dans les logs par mail.service ; la notification reste.
      }
    }
    await auditService.record({
      action: 'compte.avertissement_inactivite',
      cible: { type: 'user', id: user.id },
    });
  }

  return { avertis: toWarn.length, supprimes: toDelete.length };
}
