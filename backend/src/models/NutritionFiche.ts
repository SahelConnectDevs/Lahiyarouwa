import { Schema, model, type HydratedDocumentFromSchema } from 'mongoose';

import { LANGUES } from './Conseil';
import { baseSchemaOptions } from './schemaOptions';

/**
 * Pour qui est la fiche :
 * - grossesse : la femme enceinte (fenêtre facultative en semaines) ;
 * - allaitement : la mère qui allaite ;
 * - enfant : l'alimentation de l'enfant (fenêtre facultative en mois d'âge).
 */
export const NUTRITION_PERIODES = ['grossesse', 'allaitement', 'enfant'] as const;
export type NutritionPeriode = (typeof NUTRITION_PERIODES)[number];

/** Fiche nutrition (contenu géré depuis l'admin-web), avec des aliments locaux. */
const nutritionFicheSchema = new Schema(
  {
    /** Identifiant stable, ex : "enfant-6-8-mois" — clé du seed (jamais réécrite). */
    code: { type: String, required: true, unique: true, trim: true, lowercase: true },
    titre: { type: String, required: true, trim: true, maxlength: 200 },
    contenu: { type: String, required: true, trim: true, maxlength: 10000 },
    periode: { type: String, enum: NUTRITION_PERIODES, required: true, index: true },
    semaineMin: { type: Number, min: 0, max: 45 },
    semaineMax: { type: Number, min: 0, max: 45 },
    ageMinMois: { type: Number, min: 0, max: 60 },
    ageMaxMois: { type: Number, min: 0, max: 60 },
    /** Aliments conseillés, disponibles localement (mil, niébé, moringa...). */
    aliments: { type: [String], default: [] },
    /** À éviter ou à limiter. */
    aEviter: { type: [String], default: [] },
    langue: { type: String, enum: LANGUES, default: 'fr' },
    icone: { type: String, trim: true, maxlength: 60 },
    ordre: { type: Number, default: 0 },
    publie: { type: Boolean, default: false },
  },
  baseSchemaOptions,
);

export type NutritionFicheDocument = HydratedDocumentFromSchema<typeof nutritionFicheSchema>;

export const NutritionFiche = model('NutritionFiche', nutritionFicheSchema);
