import { Schema, model, type HydratedDocumentFromSchema } from 'mongoose';

import { LANGUES } from './Conseil';
import { baseSchemaOptions } from './schemaOptions';

/**
 * Personnalisation de l'assistant pour une langue (admin-web) : textes
 * affichés, mots qui signalent un danger dans cette langue, et voix utilisée
 * par le téléphone pour lire les réponses à haute voix. Le français est
 * toujours actif ; les autres langues le sont quand l'équipe les a traduites.
 */
const assistantReglageSchema = new Schema(
  {
    langue: { type: String, enum: LANGUES, required: true, unique: true },
    actif: { type: Boolean, default: false },
    /** Nom affiché de l'assistant dans cette langue. */
    nom: { type: String, trim: true, maxlength: 60 },
    /** Avertissement affiché en haut de l'écran de l'assistant. */
    intro: { type: String, trim: true, maxlength: 600 },
    /** Réponse quand aucune question validée ne correspond. */
    messageInconnu: { type: String, trim: true, maxlength: 600 },
    /** Message affiché quand la question évoque un signe de danger. */
    messageUrgence: { type: String, trim: true, maxlength: 600 },
    /** Mots ou expressions de cette langue qui signalent un danger. */
    motsDanger: { type: [String], default: [] },
    /** Voix de synthèse du téléphone (code BCP 47, ex. « fr-FR », « ha-NG »). */
    voix: { type: String, trim: true, maxlength: 20 },
    /** Vitesse de lecture, de 0,2 (lent) à 1 (normal). */
    vitesse: { type: Number, min: 0.2, max: 1 },
  },
  baseSchemaOptions,
);

export type AssistantReglageDocument = HydratedDocumentFromSchema<typeof assistantReglageSchema>;

export const AssistantReglage = model('AssistantReglage', assistantReglageSchema);
