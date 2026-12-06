import { Schema, model } from 'mongoose';

/**
 * Lien pour choisir son mot de passe : « mot de passe oublié » ou invitation
 * envoyée à la création du compte par un admin. Demande « mot de passe oublié » : le lien envoyé par e-mail porte un jeton
 * aléatoire dont seule l'empreinte HMAC est stockée. Usage unique (supprimée
 * à l'utilisation) et purgée automatiquement à expiration (index TTL).
 */
const passwordResetSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    /** Lien d'invitation (compte créé par un admin) plutôt que « mot de passe oublié ». */
    invitation: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const PasswordReset = model('PasswordReset', passwordResetSchema);
