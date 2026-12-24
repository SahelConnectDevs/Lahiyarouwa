import { Schema, model, type HydratedDocumentFromSchema } from 'mongoose';

export const ROLES = ['user', 'relais', 'admin'] as const;
export type Role = (typeof ROLES)[number];

/**
 * - inscription : accord pour que son compte soit créé (inscription par un agent) ;
 * - partage : accord pour que son agent voie son suivi (= partageRelais) ;
 * - retrait_partage : retrait de cet accord.
 */
export const CONSENT_TYPES = ['inscription', 'partage', 'retrait_partage'] as const;
export type ConsentType = (typeof CONSENT_TYPES)[number];
/** application : donné par la femme elle-même dans l'app ; oral / ecrit : recueilli par un agent. */
export const CONSENT_MODES = ['application', 'oral', 'ecrit'] as const;
export type ConsentMode = (typeof CONSENT_MODES)[number];

const userSchema = new Schema(
  {
    // Identifiant principal de connexion, normalisé en "+227XXXXXXXX" (voir
    // utils/phone.ts). Optionnel au niveau du schéma uniquement pour laisser
    // un admin s'inscrire par e-mail ; l'inscription mobile l'exige.
    phone: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    // select: false : jamais renvoyé par une requête User.find() par défaut,
    // il faut explicitement .select('+passwordHash') (voir auth.service.ts).
    passwordHash: { type: String, required: true, select: false },
    name: { type: String, required: true, trim: true },
    birthDate: { type: Date },
    // 'relais' correspond à la feature lib/features/relais côté mobile
    // (agent de santé communautaire) ; 'admin' est pour l'admin-web, qui
    // s'authentifie contre cette même collection.
    role: { type: String, enum: ROLES, default: 'user' },
    // Un compte désactivé par un admin ne peut plus se connecter, et ses
    // tokens en cours sont refusés (voir requireAuth).
    isActive: { type: Boolean, default: true },
    // Incrémenté au changement de mot de passe / à la désactivation pour
    // invalider tous les JWT déjà émis (voir utils/jwt.ts).
    tokenVersion: { type: Number, default: 0 },
    lastLoginAt: { type: Date },
    // Compte de bénéficiaire sans connexion depuis 3 ans : date à laquelle
    // elle a été prévenue de la suppression prochaine (services/inactivity.service.ts).
    // Effacé à la connexion suivante.
    inactiviteAvertieLe: { type: Date },
    // Mot de passe provisoire donné par un admin (création du compte ou
    // réinitialisation) : l'utilisateur doit le changer à sa prochaine
    // connexion. Remis à false par POST /auth/me/password.
    mustChangePassword: { type: Boolean, default: false },
    // Agent communautaire (compte de rôle 'relais') qui suit cette
    // bénéficiaire, assigné depuis l'admin-web. Ses alertes lui sont routées.
    relais: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    /** Zone d'intervention (agent) ou de résidence (bénéficiaire), texte libre. */
    secteur: { type: String, trim: true, maxlength: 300 },
    // Zone de la liste gérée par l'admin (models/Zone.ts). Quand elle est
    // renseignée, `secteur` contient son chemin complet (« Niamey › Commune V »),
    // tenu à jour si la zone est renommée ou déplacée.
    zone: { type: Schema.Types.ObjectId, ref: 'Zone', index: true },
    // Consentement explicite de la bénéficiaire : tant qu'il est à false, son
    // agent ne voit que son identité et les alertes qu'elle a elle-même
    // envoyées — jamais son suivi (grossesse, méthode de PF, rappels).
    partageRelais: { type: Boolean, default: false },
    /** Notifications de rappel sur le téléphone (désactivables dans l'app). */
    notificationsActives: { type: Boolean, default: true },
    /** Agent qui a inscrit cette bénéficiaire (inscription sur le terrain), sinon absent. */
    inscritPar: { type: Schema.Types.ObjectId, ref: 'User' },
    // Journal des consentements, jamais réécrit : qui a donné quel accord,
    // quand, comment (dans l'app, oralement devant un agent, sur fiche papier).
    consentements: {
      type: [
        new Schema(
          {
            type: { type: String, enum: CONSENT_TYPES, required: true },
            mode: { type: String, enum: CONSENT_MODES, required: true },
            date: { type: Date, required: true },
            /** Agent qui a recueilli l'accord (inscription sur le terrain). */
            recueilliPar: { type: Schema.Types.ObjectId, ref: 'User' },
            /** N° de la fiche de consentement papier, si elle existe. */
            reference: { type: String, trim: true, maxlength: 60 },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
  },
  {
    timestamps: true,
    // Quand un User est inclus dans une autre réponse (populate : alerte,
    // note de suivi), même forme que les autres documents : `id` en chaîne,
    // jamais de hash. Les réponses de profil passent par toPublicUser().
    toJSON: {
      versionKey: false,
      transform(_doc: unknown, ret: Record<string, unknown>) {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.passwordHash;
        return ret;
      },
    },
  },
);

// Uniques seulement quand le champ existe : un compte peut n'avoir qu'un
// téléphone ou qu'un e-mail.
userSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: 'string' } } });
userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } });

export type UserDocument = HydratedDocumentFromSchema<typeof userSchema>;

export const User = model('User', userSchema);
