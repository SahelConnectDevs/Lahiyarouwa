import { Schema, model } from 'mongoose';

import { LANGUES } from './Conseil';
import { baseSchemaOptions } from './schemaOptions';

/** Écrans de l'app qui ont un haut-parleur « Comment ça marche ? ». */
export const ONGLETS = ['accueil', 'cpn', 'vaccins', 'contractions', 'plus', 'signalement'] as const;
export type Onglet = (typeof ONGLETS)[number];

/**
 * Explication lue à haute voix d'un écran de l'app, dans une langue. Le
 * texte français par défaut est dans `services/tabGuide.service.ts` ; un
 * document le remplace (français modifié) ou le traduit (hausa, zarma). Une
 * traduction n'est lue dans l'app qu'une fois publiée.
 */
const tabGuideSchema = new Schema(
  {
    onglet: { type: String, enum: ONGLETS, required: true },
    langue: { type: String, enum: LANGUES, required: true },
    texte: { type: String, required: true, trim: true, maxlength: 3000 },
    publie: { type: Boolean, default: false },
    modifiePar: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  baseSchemaOptions,
);
tabGuideSchema.index({ onglet: 1, langue: 1 }, { unique: true });

export const TabGuide = model('TabGuide', tabGuideSchema);
