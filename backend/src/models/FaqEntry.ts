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

/** Traduction d'une question-réponse dans une autre langue (saisie dans l'admin-web). */
const traductionSchema = new Schema(
  {
    question: { type: String, trim: true, maxlength: 300 },
    variantes: { type: [String], default: undefined },
    reponse: { type: String, trim: true, maxlength: 3000 },
  },
  { _id: false },
);

/** Vecteurs d'une traduction (même principe que `embeddings`). */
const vecteursSchema = new Schema({ cle: String, vecteurs: [[Number]] }, { _id: false });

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
    /**
     * Traductions par langue (clé = code de langue). Une entrée traduite est
     * proposée aux utilisatrices de cette langue, dans leur langue.
     */
    traductions: { type: Map, of: traductionSchema, default: undefined },
    embeddingsTraductions: { type: Map, of: vecteursSchema, select: false },
  },
  {
    ...baseSchemaOptions,
    toJSON: {
      ...baseSchemaOptions.toJSON,
      transform(doc: unknown, ret: Record<string, unknown>) {
        baseSchemaOptions.toJSON.transform(doc, ret);
        delete ret.embeddings;
        delete ret.embeddingsCle;
        delete ret.embeddingsTraductions;
        return ret;
      },
    },
  },
);

export type FaqEntryDocument = HydratedDocumentFromSchema<typeof faqEntrySchema>;

export const FaqEntry = model('FaqEntry', faqEntrySchema);
