import { Schema, model, type HydratedDocumentFromSchema } from 'mongoose';

/** Conservation : 90 jours, puis suppression automatique (index TTL). */
export const NOTIFICATION_RETENTION_DAYS = 90;

/**
 * - rappel : CPN, vaccin, renouvellement PF (veille, jour J, retard) ;
 * - alerte : suivi d'une alerte envoyée (prise en charge, traitée) ;
 * - message : message de l'équipe (admin) ou de l'agent ;
 * - conseil : conseil santé publié depuis l'admin-web.
 */
export const NOTIFICATION_TYPES = ['rappel', 'alerte', 'message', 'conseil'] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/**
 * Notification destinée à une utilisatrice. Produite par l'API (tâche
 * planifiée des rappels, événements, messages), puis récupérée par l'app
 * (GET /notifications) qui l'affiche comme notification du téléphone —
 * sans service tiers (pas de Firebase).
 */
const notificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    titre: { type: String, required: true, trim: true, maxlength: 120 },
    corps: { type: String, required: true, trim: true, maxlength: 500 },
    /** Écran à ouvrir dans l'app : { ecran: 'enfant', ref: '<id>' }... */
    lien: {
      ecran: { type: String },
      ref: { type: String },
    },
    /** Clé de dédoublonnage : la même notification n'est jamais créée deux fois. */
    cle: { type: String },
    lu: { type: Boolean, default: false },
    date: { type: Date, default: Date.now },
  },
  {
    versionKey: false,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.user;
        delete ret.cle;
        return ret;
      },
    },
  },
);

notificationSchema.index({ user: 1, date: -1 });
// « Ce conseil a-t-il déjà été envoyé ? » (recherche par clé seule).
notificationSchema.index({ cle: 1 }, { partialFilterExpression: { cle: { $type: 'string' } } });
notificationSchema.index(
  { user: 1, cle: 1 },
  { unique: true, partialFilterExpression: { cle: { $type: 'string' } } },
);
notificationSchema.index(
  { date: 1 },
  { expireAfterSeconds: NOTIFICATION_RETENTION_DAYS * 86_400, name: 'notification_ttl' },
);

export type NotificationDocument = HydratedDocumentFromSchema<typeof notificationSchema>;

export const Notification = model('Notification', notificationSchema);
