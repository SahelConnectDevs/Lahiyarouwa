import { Schema, model, type HydratedDocumentFromSchema } from 'mongoose';

import { LANGUES } from './Conseil';
import { baseSchemaOptions } from './schemaOptions';

export const VOICE_CONTEXTES = ['alerte', 'assistant'] as const;
export type VoiceContexte = (typeof VOICE_CONTEXTES)[number];

/**
 * Message vocal enregistré par une utilisatrice (à la place du texte) :
 * joint à un signalement, ou envoyé depuis l'assistant santé. Il est
 * destiné à son agent communautaire, ou à l'équipe si elle n'en a pas.
 * L'audio est un fichier sur le disque du serveur (VOICE_DIR), pas en base.
 */
const voiceMessageSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    /** Agent destinataire au moment de l'envoi (suit la bénéficiaire si elle change d'agent tant qu'il n'est pas écouté). */
    relais: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    contexte: { type: String, enum: VOICE_CONTEXTES, required: true },
    alerte: { type: Schema.Types.ObjectId, ref: 'Alert' },
    langue: { type: String, enum: LANGUES },
    /** Durée en secondes (indiquée par l'app, plafonnée). */
    duree: { type: Number, min: 1, max: 180 },
    mime: { type: String, required: true },
    taille: { type: Number, required: true },
    /** Chemin du fichier, relatif à VOICE_DIR. Jamais renvoyé aux clients. */
    fichier: { type: String, required: true, select: false },
    ecouteLe: { type: Date },
    ecoutePar: { type: Schema.Types.ObjectId, ref: 'User' },
    date: { type: Date, default: () => new Date(), index: true },
  },
  {
    ...baseSchemaOptions,
    toJSON: {
      ...baseSchemaOptions.toJSON,
      transform(doc: unknown, ret: Record<string, unknown>) {
        baseSchemaOptions.toJSON.transform(doc, ret);
        delete ret.fichier;
        return ret;
      },
    },
  },
);

export type VoiceMessageDocument = HydratedDocumentFromSchema<typeof voiceMessageSchema>;

export const VoiceMessage = model('VoiceMessage', voiceMessageSchema);
