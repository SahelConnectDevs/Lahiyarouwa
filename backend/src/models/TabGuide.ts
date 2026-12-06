import { Schema, model } from 'mongoose';

import { LANGUES } from './Conseil';
import { baseSchemaOptions } from './schemaOptions';

/** Écrans de l'app qui ont un haut-parleur « Comment ça marche ? ». */
export const ONGLETS = ['accueil', 'cpn', 'vaccins', 'contractions', 'plus', 'signalement'] as const;
export type Onglet = (typeof ONGLETS)[number];

/**
 * Explication d'un écran de l'app, dans une langue : un texte (lu par la
 * voix de synthèse du téléphone) et/ou un enregistrement d'une vraie voix,
 * indispensable pour le hausa et le zarma que les téléphones savent mal lire.
 * Le texte français par défaut est dans `services/tabGuide.service.ts` ; un
 * document le remplace (français modifié) ou le traduit. Une traduction
 * n'est utilisée dans l'app qu'une fois publiée.
 */
const tabGuideSchema = new Schema(
  {
    onglet: { type: String, enum: ONGLETS, required: true },
    langue: { type: String, enum: LANGUES, required: true },
    texte: { type: String, trim: true, maxlength: 3000 },
    /** Enregistrement : fichier dans VOICE_DIR/guides (jamais en base), pas de donnée personnelle. */
    audio: {
      type: new Schema(
        {
          fichier: { type: String, required: true },
          mime: { type: String, required: true },
          taille: { type: Number, required: true },
          duree: { type: Number },
        },
        { _id: false },
      ),
      default: undefined,
    },
    publie: { type: Boolean, default: false },
    modifiePar: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  baseSchemaOptions,
);
tabGuideSchema.index({ onglet: 1, langue: 1 }, { unique: true });

export const TabGuide = model('TabGuide', tabGuideSchema);
