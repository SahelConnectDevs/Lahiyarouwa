import { randomBytes } from 'node:crypto';

import type { QueryFilter } from 'mongoose';

import { Alert } from '../models/Alert';
import { Child } from '../models/Child';
import { ContractionSession } from '../models/ContractionSession';
import { ContraceptionRecord } from '../models/ContraceptionRecord';
import { ContraceptiveMethod } from '../models/ContraceptiveMethod';
import { Pregnancy } from '../models/Pregnancy';
import { LoginChallenge } from '../models/LoginChallenge';
import { VoiceMessage } from '../models/VoiceMessage';
import { User, type Role, type UserDocument } from '../models/User';
import { VaccinationRecord } from '../models/VaccinationRecord';
import { AppError } from '../utils/AppError';
import { addDays } from '../utils/dates';
import { escapeRegex, paginated, type Paginated, type Pagination } from '../utils/pagination';
import { hashPassword, temporaryPassword } from '../utils/password';
import * as passwordResetService from './passwordReset.service';
import * as zoneService from './zone.service';
import { toPublicUser, type PublicUser } from './auth.service';
import { deleteUserAndData } from './userData.service';

export interface AdminUser extends PublicUser {
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  /** Id de l'agent communautaire assigné (bénéficiaire). */
  relais: string | null;
  secteur: string | null;
  /** Zone de la liste gérée (le chemin est dans `secteur`). */
  zone: string | null;
}

function toAdminUser(user: UserDocument): AdminUser {
  return {
    ...toPublicUser(user),
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt ?? null,
    createdAt: user.createdAt,
    relais: user.relais?.toString() ?? null,
    secteur: user.secteur ?? null,
    zone: user.zone?.toString() ?? null,
  };
}

