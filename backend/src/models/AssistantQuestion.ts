import { Schema, model, type HydratedDocumentFromSchema } from 'mongoose';

/** Conservation : 1 an, puis suppression automatique (index TTL). */
export const ASSISTANT_RETENTION_DAYS = 365;

export const ASSISTANT_STATUTS = ['repondu', 'inconnu'] as const;
export type AssistantStatut = (typeof ASSISTANT_STATUTS)[number];

/**
 * Question posée à l'assistant, gardée **anonymement** (aucun lien vers le
 * compte) pour améliorer la base : questions sans réponse à compléter,
 * réponses jugées peu utiles. Sert aussi de jeu de données si un modèle est
 * entraîné plus tard.
 */
const assistantQuestionSchema = new Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 500 },
    langue: { type: String, default: 'fr' },
    statut: { type: String, enum: ASSISTANT_STATUTS, required: true },
    /** La question évoquait un signe de danger (orientée vers l'alerte). */
    urgence: { type: Boolean, default: false },
    faq: { type: Schema.Types.ObjectId, ref: 'FaqEntry' },
    score: { type: Number },
    /** Méthode de recherche : sens (embeddings) ou mots-clés. */
    methode: { type: String, enum: ['semantique', 'lexicale'] },
    /** Avis de l'utilisatrice sur la réponse (« utile ? »). */
    utile: { type: Boolean },
    date: { type: Date, default: Date.now },
  },
  { versionKey: false },
);

assistantQuestionSchema.index({ statut: 1, date: -1 });
assistantQuestionSchema.index(
  { date: 1 },
  { expireAfterSeconds: ASSISTANT_RETENTION_DAYS * 86_400, name: 'assistant_ttl' },
);

export type AssistantQuestionDocument = HydratedDocumentFromSchema<typeof assistantQuestionSchema>;

export const AssistantQuestion = model('AssistantQuestion', assistantQuestionSchema);
