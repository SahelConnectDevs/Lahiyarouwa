import { Schema, model, type HydratedDocumentFromSchema } from 'mongoose';

import { LANGUES } from './Conseil';
import { baseSchemaOptions } from './schemaOptions';

export const FAQ_CATEGORIES = [
  'grossesse',
  'accouchement',
  'bebe',
  'vaccination',
  'nutrition',
  'planning_familial',
  'hygiene',
  'general',
] as const;
export type FaqCategorie = (typeof FAQ_CATEGORIES)[number];

/**
 * Question-réponse validée de l'assistant santé (gérée depuis l'admin-web).
 * L'assistant ne rédige jamais : il retrouve l'entrée la plus proche de la
 * question posée et renvoie sa réponse telle quelle.
 */
const faqEntrySchema = new Schema(
  {
    /** Identifiant stable, ex : "cpn-combien" — clé du seed (jamais réécrite). */
    code: { type: String, required: true, unique: true, trim: true, lowercase: true },
    question: { type: String, required: true, trim: true, maxlength: 300 },
    /** Autres façons de poser la même question : améliorent la recherche. */
    variantes: { type: [String], default: [] },
    reponse: { type: String, required: true, trim: true, maxlength: 3000 },
    categorie: { type: String, enum: FAQ_CATEGORIES, required: true },
    langue: { type: String, enum: LANGUES, default: 'fr' },
    /** Professionnel de santé qui a validé la réponse (texte libre), vide = à valider. */
    valideePar: { type: String, trim: true, maxlength: 120 },
    ordre: { type: Number, default: 0 },
    publie: { type: Boolean, default: false },
    // Vecteurs du modèle d'embeddings (un par formulation), recalculés quand
    // le texte ou le modèle change. Jamais renvoyés aux clients.
    embeddings: { type: [[Number]], select: false },
    embeddingsCle: { type: String, select: false },
  },
  {
    ...baseSchemaOptions,
    toJSON: {
      ...baseSchemaOptions.toJSON,
      transform(doc: unknown, ret: Record<string, unknown>) {
        baseSchemaOptions.toJSON.transform(doc, ret);
        delete ret.embeddings;
        delete ret.embeddingsCle;
        return ret;
      },
    },
  },
);

export type FaqEntryDocument = HydratedDocumentFromSchema<typeof faqEntrySchema>;

export const FaqEntry = model('FaqEntry', faqEntrySchema);