/** Chiffres du tableau de bord de l'admin-web. */
export async function stats(now = new Date()) {
  const since30 = addDays(now, -30);
  const [
    usersByRole,
    nouveaux30j,
    actifs30j,
    grossessesEnCours,
    enfants,
    vaccinations,
    seancesContractions,
    alertes,
    methodesEnCours,
    sansAgent,
  ] = await Promise.all([
    User.aggregate<{ _id: string; count: number }>([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    User.countDocuments({ createdAt: { $gte: since30 } }),
    User.countDocuments({ lastLoginAt: { $gte: since30 } }),
    Pregnancy.countDocuments({ status: 'en_cours' }),
    Child.countDocuments(),
    VaccinationRecord.countDocuments(),
    ContractionSession.countDocuments(),
    Alert.aggregate<{ _id: string; count: number }>([{ $group: { _id: '$statut', count: { $sum: 1 } } }]),
    ContraceptionRecord.aggregate<{ _id: unknown; count: number }>([
      { $match: { statut: 'en_cours' } },
      { $group: { _id: '$methode', count: { $sum: 1 } } },
    ]),
    User.countDocuments({ role: 'user', relais: { $exists: false } }),
  ]);
  const methodNames = await ContraceptiveMethod.find(
    { _id: { $in: methodesEnCours.map((row) => row._id) } },
    { nom: 1 },
  );

  const byKey = (rows: { _id: string; count: number }[]) =>
    Object.fromEntries(rows.map((row) => [row._id, row.count])) as Record<string, number>;
  const roles = byKey(usersByRole);

  return {
    utilisateurs: {
      total: Object.values(roles).reduce((sum, n) => sum + n, 0),
      parRole: { user: roles.user ?? 0, relais: roles.relais ?? 0, admin: roles.admin ?? 0 },
      nouveaux30j,
      actifs30j,
    },
    grossessesEnCours,
    enfants,
    vaccinations,
    seancesContractions,
    alertes: byKey(alertes),
    planification: {
      methodesEnCours: methodesEnCours.reduce((sum, row) => sum + row.count, 0),
      parMethode: Object.fromEntries(
        methodesEnCours.map((row) => [
          methodNames.find((m) => m._id.equals(row._id as never))?.nom ?? 'Méthode supprimée',
          row.count,
        ]),
      ),
    },
    beneficiairesSansAgent: sansAgent,
  };
}

export async function listUsers(
  filter: { search?: string; role?: Role; isActive?: boolean; relais?: string; sansAgent?: boolean },
  pagination: Pagination,
): Promise<Paginated<AdminUser>> {
  const query: QueryFilter<UserDocument> = {};
  if (filter.role) query.role = filter.role;
  if (filter.isActive !== undefined) query.isActive = filter.isActive;
  if (filter.relais) query.relais = filter.relais;
  if (filter.sansAgent) query.relais = { $exists: false };
  if (filter.search) {
    const pattern = new RegExp(escapeRegex(filter.search), 'i');
    query.$or = [{ name: pattern }, { phone: pattern }, { email: pattern }];
  }

  const [users, total] = await Promise.all([
    User.find(query).sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit),
    User.countDocuments(query),
  ]);
  return paginated(users.map(toAdminUser), total, pagination);
}

/** Fiche d'une utilisatrice pour l'admin-web : profil + volume de données liées. */
export async function getUser(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw AppError.notFound('Utilisateur introuvable.');

  const [grossesseEnCours, enfants, vaccinations, alertes] = await Promise.all([
    Pregnancy.exists({ user: user._id, status: 'en_cours' }),
    Child.countDocuments({ user: user._id }),
    VaccinationRecord.countDocuments({ user: user._id }),
    Alert.countDocuments({ user: user._id }),
  ]);

  // Journal des consentements avec le nom de l'agent qui les a recueillis
  // (traçabilité : qui a dit oui à quoi, quand, comment).
  const agentIds = [user.inscritPar, ...user.consentements.map((c) => c.recueilliPar)].filter(Boolean);
  const agents = await User.find({ _id: { $in: agentIds } }, 'name');
  const agentRef = (id: unknown) => {
    const agent = id ? agents.find((a) => a._id.equals(id as string)) : undefined;
    return agent ? { id: agent._id.toString(), name: agent.name } : null;
  };

  return {
    ...toAdminUser(user),
    inscritPar: agentRef(user.inscritPar),
    consentements: user.consentements.map((c) => ({
      type: c.type,
      mode: c.mode,
      date: c.date,
      reference: c.reference ?? null,
      recueilliPar: agentRef(c.recueilliPar),
    })),
    resume: { grossesseEnCours: Boolean(grossesseEnCours), enfants, vaccinations, alertes },
  };
}

/**
 * Change le rôle, active/désactive un compte, assigne un agent communautaire
 * (`relais`, null pour retirer) ou un secteur. Un admin ne peut pas se
 * rétrograder ni se désactiver lui-même.
 */
export async function updateUser(
  adminId: string,
  userId: string,
  input: {
    role?: Role;
    isActive?: boolean;
    relais?: string | null;
    secteur?: string | null;
    zone?: string | null;
    email?: string | null;
  },
): Promise<AdminUser> {
  if (adminId === userId && (input.isActive === false || (input.role && input.role !== 'admin'))) {
    throw AppError.forbidden('Vous ne pouvez pas retirer vos propres droits administrateur.');
  }

  const user = await User.findById(userId);
  if (!user) throw AppError.notFound('Utilisateur introuvable.');

  if (input.relais) {
    if (input.relais === userId) {
      throw AppError.validation('Données invalides.', {
        relais: 'Un compte ne peut pas être son propre agent.',
      });
    }
    if (!(await User.exists({ _id: input.relais, role: 'relais', isActive: true }))) {
      throw AppError.validation('Données invalides.', {
        relais: "Ce compte n'est pas un agent communautaire actif.",
      });
    }
  }

  // Admins et agents se connectent par e-mail avec un code envoyé à cette
  // adresse : leur compte doit en avoir une.
  const nextRole = input.role ?? user.role;
  const nextEmail = input.email === undefined ? (user.email ?? null) : input.email;
  if (nextRole === 'admin' || nextRole === 'relais') {
    if (input.email === null) {
      throw AppError.validation('Données invalides.', {
        email: "L'e-mail est obligatoire pour un administrateur ou un agent.",
      });
    }
    if (input.role && input.role !== user.role && !nextEmail) {
      throw AppError.validation('Données invalides.', {
        role: `Renseignez d'abord l'e-mail de ce compte : ${
          input.role === 'admin' ? 'un administrateur' : 'un agent'
        } s'en sert pour se connecter et y reçoit son code.`,
      });
    }
  }
  if (
    input.email &&
    input.email !== user.email &&
    (await User.exists({ email: input.email, _id: { $ne: user._id } }))
  ) {
    throw AppError.validation('Données invalides.', { email: 'Un compte existe déjà avec cet e-mail.' });
  }

  if (input.role !== undefined && input.role !== user.role) {
    // Un agent qui perd son rôle libère ses bénéficiaires et ses alertes ouvertes.
    if (user.role === 'relais') await releaseBeneficiaries(user._id.toString());
    user.role = input.role;
  }
  if (input.relais !== undefined && String(user.relais ?? '') !== String(input.relais ?? '')) {
    user.set('relais', input.relais ?? undefined);
    // Les alertes encore ouvertes suivent la bénéficiaire chez son nouvel agent.
    await Alert.updateMany(
      { user: user._id, statut: { $ne: 'traitee' } },
      input.relais ? { $set: { relais: input.relais } } : { $unset: { relais: '' } },
    );
    // De même pour ses messages vocaux pas encore écoutés.
    await VoiceMessage.updateMany(
      { user: user._id, ecouteLe: { $exists: false } },
      input.relais ? { $set: { relais: input.relais } } : { $unset: { relais: '' } },
    );
  }
  if (input.zone !== undefined) {
    // Une zone de la liste remplace le texte libre ; null retire la zone et son libellé.
    if (input.zone) {
      user.set('secteur', await zoneService.requireActivePath(input.zone));
      user.set('zone', input.zone);
    } else {
      user.set('zone', undefined);
      user.set('secteur', undefined);
    }
  } else if (input.secteur !== undefined) {
    // Texte libre saisi à la main : la zone de la liste ne correspond plus.
    user.set('secteur', input.secteur || undefined);
    user.set('zone', undefined);
  }
  if (input.email !== undefined && input.email !== (user.email ?? null)) {
    user.set('email', input.email || undefined);
    // Les codes déjà envoyés à l'ancienne adresse ne servent plus.
    await LoginChallenge.deleteMany({ user: user._id });
  }
  if (input.isActive !== undefined && input.isActive !== user.isActive) {
    user.isActive = input.isActive;
    // Déconnecte immédiatement le compte désactivé sur tous ses appareils.
    if (!input.isActive) user.tokenVersion += 1;
  }
  await user.save();
  return toAdminUser(user);
}

async function releaseBeneficiaries(relaisId: string): Promise<void> {
  await Promise.all([
    User.updateMany({ relais: relaisId }, { $unset: { relais: '' } }),
    Alert.updateMany({ relais: relaisId, statut: { $ne: 'traitee' } }, { $unset: { relais: '' } }),
    VoiceMessage.updateMany({ relais: relaisId, ecouteLe: { $exists: false } }, { $unset: { relais: '' } }),
  ]);
}

/** Agents communautaires avec leur charge (bénéficiaires, alertes ouvertes), pour l'écran d'affectation. */
export async function listAgents() {
  const agents = await User.find({ role: 'relais' }).sort({ name: 1 });
  return Promise.all(
    agents.map(async (agent) => ({
      ...toAdminUser(agent),
      beneficiaires: await User.countDocuments({ relais: agent._id }),
      alertesOuvertes: await Alert.countDocuments({ relais: agent._id, statut: { $ne: 'traitee' } }),
    })),
  );
}

async function assertActiveAgent(relaisId: string): Promise<void> {
  if (!(await User.exists({ _id: relaisId, role: 'relais', isActive: true }))) {
    throw AppError.validation('Données invalides.', {
      relais: "Ce compte n'est pas un agent communautaire actif.",
    });
  }
}

export interface CreatedAccount {
  user: AdminUser;
  /** Compte avec e-mail : lien pour choisir son mot de passe envoyé à cette adresse. */
  invitation?: { email: string; expiresAt: Date };
  /**
   * Sans e-mail (ou si l'envoi du lien a échoué) : mot de passe provisoire
   * affiché une seule fois à l'admin, à transmettre à la personne.
   */
  temporaryPassword?: string;
  /** Le lien n'a pas pu être envoyé : `temporaryPassword` le remplace. */
  invitationFailed?: boolean;
}

/**
 * Crée un compte depuis l'admin-web, quel que soit le rôle : bénéficiaire,
 * agent communautaire ou administrateur (e-mail obligatoire pour ces deux
 * derniers, qui se connectent avec un code envoyé par e-mail).
 *
 * Avec un e-mail, la personne reçoit un lien pour choisir elle-même son mot
 * de passe (personne d'autre ne le connaît) ; d'ici là le compte a un mot de
 * passe aléatoire que personne ne connaît. Sans e-mail (bénéficiaire sans
 * adresse), ou si l'envoi échoue, un mot de passe provisoire est renvoyé à
 * l'admin et devra être changé à la première connexion. Le consentement au
 * partage avec l'agent (`partageRelais`) reste à false : seule la
 * bénéficiaire peut le donner.
 */
export async function createUser(
  input: {
    name: string;
    phone: string;
    email?: string;
    role: Role;
    secteur?: string;
    zone?: string;
    relais?: string;
  },
  adminId?: string,
): Promise<CreatedAccount> {
  if (await User.exists({ phone: input.phone })) {
    throw AppError.validation('Données invalides.', { phone: 'Un compte existe déjà avec ce numéro.' });
  }
  if (input.email && (await User.exists({ email: input.email }))) {
    throw AppError.validation('Données invalides.', { email: 'Un compte existe déjà avec cet e-mail.' });
  }
  if (input.role !== 'user' && !input.email) {
    throw AppError.validation('Données invalides.', {
      email: "L'e-mail est obligatoire pour un administrateur ou un agent.",
    });
  }
  const relais = input.role === 'user' ? input.relais : undefined;
  if (relais) await assertActiveAgent(relais);

  const secteur = input.zone ? await zoneService.requireActivePath(input.zone) : input.secteur || undefined;

  let password: string | undefined;
  const user = await User.create({
    name: input.name,
    phone: input.phone,
    email: input.email || undefined,
    role: input.role,
    secteur,
    zone: input.zone || undefined,
    relais,
    // Avec e-mail : mot de passe aléatoire jamais communiqué, la personne
    // choisit le sien avec le lien. Sans e-mail : mot de passe provisoire.
    passwordHash: await hashPassword(
      input.email ? randomBytes(32).toString('base64url') : (password ??= temporaryPassword()),
    ),
    mustChangePassword: !input.email,
  });

  if (!password) {
    try {
      const admin = adminId ? await User.findById(adminId).select('name') : null;
      const invitation = await passwordResetService.sendInvitation(user.id, admin?.name);
      return { user: toAdminUser(user), invitation };
    } catch (error) {
      // Compte créé quand même : l'admin transmet un mot de passe provisoire.
      // eslint-disable-next-line no-console -- le détail de l’échec reste dans les logs du serveur
      console.warn(`Invitation non envoyée (${user.id}) : ${(error as Error).message}`);
      password = temporaryPassword();
      user.set('passwordHash', await hashPassword(password));
      user.mustChangePassword = true;
      await user.save();
      return { user: toAdminUser(user), temporaryPassword: password, invitationFailed: true };
    }
  }
  return { user: toAdminUser(user), temporaryPassword: password };
}

/**
 * Renvoie le lien pour choisir son mot de passe à un compte qui a un e-mail
 * (invitation expirée, ou mot de passe oublié signalé à l'équipe). Ne change
 * pas le mot de passe actuel tant que le lien n'est pas utilisé.
 */
export async function sendPasswordLink(
  adminId: string,
  userId: string,
): Promise<{ email: string; expiresAt: Date }> {
  if (adminId === userId) {
    throw AppError.forbidden('Changez votre propre mot de passe depuis « Mon compte ».');
  }
  const admin = await User.findById(adminId).select('name');
  return passwordResetService.sendInvitation(userId, admin?.name);
}

/**
 * Remplace le mot de passe d'un compte par un mot de passe provisoire (mot
 * de passe oublié) : déconnecte tous ses appareils et annule ses connexions
 * en attente de code. Pour son propre compte, un admin change son mot de
 * passe normalement (il doit connaître l'actuel).
 */
export async function resetPassword(adminId: string, userId: string): Promise<{ temporaryPassword: string }> {
  if (adminId === userId) {
    throw AppError.forbidden('Changez votre propre mot de passe depuis « Mon compte ».');
  }
  const user = await User.findById(userId);
  if (!user) throw AppError.notFound('Utilisateur introuvable.');

  const password = temporaryPassword();
  user.set('passwordHash', await hashPassword(password));
  user.mustChangePassword = true;
  user.tokenVersion += 1;
  await user.save();
  await LoginChallenge.deleteMany({ user: user._id });
  return { temporaryPassword: password };
}

export async function deleteUser(adminId: string, userId: string): Promise<void> {
  if (adminId === userId) {
    throw AppError.forbidden('Utilisez une autre session admin pour supprimer ce compte.');
  }
  if (!(await User.exists({ _id: userId }))) throw AppError.notFound('Utilisateur introuvable.');
  await deleteUserAndData(userId);
}
