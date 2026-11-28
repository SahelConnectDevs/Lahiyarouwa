import { Schema, model, type HydratedDocumentFromSchema } from 'mongoose';

/** Conservation du journal : 2 ans, puis suppression automatique (index TTL). */
export const AUDIT_RETENTION_DAYS = 730;

/**
 * Journal des actions sensibles (admins, agents, connexions) : qui a fait
 * quoi, sur quoi, quand et d'où. Jamais de donnée de santé ni de secret dans
 * `details` — seulement des noms de champs et des valeurs non sensibles.
 */
const auditLogSchema = new Schema(
  {
    /** Auteur (absent pour un échec de connexion sur un compte inconnu). */
    acteur: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    role: { type: String },
    /** Ex. : "user.update", "export.beneficiaires", "auth.login.failed". */
    action: { type: String, required: true, index: true },
    cible: {
      type: { type: String },
      id: { type: String },
    },
    details: { type: Schema.Types.Mixed },
    ip: { type: String },
    date: { type: Date, default: Date.now },
  },
  { versionKey: false },
);

auditLogSchema.index({ date: 1 }, { expireAfterSeconds: AUDIT_RETENTION_DAYS * 86_400, name: 'audit_ttl' });

export type AuditLogDocument = HydratedDocumentFromSchema<typeof auditLogSchema>;

export const AuditLog = model('AuditLog', auditLogSchema);
